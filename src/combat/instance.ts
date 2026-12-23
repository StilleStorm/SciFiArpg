/**
 * Tok instancji (DESIGN 5.2c): a row of answers to the point carries the case up through the courts. Every instance reached lends its
 * weight to the applicant and keeps what the lower ones gave; an answer beside the point sends the case one instance back, not to
 * the start. The row does not run out while nobody stands against it.
 */
import type { Bus } from '../core/events';
import type { Enemy } from '../entities/types';
import { applyDamage } from '../systems/combat';
import { isDormant } from '../systems/dormancy';
import type { RunState } from '../world/run';

/** Answers in a row that open each instance. */
export const INSTANCE_AT: readonly number[] = [3, 5, 8, 12, 20];
export type Instance = 0 | 1 | 2 | 3 | 4 | 5;

/** I: a quicker step. */
export const SPEED = 1.14;
/** II: an answer is heard by those standing round the refuted, for this share of its blow. */
export const ECHO_R = 170;
export const ECHO_SHARE = 0.4;
/** III: every blow of the hero. */
export const DMG = 1.25;
/** IV: racja an answer gives back, a share of the full. */
export const HEAL = 0.04;
/** V: the pads come back this soon after an answer, seconds. */
export const LAST_CD = 0.3;
/** The row waits while no standing claim is this near. */
export const QUIET_R = 520;

/** The instance a row of `streak` answers has reached. Pure. */
export function instanceFor(streak: number): Instance {
  let n = 0;
  for (const at of INSTANCE_AT) if (streak >= at) n++;
  return n as Instance;
}

export function instanceOf(s: Pick<RunState, 'dispute' | 'time'>): Instance {
  const d = s.dispute;
  return d && s.time < d.until ? instanceFor(d.streak) : 0;
}

/** Where a row of `streak` falls to when an answer misses the point: the foot of the instance below. Pure. */
export function sentBack(streak: number): number {
  const i = instanceFor(streak);
  return i >= 2 ? (INSTANCE_AT[i - 2] ?? 0) : 0;
}

/** Lay the instance's numbers on the step; returns the function that takes them off (as world/laws.ts lawPre). */
export function instancePre(s: RunState): () => void {
  const n = instanceOf(s);
  if (n === 0) return () => undefined;
  const p = s.player;
  const stats = p.stats;
  const [speed, lo, hi] = [p.speed, stats.dmgMin, stats.dmgMax];
  const k = n >= 3 ? DMG : 1;
  p.speed = speed * SPEED;
  stats.dmgMin = lo * k;
  stats.dmgMax = hi * k;
  return () => {
    if (p.speed === speed * SPEED) p.speed = speed;
    if (p.stats === stats && stats.dmgMin === lo * k) stats.dmgMin = lo;
    if (p.stats === stats && stats.dmgMax === hi * k) stats.dmgMax = hi;
  };
}

/** What an answer to `e` worth `amount` does beyond the blow itself. */
export function instanceAnswer(s: RunState, bus: Bus, e: Enemy, amount: number): void {
  const n = instanceOf(s);
  const p = s.player;
  if (n >= 2) {
    for (const o of [...s.enemies]) {
      if (o === e || o.hp <= 0 || Math.hypot(o.x - e.x, o.y - e.y) > ECHO_R + o.r) continue;
      applyDamage(s, bus, o, Math.max(1, Math.round(Math.min(amount, o.hpMax * (o.boss ? 0.06 : 1)) * ECHO_SHARE)), false);
    }
    bus.emit('instance:echo', { x: e.x, y: e.y, r: ECHO_R });
  }
  if (n >= 4) p.hp = Math.min(p.hpMax, p.hp + p.hpMax * HEAL);
}

/** Per step: the clock of the row stands while nobody near is standing on a claim; an instance reached or lost is announced. */
export function tickInstance(s: RunState, bus: Bus, dt: number): void {
  const d = s.dispute;
  if (!d) return;
  if (d.streak > 0 && s.time < d.until + dt && !s.enemies.some((e) => e.hp > 0 && !isDormant(e) && Math.hypot(e.x - s.player.x, e.y - s.player.y) < QUIET_R)) d.until += dt;
  const n = instanceOf(s);
  if (n === (d.instance ?? 0)) return;
  const up = n > (d.instance ?? 0);
  d.instance = n;
  d.top = Math.max(d.top ?? 0, n);
  bus.emit('instance:changed', { n, up });
}
