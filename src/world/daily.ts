/**
 * Zgłoszenie dnia (DESIGN 4 "Zgłoszenie dnia"): one ticket a day, the same for everybody. The date gives the applicant, the planet, the
 * clause, the level and the gear; the character in the file takes no part and loses nothing. What is left to the player is the score.
 * Pure: a date key in, a ticket out; a run state in, a score out.
 */
import { createRng, type Rng } from '../core/rng';
import { HERO_IDS, type HeroId } from '../heroes/registry';
import { rollItem } from '../items/generate';
import { SLOTS } from '../items/types';
import { confirmUpdate, openOffer, upgradeById } from '../progression/update';
import { emptyCharacter, type Character } from '../save/character';
import { instanceFor } from '../combat/instance';
import { ALL_LAWS, type PriorityId, type TicketPlan } from './campaign';
import type { LawId } from './laws';
import type { RunState } from './run';

export interface DailyTicket {
  /** "2026-12-23": the player's own calendar day. */
  key: string;
  seed: number;
  /** Days since the first daily ticket, from 1: its number. */
  number: number;
  heroId: HeroId;
  plan: TicketPlan;
  pageCount: number;
  level: number;
}

export const DAILY_PAGES = 3;
/** A day is meant to bite: the case is critical. */
export const DAILY_PRIORITY: PriorityId = 'krytyczny';
/** Updates left for the player to choose at the start; the lower ones are installed by the date. */
export const DAILY_PICKS = 2;
/** The planets a daily ticket may go to: the first six, whose enemies a fitted applicant of `levelFor` can answer. */
export const DAILY_PLANETS = 6;
/** Clauses that stop the clock or hold a form up between the player and the score stay out. */
const NOT_DAILY: readonly LawId[] = ['ciasteczka', 'godziny-konsultanta', 'wymagana-aktualizacja'];
const FIRST_DAY = Date.UTC(2026, 11, 1);
const DAY_MS = 86400000;

const two = (n: number): string => String(n).padStart(2, '0');
export const dailyKey = (d: Date): string => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** Midnight UTC of the key's day; NaN for something that is not a key. */
export const dayOf = (key: string): number => (/^\d{4}-\d\d-\d\d$/.test(key) ? Date.parse(`${key}T00:00:00Z`) : NaN);
/** The key `n` days after `key`. */
export function shiftDay(key: string, n: number): string {
  return new Date(dayOf(key) + n * DAY_MS).toISOString().slice(0, 10);
}

/** The level the applicant is given on a planet. */
export const levelFor = (planet: number): number => 6 + planet * 2;

function shuffled<T>(r: Rng, list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    const [x, y] = [a[i], a[j]];
    if (x !== undefined && y !== undefined) [a[i], a[j]] = [y, x];
  }
  return a;
}

/** Everybody gets a turn before anybody comes again: the list is dealt anew every round, and a round never starts with the one who closed the last. */
function dealt<T>(label: string, list: readonly T[], day: number): T {
  const round = (n: number): T[] => shuffled(createRng(0x5eed).fork(`${label} ${n}`), list);
  const n = Math.floor(day / list.length);
  const now = round(n);
  const before = round(n - 1);
  // the first two change places; the last one stays, so the next round can be judged by the plain deal
  if (now[0] === before[before.length - 1]) now.splice(0, 2, ...now.slice(0, 2).reverse());
  const got = now[((day % list.length) + list.length) % list.length];
  if (got === undefined) throw new Error('daily: nothing to deal');
  return got;
}

export function dailyFor(key: string): DailyTicket {
  const day = Math.round((dayOf(key) - FIRST_DAY) / DAY_MS);
  const r = createRng(0xd417).fork(key);
  const planet = dealt('planeta', Array.from({ length: DAILY_PLANETS }, (_, i) => i), day);
  const heroId = dealt('bohater', HERO_IDS, day);
  const lawId = r.pick(ALL_LAWS.filter((l) => !NOT_DAILY.includes(l)));
  return { key, seed: r.int(1, 0x7ffffffe), number: day + 1, heroId, plan: { kind: 'extra', planet, priority: DAILY_PRIORITY, lawId }, pageCount: DAILY_PAGES, level: levelFor(planet) };
}

/** The applicant as issued: the level and five pieces of gear, a full purse of nothing, no history. */
export function dailyCharacter(d: DailyTicket): Character {
  const r = createRng(d.seed).fork('wyposazenie');
  const c = emptyCharacter(d.heroId);
  c.level = d.level;
  c.potwierdzenia = 2;
  const rare = shuffled(r, SLOTS).slice(0, 2);
  SLOTS.forEach((slot, i) => {
    const it = rollItem(r, { level: d.level, slot, tier: rare.includes(slot) ? 'rzadki' : 'nietypowy' });
    it.number = i + 1;
    c.equipment[slot] = it;
  });
  return c;
}

/** Once the run is up: the updates of the lower levels are installed by the date, the last ones wait for the player. */
export function fitDaily(s: RunState, d: DailyTicket): void {
  const r = createRng(d.seed).fork('aktualizacje');
  for (let left = d.level - 1; left > DAILY_PICKS; left--) {
    s.hero.pendingLevels = left;
    // a skill that would need a pad of its own waits for the player's hand; what the applicant already has is made better
    const fresh = (id: string): boolean => {
      const def = upgradeById(d.heroId, id);
      return def?.kind === 'skill' && def.slot !== undefined && (s.hero.ranks[def.slot] ?? 0) === 0;
    };
    shuffled(r, openOffer(s).entries)
      .sort((a, b) => Number(fresh(a.id)) - Number(fresh(b.id)))
      .some((e) => confirmUpdate(s, e.id));
    s.hero.offer = null;
  }
  s.hero.pendingLevels = Math.min(DAILY_PICKS, d.level - 1);
  s.player.hp = s.player.hpMax;
}

// ---------- the score ----------

export const SCORE_IDS = ['kills', 'answers', 'row', 'instance', 'pages', 'won', 'time', 'deaths'] as const;
export type ScoreId = (typeof SCORE_IDS)[number];
export interface ScoreLine {
  id: ScoreId;
  /** What is counted: a number, an instance, seconds in hand. */
  n: number;
  points: number;
}
export interface DailyScore {
  lines: ScoreLine[];
  total: number;
}

export const POINTS = { kill: 10, answer: 15, row: 40, instance: 150, page: 200, won: 1500, second: 2, death: -150 } as const;
/** A ticket closed inside this many seconds earns for every one left. */
export const DAILY_DUE_S = 600;

export function scoreOf(s: Pick<RunState, 'kills' | 'dispute' | 'pageIndex' | 'time' | 'hero'>, won: boolean): DailyScore {
  const d = s.dispute;
  const top = d?.top ?? instanceFor(d?.best ?? 0);
  const inHand = won ? Math.max(0, Math.round(DAILY_DUE_S - s.time)) : 0;
  const pages = s.pageIndex + (won ? 1 : 0);
  const lines: ScoreLine[] = [
    { id: 'kills', n: s.kills, points: s.kills * POINTS.kill },
    { id: 'answers', n: d?.total ?? 0, points: (d?.total ?? 0) * POINTS.answer },
    { id: 'row', n: d?.best ?? 0, points: (d?.best ?? 0) * POINTS.row },
    { id: 'instance', n: top, points: top * POINTS.instance },
    { id: 'pages', n: pages, points: pages * POINTS.page },
    { id: 'won', n: won ? 1 : 0, points: won ? POINTS.won : 0 },
    { id: 'time', n: inHand, points: inHand * POINTS.second },
    { id: 'deaths', n: s.hero.deaths, points: s.hero.deaths * POINTS.death },
  ];
  return { lines, total: Math.max(0, lines.reduce((n, l) => n + l.points, 0)) };
}

/** From here each grade begins; the last is rare on purpose. */
export const GRADE_AT: readonly number[] = [800, 2200, 4000, 6000, 8000];
export const gradeOf = (total: number): number => GRADE_AT.filter((n) => total >= n).length;

// ---------- the book ----------

export interface DailyResult {
  score: number;
  won: boolean;
  /** The longest row and the highest instance of the best attempt. */
  row: number;
  instance: number;
  tries: number;
}
export type DailyBook = Record<string, DailyResult>;
export const BOOK_DAYS = 60;

/** Read the book out of a save; whatever is not a result is left out. Nothing here throws. */
export function toBook(raw: unknown): DailyBook {
  const out: DailyBook = {};
  if (typeof raw !== 'object' || raw === null) return out;
  const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : 0);
  for (const [key, v] of Object.entries(raw)) {
    if (Number.isNaN(dayOf(key)) || typeof v !== 'object' || v === null) continue;
    const e = v as Record<string, unknown>;
    out[key] = { score: num(e['score']), won: e['won'] === true, row: num(e['row']), instance: Math.min(5, num(e['instance'])), tries: Math.max(1, num(e['tries'])) };
  }
  return out;
}

/** Enter an attempt. The best of the day stands, every attempt is counted. Pure. */
export function enterResult(book: DailyBook, key: string, got: Omit<DailyResult, 'tries'>): { book: DailyBook; record: boolean; before: number } {
  const old = book[key];
  const record = !old || got.score > old.score;
  const best = record ? got : old;
  const next: DailyBook = { ...book, [key]: { score: best.score, won: best.won, row: best.row, instance: best.instance, tries: (old?.tries ?? 0) + 1 } };
  const keep = Object.keys(next).sort().slice(-BOOK_DAYS);
  return { book: Object.fromEntries(keep.flatMap((k) => (next[k] ? [[k, next[k]]] : []))), record, before: old?.score ?? 0 };
}

/** Days in a row with an attempt, ending today, or yesterday while today's is still open. */
export function streakOf(book: DailyBook, today: string): number {
  let key = book[today] ? today : shiftDay(today, -1);
  let n = 0;
  while (book[key]) {
    n++;
    key = shiftDay(key, -1);
  }
  return n;
}
