/**
 * Dormancy (LEVEL decision 4): on a big page the enemies far from the player sleep. A dormant enemy gets no AI step (so no
 * claims rotate and no bubbles change); it wakes when the player comes within DORMANT_RADIUS or when it is hit, and a
 * woken enemy wakes its pack with it (the same pack id, else its neighbours within PACK_WAKE_R). An awake enemy falls
 * asleep again only well beyond the radius and some seconds after its last hit (hysteresis). Bosses, the gate's elite and
 * the Anomalia's bodies never sleep. Deterministic: distances and hit points only, no rng.
 */
import type { Enemy } from '../entities';
import { rtOf } from '../enemies/runtime';
import { isAnomalia } from '../enemies/anomalia/state';
import type { RunState } from '../world/run';
import { DORMANT_RADIUS } from '../balance/level';

/** Farther than this from the player an enemy sleeps (balance/level.ts). */
export { DORMANT_RADIUS };
/** Neighbours within this many units wake with an enemy that has no pack. */
export const PACK_WAKE_R = 220;
/** An awake enemy sleeps again only this far beyond DORMANT_RADIUS... */
export const SLEEP_SLACK = 300;
/** ...and only this many seconds after it was last hit. */
export const SLEEP_AFTER_HIT_S = 8;

interface Doze {
  dormant: boolean;
  hp: number;
  hitAt: number;
}
const dozes = new WeakMap<Enemy, Doze>();

/** Whether `e` skipped its AI on the last dormancy tick (an enemy not yet ticked is awake). */
export function isDormant(e: Enemy): boolean {
  return dozes.get(e)?.dormant === true;
}

/** The pack an enemy belongs to: an explicit pack id of the level generator, else the leader id of an elite's pack. */
function packKey(e: Enemy, all: readonly Enemy[]): number | undefined {
  if (e.pack !== undefined) return e.pack;
  const lead = rtOf(e).packOf;
  if (lead !== undefined) return -1 - lead;
  return all.some((o) => o !== e && rtOf(o).packOf === e.id) ? -1 - e.id : undefined;
}

/** Bosses (the Anomalia's bodies are bosses too) and the gate's elite are never dormant. */
export function neverDormant(s: Pick<RunState, 'page'>, e: Enemy): boolean {
  return e.boss === true || isAnomalia(e) || (s.page.gate?.kind === 'elite' && s.page.gate.eliteId === e.id);
}

/** One dormancy tick: flags every enemy dormant or awake. Call before the enemy AI. */
export function tickDormancy(s: Pick<RunState, 'page' | 'player' | 'enemies' | 'time'>): void {
  const p = s.player;
  const wake: Enemy[] = [];
  for (const e of s.enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    let z = dozes.get(e);
    if (!z) {
      z = { dormant: false, hp: e.hp, hitAt: -Infinity };
      dozes.set(e, z);
      if (d > DORMANT_RADIUS && !neverDormant(s, e)) z.dormant = true;
    }
    const hit = e.hp < z.hp;
    z.hp = e.hp;
    if (hit) z.hitAt = s.time;
    if (neverDormant(s, e)) {
      z.dormant = false;
      continue;
    }
    if (z.dormant) {
      if (hit || d <= DORMANT_RADIUS) wake.push(e);
    } else if (d > DORMANT_RADIUS + SLEEP_SLACK && s.time - z.hitAt > SLEEP_AFTER_HIT_S) {
      z.dormant = true;
    }
  }
  for (const e of wake) wakeWith(s.enemies, e);
}

/** Wake `e` and its pack (or, without one, its neighbours within PACK_WAKE_R). */
function wakeWith(all: readonly Enemy[], e: Enemy): void {
  const key = packKey(e, all);
  for (const o of all) {
    const z = dozes.get(o);
    if (!z || !z.dormant) continue;
    const same = o === e || (key !== undefined ? packKey(o, all) === key : Math.hypot(o.x - e.x, o.y - e.y) <= PACK_WAKE_R);
    if (same) z.dormant = false;
  }
}

/**
 * Run `fn` with `s.enemies` holding only the awake enemies, then put the list back in its order: the dormant ones where they
 * were, the ones `fn` removed gone, the ones it added appended (as a push would). No copy when nobody sleeps.
 */
export function withAwake(s: Pick<RunState, 'enemies'>, fn: () => void): void {
  const all = s.enemies;
  if (!all.some(isDormant)) {
    fn();
    return;
  }
  const awake = all.filter((e) => !isDormant(e));
  const before = new Set(awake);
  s.enemies = awake;
  try {
    fn();
  } finally {
    const after = s.enemies;
    const kept = new Set(after);
    const merged = all.filter((e) => (before.has(e) ? kept.has(e) : true));
    for (const e of after) if (!before.has(e)) merged.push(e);
    s.enemies = merged;
  }
}
