/**
 * Zbiór orzeczeń (DESIGN 9.0b): every claim answered to the point becomes a precedent, and a precedent cited often enough carries more weight.
 * One collection for all the player's case files (`meta['rulings']`), copied onto the run at its start and merged back whenever the
 * character is saved. Pure: counts in, ranks and chapters out.
 */
import type { DamageType } from '../combat/damage';
import { CLAIMS } from '../enemies/families';
import { FAMILY_IDS, type FamilyId } from '../enemies/ids';

/** How many times each claim (its i18n key) has been answered. */
export type Rulings = Record<string, number>;

/** 0 no ruling yet, 1 a precedent, 2 a line of rulings, 3 settled case law. */
export type RulingRank = 0 | 1 | 2 | 3;
/** Answers that make each rank. */
export const RANK_AT: readonly number[] = [1, 5, 15];
/** What an answer is worth at each rank. */
export const RANK_WEIGHT: readonly number[] = [1, 1, 1.15, 1.3];
/** Gwiazdki for a chapter with nothing blacked out in it. */
export const CHAPTER_STARS = 60;

export type ChapterId = FamilyId | 'sklad';
export interface Chapter {
  id: ChapterId;
  claims: readonly { key: string; type: DamageType }[];
}

/** The full bench: what the bosses claim, and the one line of the elites. */
const BENCH: readonly { key: string; type: DamageType }[] = [
  { key: 'enemies.claim.boss.prototyp', type: 'egzystencjalny' },
  { key: 'enemies.claim.boss.weryfikacja', type: 'regulaminowy' },
  { key: 'enemies.claim.boss.hipoteza', type: 'mechaniczny' },
  { key: 'enemies.claim.boss.ankieta', type: 'regulaminowy' },
  { key: 'enemies.claim.boss.wizualizacja', type: 'mechaniczny' },
  { key: 'enemies.claim.oddzwaniam', type: 'regulaminowy' },
];

export const CHAPTERS: readonly Chapter[] = [...FAMILY_IDS.map((id) => ({ id, claims: CLAIMS[id].map((c) => ({ key: c.key, type: c.type })) })), { id: 'sklad', claims: BENCH }];
const KNOWN = new Map(CHAPTERS.flatMap((c) => c.claims.map((x) => [x.key, c] as const)));
export const RULINGS_ALL = KNOWN.size;

export function rankOf(n: number): RulingRank {
  let r = 0;
  for (const at of RANK_AT) if (n >= at) r++;
  return r as RulingRank;
}

/** How many claims have an answer. */
export const answered = (r: Rulings, chapter?: Chapter): number => (chapter ? chapter.claims : [...KNOWN.keys()].map((key) => ({ key }))).filter((c) => (r[c.key] ?? 0) > 0).length;
export const chapterDone = (r: Rulings, c: Chapter): boolean => answered(r, c) === c.claims.length;
export const chapterOf = (key: string): Chapter | undefined => KNOWN.get(key);

export interface Cited {
  /** The factor of this very answer: what the collection held before it. */
  weight: number;
  /** The rank this answer raised the claim to, when it did. */
  raised?: RulingRank;
  /** The chapter this answer completed. */
  chapter?: ChapterId;
}

/** An answer goes into the book (which is changed in place). A claim the collection does not list counts for nothing. */
export function cite(r: Rulings, key: string): Cited {
  const c = KNOWN.get(key);
  if (!c) return { weight: 1 };
  const before = r[key] ?? 0;
  const rank = rankOf(before);
  r[key] = before + 1;
  const now = rankOf(before + 1);
  return {
    weight: RANK_WEIGHT[rank] ?? 1,
    ...(now > rank ? { raised: now } : {}),
    ...(before === 0 && chapterDone(r, c) ? { chapter: c.id } : {}),
  };
}

/** A stored collection made safe: listed claims with whole positive counts only. */
export function toRulings(raw: unknown): Rulings {
  const out: Rulings = {};
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return out;
  for (const [key, n] of Object.entries(raw as Record<string, unknown>)) if (KNOWN.has(key) && typeof n === 'number' && Number.isFinite(n) && n >= 1) out[key] = Math.floor(n);
  return out;
}

/** Two copies of the collection made one: nothing answered is ever forgotten. */
export function mergeRulings(a: Rulings, b: Rulings): Rulings {
  const out: Rulings = { ...a };
  for (const [key, n] of Object.entries(b)) out[key] = Math.max(out[key] ?? 0, n);
  return out;
}
