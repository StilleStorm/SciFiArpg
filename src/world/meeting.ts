/**
 * Narada (DESIGN 4 "Narada"): a table in one of the rooms. Whoever comes up to it opens the meeting: a tape is stretched round it, the
 * other side comes in by the points of the agenda, and nobody leaves before the third. The minutes offer one of three things.
 * Pure state; the drawing is render/meeting.ts, the choice ui/prize.ts.
 */
import type { Bus } from '../core/events';
import type { Rng } from '../core/rng';
import { dist, type Vec } from '../core/vec';
import { createPickup } from '../entities/factory';
import { FAMILY_IDS } from '../enemies/ids';
import { spawnElite, spawnWave } from '../enemies/spawn';
import { t } from '../i18n';
import { rollItem } from '../items/generate';
import type { Item, ItemTier } from '../items/types';
import { dropLevel } from '../systems/loot';
import { resolveMove, type Page } from './pages';
import { nextId, type RunState } from './run';
import { flood, reached } from './zones';

export interface Meeting {
  x: number;
  y: number;
  r: number;
  seed: number;
  phase: 'idle' | 'on' | 'done';
  /** The point of the agenda being discussed, 1..POINTS. */
  point: number;
  /** Seconds until the next point is called; 0 while one is discussed. */
  wait: number;
  /** Seconds the present point has taken. */
  t: number;
  /** Who sits in the meeting. */
  ids: number[];
}

export const MEETING = { r: 300, tableR: 66, reach: 92, points: 3, breakS: 1.3, longS: 45, heal: 0.25 } as const;
/** Chance that a middle page has a table without a referral. */
export const MEETING_CHANCE = 0.22;

/** Lay a table on the page if a room can hold one: the whole circle inside the room, the table clear of everything. */
export function placeMeeting(r: Rng, page: Page): boolean {
  if (page.meeting || page.zones.length < 2) return page.meeting !== undefined;
  const solid = page.obstacles.flatMap((o) => o.colliders);
  const can = flood(solid, page.w, page.h, page.inset, page.entry);
  const things: Vec[] = [...(page.content ?? []).flatMap((c) => (c.kind === 'zdarzenie' && c.to ? [c, c.to] : [c])), ...(page.stop ? [page.stop] : []), ...(page.devices ?? []).flatMap((d) => (d.to ? [d, d.to] : [d]))];
  const rooms = page.zones.filter((z) => z.order > 0 || z.kind === 'side');
  let best: { p: Vec; score: number } | null = null;
  const keep = MEETING.r + 26;
  for (let i = 0; i < 260 && rooms.length > 0; i++) {
    const z = r.pick(rooms);
    const p = { x: r.range(z.x + keep, z.x + z.w - keep), y: r.range(z.y + keep, z.y + z.h - keep) };
    if (z.w < keep * 2 || z.h < keep * 2) continue;
    if (page.exit && dist(p, page.exit) < MEETING.r + 170) continue;
    if (dist(p, page.entry) < MEETING.r + 120 || !reached(can, { x: p.x, y: p.y + MEETING.tableR + 34 })) continue;
    if (solid.some((c) => dist(c, p) < c.r + MEETING.tableR + 22) || things.some((q) => dist(q, p) < MEETING.tableR + 84)) continue;
    // the emptier the floor inside, the better the meeting
    const score = solid.filter((c) => dist(c, p) < MEETING.r).length;
    if (!best || score < best.score) best = { p, score };
  }
  if (!best) return false;
  page.meeting = { ...best.p, r: MEETING.r, seed: r.int(1, 1e6), phase: 'idle', point: 0, wait: 0, t: 0, ids: [] };
  return true;
}

export function installMeetings(pages: readonly Page[], rng: Rng): void {
  const r = rng.fork('narada');
  pages.forEach((page, i) => {
    if (i > 0 && i < pages.length - 1 && r.chance(MEETING_CHANCE)) placeMeeting(r.fork(String(i)), page);
  });
}

/** Who comes in for point `n`: heads of the ticket's own family, then of all, then an elite with company. */
export function agendaCount(point: number, pageIndex: number): number {
  const base = 4 + Math.floor(pageIndex / 2);
  return point === 1 ? base : point === 2 ? base + 2 : base - 1;
}

function callPoint(s: RunState, bus: Bus, m: Meeting): void {
  m.point++;
  m.wait = 0;
  m.t = 0;
  const near = { minRadius: 150, maxRadius: m.r - 46, minPlayer: 130, pack: false };
  const n = agendaCount(m.point, s.pageIndex);
  const got = [];
  if (m.point === 2) {
    const fams = FAMILY_IDS.filter((f) => f !== s.ticket.family);
    fams.forEach((f, i) => got.push(...spawnWave(s, f, i === 0 ? Math.ceil(n / 2) : Math.floor(n / 2), m, near)));
  } else got.push(...spawnWave(s, s.ticket.family, n, m, near));
  if (m.point === MEETING.points) {
    const boss = spawnElite(s, s.ticket.family, m, undefined, { pack: false });
    if (boss) got.push(boss);
  }
  m.ids.push(...got.map((e) => e.id));
  bus.emit('meeting:point', { point: m.point, x: m.x, y: m.y });
}

/** Three things to choose from: different slots, the second at least rzadki. Pure over the rng. */
export function rollPrizes(r: Rng, level: number): Item[] {
  const out: Item[] = [];
  const tiers: ItemTier[] = ['nietypowy', 'rzadki', r.chance(0.25) ? 'rzadki' : 'nietypowy'];
  for (const tier of tiers) {
    let it = rollItem(r, { level, source: 'elite', tier });
    for (let i = 0; i < 12 && out.some((o) => o.slot === it.slot); i++) it = rollItem(r, { level, source: 'elite', tier });
    out.push(it);
  }
  return out;
}

function closeMeeting(s: RunState, bus: Bus, m: Meeting): void {
  m.phase = 'done';
  const p = s.player;
  p.hp = Math.min(p.hpMax, p.hp + p.hpMax * MEETING.heal);
  bus.emit('meeting:closed', { x: m.x, y: m.y });
  bus.emit('stamp', { text: t('world.meeting.stamp'), x: p.x, y: p.y - 100 });
  s.prize = rollPrizes(s.rngs.loot, dropLevel(s));
  s.modal = 'nagroda';
  p.target = null;
  bus.emit('prize:offered');
}

/** The choice is made: the thing lies at the hero's feet, the run goes on. */
export function takePrize(s: RunState, bus: Bus, i: number): boolean {
  const it = s.prize?.[i];
  if (s.modal !== 'nagroda' || !it) return false;
  it.number = s.nextItemNumber++;
  s.pickups.push(createPickup(nextId(s), s.player.x + 6, s.player.y + 10, it.number, it));
  delete s.prize;
  s.modal = null;
  bus.emit('prize:taken');
  return true;
}

function hold(s: RunState, m: Meeting): void {
  const p = s.player;
  const keep = (e: { x: number; y: number; r: number }, inside: boolean): void => {
    const d = Math.hypot(e.x - m.x, e.y - m.y) || 1;
    const lim = inside ? m.r - e.r - 4 : m.r + e.r + 6;
    if (inside ? d <= lim : d >= lim) return;
    e.x = m.x + ((e.x - m.x) / d) * lim;
    e.y = m.y + ((e.y - m.y) / d) * lim;
  };
  keep(p, true);
  for (const e of s.enemies) keep(e, m.ids.includes(e.id));
}

/** Per step in the run. */
export function tickMeeting(s: RunState, bus: Bus, dt: number): void {
  const m = s.page.meeting;
  if (!m || m.phase === 'done') return;
  const p = s.player;
  if (m.phase === 'idle') {
    if (p.suspended || dist(p, m) > MEETING.reach) return;
    m.phase = 'on';
    m.wait = 0.9;
    m.ids = s.enemies.filter((e) => dist(e, m) < m.r).map((e) => e.id); // whoever is in the room takes part
    bus.emit('meeting:opened', { x: m.x, y: m.y, r: m.r });
    if (!s.devicesTold?.includes('narada')) {
      (s.devicesTold ??= []).push('narada');
      bus.emit('footnote', { text: t('world.meeting.note') });
    }
    return;
  }
  // the table is solid while people sit at it
  const d = dist(p, m) || 1;
  if (d < MEETING.tableR) {
    p.x = m.x + ((p.x - m.x) / d) * MEETING.tableR;
    p.y = m.y + ((p.y - m.y) / d) * MEETING.tableR;
    resolveMove(s.page, p, p.r);
  }
  hold(s, m);
  if (m.wait > 0) {
    m.wait -= dt;
    if (m.wait <= 0) callPoint(s, bus, m);
    return;
  }
  m.t += dt;
  const left = s.enemies.filter((e) => m.ids.includes(e.id)).length;
  if (left > 0 && (m.t < MEETING.longS || m.point >= MEETING.points)) return;
  if (m.point >= MEETING.points) closeMeeting(s, bus, m);
  else m.wait = MEETING.breakS;
}
