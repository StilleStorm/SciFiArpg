/**
 * The dispute (DESIGN 5.2): the core verb of a fight. An enemy stands on a claim of one type; each of the three pads argues in one
 * type, always the same for the same pad, whatever the hero and the skill. A cast answers the nearest standing claim of its type
 * with a written riposte: a blow that takes a good part of the enemy's racja, a stagger, and the pad back almost at once. A cast
 * that answers nobody runs its whole cooldown. Answers in a row are counted ("na temat").
 *
 * Pure rules on the run state; the balloons, the strip and the stamps are render/dispute.ts and ui/protocol.ts.
 */
import type { Bus } from '../core/events';
import type { Enemy } from '../entities/types';
import type { PadSlot } from '../heroes/defs';
import { t } from '../i18n';
import { applyDamage } from '../systems/combat';
import { answered, CHAPTER_STARS, type ChapterId, cite, type Cited } from '../world/rulings';
import { isOpen } from '../world/features';
import type { RunState } from '../world/run';
import { isRebuttal } from './claims';
import { instanceAnswer, sentBack } from './instance';
import type { DamageType } from './damage';
import { applyStatus } from './status';

/** The type each pad argues in: the colour of the pad (render/palette.ts ARG_CLASS). */
export const PAD_TYPE: readonly [DamageType, DamageType, DamageType] = ['mechaniczny', 'regulaminowy', 'egzystencjalny'];

/** How far a riposte is heard, units. */
export const RIPOSTE_RANGE = 260;
/** Share of the opponent's full racja a riposte takes, before the crit of the rebuttal doubles it. */
export const RIPOSTE_SHARE = { common: 0.34, elite: 0.15, boss: 0.035 } as const;
/** A refuted enemy stands and thinks this long, seconds. */
export const STAGGER_S = 1.1;
/** The pad comes back this soon after an answer, seconds. */
export const ANSWERED_CD = 0.7;
/** A cast that answers nobody costs this share of the skill's cooldown, at most MISS_CD_MAX seconds. */
export const MISS_CD_SHARE = 0.7;
export const MISS_CD_MAX = 14;
/** Answers in a row stop counting after this many seconds without one. */
export const STREAK_S = 7;
/** The streaks that are stamped. */
export const STREAK_MARKS: readonly number[] = [3, 5, 8, 12, 20];
/** Seconds after a claim fell until the enemy finds another one. */
export const RECLAIM_S = { common: 5, boss: 4 } as const;

export interface DisputeState {
  /** Answers in a row. */
  streak: number;
  best: number;
  /** Run time at which the row is forgotten. */
  until: number;
  /** All answers of the run. */
  total: number;
  /** The instance announced last and the highest reached (combat/instance.ts). */
  instance?: number;
  top?: number;
  /** Run time of the other side's last appeal (combat/instance.ts). */
  appealAt?: number;
}

export function disputeOf(s: RunState): DisputeState {
  s.dispute ??= { streak: 0, best: 0, until: 0, total: 0 };
  return s.dispute;
}

/** The claim the pad `slot` would answer now: standing, of its type, in earshot; the one under the cursor first, else the nearest. */
export function ripostable(s: RunState, slot: PadSlot, type: DamageType = PAD_TYPE[slot]): Enemy | null {
  const p = s.player;
  const from = p.aimAt && Math.hypot(p.aimAt.x - p.x, p.aimAt.y - p.y) < RIPOSTE_RANGE ? p.aimAt : p;
  let best: Enemy | null = null;
  let bestD = Infinity;
  for (const e of s.enemies) {
    if (e.hp <= 0 || !isRebuttal(e.claim, type)) continue;
    if (Math.hypot(e.x - p.x, e.y - p.y) > RIPOSTE_RANGE + e.r) continue;
    const d = Math.hypot(e.x - from.x, e.y - from.y);
    if (d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}

/** Answer the claim of `e` in `type`. The rebuttal itself (crit, strike, meter) is modifyDamage's, as for any blow of that type. */
export function riposte(s: RunState, bus: Bus, e: Enemy, type: DamageType): void {
  const claim = e.claim;
  if (!claim) return;
  const textKey = claim.base ?? claim.textKey;
  const row = disputeOf(s);
  row.streak = s.time < row.until ? row.streak + 1 : 1;
  row.until = s.time + STREAK_S;
  row.best = Math.max(row.best, row.streak);
  row.total += 1;
  const share = e.boss ? RIPOSTE_SHARE.boss : e.elite ? RIPOSTE_SHARE.elite : RIPOSTE_SHARE.common;
  const cited: Cited = s.rulings ? cite(s.rulings, textKey) : { weight: 1 };
  // a long row argues better: a tenth more per answer, double at the most
  const amount = e.hpMax * share * Math.min(2, 1 + 0.1 * (row.streak - 1)) * cited.weight;
  bus.emit('dispute:answer', { id: e.id, x: e.x, y: e.y, r: e.r, textKey, type, streak: row.streak, boss: e.boss === true, ...(cited.raised && isOpen(s, 'instance') ? { ruling: cited.raised } : {}) });
  if (cited.raised) noteRuling(s, bus, cited.chapter);
  if (!e.boss) applyStatus(e, 'zablokowany', STAGGER_S, null);
  applyDamage(s, bus, e, Math.max(1, Math.round(amount)), false, type);
  instanceAnswer(s, bus, e, amount);
  if (STREAK_MARKS.includes(row.streak) && isOpen(s, 'instance')) bus.emit('dispute:streak', { n: row.streak });
}

/** The collection is explained once it has begun (not on the first answer, which has a note of its own); a chapter without a gap is paid for. */
function noteRuling(s: RunState, bus: Bus, chapter: ChapterId | undefined): void {
  if (s.rulings && answered(s.rulings) === 3 && isOpen(s, 'instance')) bus.emit('footnote', { text: t('rulings.firstNote') });
  if (!chapter) return;
  s.player.gwiazdki += CHAPTER_STARS;
  bus.emit('ruling:chapter', { id: chapter });
  bus.emit('stamp', { text: t('rulings.complete'), x: s.player.x, y: s.player.y - 130 });
  bus.emit('footnote', { text: t('rulings.chapterNote', { count: CHAPTER_STARS, name: t(`rulings.chapter.${chapter}`) }) });
}

/** A pad was fired and no claim was answered: the case goes one instance back. */
export function besideThePoint(s: RunState, bus: Bus, type: DamageType): void {
  const row = disputeOf(s);
  row.streak = sentBack(row.streak);
  row.until = row.streak > 0 ? s.time + STREAK_S : 0;
  if (s.enemies.some((e) => e.claim && e.claim.struck !== true && Math.hypot(e.x - s.player.x, e.y - s.player.y) < RIPOSTE_RANGE)) bus.emit('dispute:miss', { type });
}
