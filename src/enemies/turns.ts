/**
 * Taking turns (DESIGN 5.4b): a handful of opponents argue with the applicant at arm's length, whoever comes later stands in a loose ring
 * and waits until one of them is struck or walks off. A crowd stays a crowd, but every figure and every claim in it can be read.
 */
import type { Bus } from '../core/events';
import type { Enemy } from '../entities/types';
import { t } from '../i18n';
import type { RunState } from '../world/run';
import { rtOf } from './runtime';

export const TURNS = {
  /** So many argue at once; one more from the second act on or on an urgent ticket, one fewer beside a boss, who does the talking. */
  served: 4,
  /** The planet (0-based) the second act starts on. */
  bolder: 3,
  /** Half axes of the ring the rest wait on, units: wide as the view is wide. */
  rx: 190,
  ry: 130,
  /** Whoever is being served keeps the place until another stands this much closer, units. */
  keep: 45,
  /** An elite does not queue long: it counts as this much closer, units. */
  elite: 40,
  /** Beyond this nobody is in the queue yet, units. */
  far: 460,
  /** Waiting ones step back at this share of their speed. */
  back: 0.7,
  /** The queue is remarked upon when so many wait. */
  told: 3,
} as const;

export function servedAtOnce(s: RunState): number {
  return TURNS.served + ((s.plan?.planet ?? 0) >= TURNS.bolder || s.plan?.priority === 'krytyczny' ? 1 : 0) - (s.enemies.some((e) => e.boss) ? 1 : 0);
}

/** Once a step, before anybody moves: who argues now and who waits. Whoever shoots (`shoots`) keeps a distance of its own and does not queue. */
export function callTurns(s: RunState, bus: Bus, shoots: (e: Enemy) => boolean): void {
  const p = s.player;
  const line: { e: Enemy; d: number }[] = [];
  for (const e of s.enemies) {
    const rt = rtOf(e);
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (e.boss || e.hp <= 0 || e.mode !== 'chase' || rt.asleep || d > TURNS.far || shoots(e)) {
      rt.waits = false;
      continue;
    }
    line.push({ e, d: d - (rt.waits ? 0 : TURNS.keep) - (e.elite ? TURNS.elite : 0) });
  }
  line.sort((a, b) => a.d - b.d || a.e.id - b.e.id);
  const served = servedAtOnce(s);
  line.forEach(({ e }, i) => (rtOf(e).waits = i >= served));
  if (line.length - served >= TURNS.told && !s.devicesTold?.includes('kolejka')) {
    (s.devicesTold ??= []).push('kolejka');
    bus.emit('footnote', { text: t('enemies.turns.footnote') });
  }
}

/** Where on the way to its place in the ring somebody stands: under 1 inside it, over 1 outside. Pure. */
export const ringOf = (dx: number, dy: number): number => Math.hypot(dx / TURNS.rx, dy / TURNS.ry);

/** What a waiting one does: 1 comes up to the ring, -1 steps back out of it, 0 stands and waits. Pure. */
export function waitStep(dx: number, dy: number): -1 | 0 | 1 {
  const q = ringOf(dx, dy);
  return q > 1.15 ? 1 : q < 0.88 ? -1 : 0;
}
