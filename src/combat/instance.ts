/**
 * Tok instancji (DESIGN 5.2c): a row of answers to the point carries the case up through the courts. Every instance reached lends its
 * weight to the applicant and keeps what the lower ones gave; an answer beside the point sends the case one instance back, not to
 * the start. The row does not run out while nobody stands against it.
 */
import type { Bus } from '../core/events';
import { spawnElite, spawnWave } from '../enemies/spawn';
import type { Enemy } from '../entities/types';
import { t } from '../i18n';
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

/** An appeal of the other side comes this often at most, and again and again while the last instance is held, seconds. */
export const APPEAL_GAP_S = 9;
export const APPEAL_LAST_S = 16;
/** Whoever is standing already counts against the number that comes in: an appeal never turns a fight into a crowd. */
export const APPEAL_FULL = 16;

/** Who comes in when the case reaches instance `n`: heads, and how many of them carry a title. Pure. */
export function appealOf(n: number, awake: number): { heads: number; elites: number } {
  if (n < 2) return { heads: 0, elites: 0 };
  const room = Math.max(0, APPEAL_FULL - awake);
  return { heads: Math.min(room, n + 1), elites: room > 0 ? Math.max(0, n - 3) : 0 };
}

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

/**
 * The other side does not take a won instance lying down (DESIGN 5.2c "Apelacja"): it comes in from the edge of the view, awake. The better
 * the applicant argues, the harder the room argues back.
 */
function appeal(s: RunState, bus: Bus, n: number): void {
  const d = s.dispute;
  const p = s.player;
  if (!d || s.victoryAt !== null || s.page.meeting?.phase === 'on') return;
  const near = s.enemies.filter((e) => e.hp > 0 && !isDormant(e) && Math.hypot(e.x - p.x, e.y - p.y) < 700).length;
  const { heads, elites } = appealOf(n, near);
  if (heads <= 0) return;
  d.appealAt = s.time;
  const spot = { minRadius: 270, maxRadius: 400, minPlayer: 250, pack: false };
  const got = spawnWave(s, s.ticket.family, heads, p, spot);
  const boss = s.enemies.some((e) => e.boss);
  for (let i = 0; i < elites && !boss; i++) {
    const at = got[i];
    const e = at ? spawnElite(s, s.ticket.family, { x: at.x, y: at.y }, undefined, { pack: false }) : null;
    if (e) got.push(e);
  }
  if (got.length === 0) return;
  bus.emit('instance:appeal', { n, count: got.length });
  bus.emit('stamp', { text: t('combat.instance.appeal'), x: p.x, y: p.y - 130 });
  if (!s.devicesTold?.includes('apelacja')) {
    (s.devicesTold ??= []).push('apelacja');
    bus.emit('footnote', { text: t('combat.instance.appealNote') });
  }
}

/** Per step: the clock of the row stands while nobody near is standing on a claim; an instance reached or lost is announced. */
export function tickInstance(s: RunState, bus: Bus, dt: number): void {
  const d = s.dispute;
  if (!d) return;
  if (d.streak > 0 && s.time < d.until + dt && !s.enemies.some((e) => e.hp > 0 && !isDormant(e) && Math.hypot(e.x - s.player.x, e.y - s.player.y) < QUIET_R)) d.until += dt;
  const n = instanceOf(s);
  if (n === 5 && s.time - (d.appealAt ?? -99) >= APPEAL_LAST_S) appeal(s, bus, n);
  if (n === (d.instance ?? 0)) return;
  const up = n > (d.instance ?? 0);
  d.instance = n;
  d.top = Math.max(d.top ?? 0, n);
  bus.emit('instance:changed', { n, up });
  if (up && s.time - (d.appealAt ?? -99) >= APPEAL_GAP_S) appeal(s, bus, n);
}
