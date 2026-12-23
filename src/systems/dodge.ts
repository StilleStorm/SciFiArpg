/**
 * "Unik od tematu" (DESIGN 5.5): every hero's short side-step. It goes where the player steers or walks, else away from the nearest
 * enemy; while it lasts (and a moment after) no blow lands. Space, or the small pad.
 */
import type { Bus } from '../core/events';
import { isStunned } from '../combat/status';
import { resolveMove } from '../world/pages';
import type { RunState } from '../world/run';

export const DODGE_S = 0.2;
export const DODGE_DIST = 135;
/** Safe this long from the start of the step, seconds. */
export const DODGE_SAFE_S = 0.34;
export const DODGE_CD_S = 1.3;

export interface Dodge {
  /** Unit direction. */
  dx: number;
  dy: number;
  /** Seconds since the step began. */
  t: number;
  /** A blow was already dodged in this step (one note each). */
  noted?: boolean;
}

export const isDodging = (s: RunState): boolean => s.player.dodge !== undefined && s.player.dodge.t < DODGE_S;
export const isSafe = (s: RunState): boolean => s.player.dodge !== undefined && s.player.dodge.t < DODGE_SAFE_S;
/** Share of the cooldown still to run, 0 = ready. */
export const dodgeLeft = (s: RunState): number => (s.player.dodge ? Math.max(0, 1 - s.player.dodge.t / DODGE_CD_S) : 0);

export function startDodge(s: RunState, bus: Bus): boolean {
  const p = s.player;
  if (s.status !== 'running' || s.modal || s.turning || p.dodge || isStunned(p) || p.suspended) return false;
  let dx = 0;
  let dy = 0;
  if (p.steer && p.steer.mag > 0) {
    dx = p.steer.dx;
    dy = p.steer.dy;
  } else if (p.target) {
    dx = p.target.x - p.x;
    dy = p.target.y - p.y;
  } else {
    let near = Infinity;
    for (const e of s.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < near && d < 260) {
        near = d;
        dx = p.x - e.x;
        dy = p.y - e.y;
      }
    }
  }
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    dx = p.facing;
    dy = 0;
  } else {
    dx /= len;
    dy /= len;
  }
  p.dodge = { dx, dy, t: 0 };
  bus.emit('player:dodge', { x: p.x, y: p.y, dx, dy });
  return true;
}

/** Per step, before the walk: true while the side-step moves the hero (the walk waits). */
export function tickDodge(s: RunState, dt: number): boolean {
  const p = s.player;
  const d = p.dodge;
  if (!d) return false;
  const moving = d.t < DODGE_S;
  if (moving) {
    // fast at first, slow at the end
    const k0 = Math.min(1, d.t / DODGE_S);
    const k1 = Math.min(1, (d.t + dt) / DODGE_S);
    const ease = (k: number): number => 1 - (1 - k) * (1 - k);
    const step = DODGE_DIST * (ease(k1) - ease(k0));
    p.x += d.dx * step;
    p.y += d.dy * step;
    resolveMove(s.page, p, p.r);
    p.moving = true;
    if (Math.abs(d.dx) > 0.2) p.facing = d.dx > 0 ? 1 : -1;
  }
  d.t += dt;
  if (d.t >= DODGE_CD_S) delete p.dodge;
  return moving;
}

/** A blow on the hero falls beside: true when the side-step (or its tail) takes it. */
export function dodgesBlow(s: RunState, bus: Bus): boolean {
  if (!isSafe(s)) return false;
  const d = s.player.dodge;
  if (d && !d.noted) {
    d.noted = true;
    bus.emit('player:dodged', { x: s.player.x, y: s.player.y });
  }
  return true;
}
