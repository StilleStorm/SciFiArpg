import { isStunned, statusSpeedMul } from '../combat/status';
import type { Bus } from '../core/events';
import { resolveMove } from '../world/pages';
import { routeTo } from '../world/route';
import type { RunState } from '../world/run';
import type { Vec } from '../core/vec';

const ARRIVE = 3;
const STUCK_LIMIT = 0.35;
const EDGE_NOTE_COOLDOWN = 3;
/** The walk is thought over again this often (s), and at once when the goal has moved this far. */
const RETHINK_S = 0.3;
const GOAL_MOVED = 40;

interface Walk {
  page: object;
  goal: Vec;
  way: Vec[];
  /** The route ends at the goal itself (else at the nearest place to it that can be reached). */
  whole: boolean;
  age: number;
}
const walks = new WeakMap<object, Walk>();

/** Where to head now on the way to `p.target`: the next bend of the route. Null = as near as one can get. */
function nextBend(s: RunState, target: Vec, dt: number): Vec | null {
  const p = s.player;
  let w = walks.get(p);
  if (w) w.age += dt;
  if (!w || w.page !== s.page || w.age > RETHINK_S || Math.hypot(w.goal.x - target.x, w.goal.y - target.y) > GOAL_MOVED) {
    const way = routeTo(s.page, p, target, p.r);
    const end = way[way.length - 1];
    w = { page: s.page, goal: { x: target.x, y: target.y }, way, whole: end !== undefined && end.x === target.x && end.y === target.y, age: 0 };
    walks.set(p, w);
  }
  let head = w.way[0];
  while (head && w.way.length > (w.whole ? 1 : 0) && Math.hypot(head.x - p.x, head.y - p.y) < ARRIVE) {
    w.way.shift();
    head = w.way[0];
  }
  if (!head) return null;
  return w.whole && w.way.length === 1 ? target : head;
}

/** Walk the player toward `player.target`, slide along obstacles, stop at the page edge. */
export function movePlayer(s: RunState, bus: Bus, dt: number): void {
  const p = s.player;
  s.edgeCooldown = Math.max(0, s.edgeCooldown - dt);
  p.moving = false;
  const speed = p.speed * (p.gearSpeed ?? 1) * statusSpeedMul(p); // do_weryfikacji halves it, zablokowany stops it; gearSpeed: a worn set (items/sets.ts)
  if (isStunned(p)) {
    p.stuck = 0;
    resolveMove(s.page, p, p.r);
    return;
  }
  const steer = p.steer;
  if (steer && steer.mag > 0) {
    // Joystick: velocity from the stick, the walk target is forgotten. Walls and obstacles slide as for a walk.
    p.target = null;
    const step = speed * steer.mag * dt;
    const bx = p.x;
    const by = p.y;
    p.x += steer.dx * step;
    p.y += steer.dy * step;
    if (Math.abs(steer.dx) > 0.2) p.facing = steer.dx > 0 ? 1 : -1;
    const side = resolveMove(s.page, p, p.r);
    if (side && s.edgeCooldown <= 0) {
      s.edgeCooldown = EDGE_NOTE_COOLDOWN;
      bus.emit('page:edge', { x: p.x, y: p.y, side });
    }
    p.moving = Math.hypot(p.x - bx, p.y - by) > step * 0.25;
    p.stuck = 0;
    return;
  }
  if (p.target) {
    const head = nextBend(s, p.target, dt);
    const dx = head ? head.x - p.x : 0;
    const dy = head ? head.y - p.y : 0;
    const d = Math.hypot(dx, dy);
    if (d < ARRIVE) {
      p.target = null;
    } else {
      const step = Math.min(d, speed * dt);
      const bx = p.x;
      const by = p.y;
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
      p.moving = true;
      if (Math.abs(dx) > 0.5) p.facing = dx > 0 ? 1 : -1;
      const side = resolveMove(s.page, p, p.r);
      if (side && Math.hypot(p.x - bx, p.y - by) < step * 0.25) { // pressed against the frame; sliding along it is still a walk
        if (s.edgeCooldown <= 0) {
          s.edgeCooldown = EDGE_NOTE_COOLDOWN;
          bus.emit('page:edge', { x: p.x, y: p.y, side });
        }
        p.target = null;
        p.moving = false;
      } else if (Math.hypot(p.x - bx, p.y - by) < step * 0.25) {
        p.stuck += dt;
        if (p.stuck > STUCK_LIMIT) {
          p.target = null;
          p.moving = false;
        }
      } else {
        p.stuck = 0;
      }
      return;
    }
  }
  p.stuck = 0;
  resolveMove(s.page, p, p.r);
}
