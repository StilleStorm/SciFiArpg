/**
 * The way round things: a walk to a clicked point goes through doors and past fences instead of leaning on them. A straight line when
 * nothing stands in it, else A* over a coarse grid of the page's colliders, pulled taut. The mouths of the pneumatic post are walked
 * round too, unless the point clicked lies in one: a walk to the exit must not end at the other end of the page.
 * Pure: page + points in, waypoints out.
 */
import type { Vec } from '../core/vec';
import { type Page, pageColliders } from './pages';

const CELL = 20;
/** Extra room past the body, so a taut route does not scrape along a corner. */
const SLACK = 2;

/** Room kept from the middle of a mouth of the post, units; it takes whoever comes nearer than `DEVICE.tubeR` (world/devices.ts). */
export const MOUTH = 48;
/** The mouths of the post on this page, but for the one `b` was clicked in. */
const mouths = (page: Page, b: Vec): Vec[] =>
  (page.devices ?? []).flatMap((d) => (d.kind === 'poczta' && d.to ? [{ x: d.x, y: d.y }, d.to] : [])).filter((m) => Math.hypot(m.x - b.x, m.y - b.y) >= MOUTH);

interface Grid {
  key: object;
  r: number;
  cols: number;
  rows: number;
  shut: Uint8Array;
  cost: Float32Array;
  from: Int32Array;
}
const grids = new WeakMap<Page, Grid>();

/** Whether a point lies on a floor: a page of rooms has nothing to stand on between them. */
export const inRoom = (page: Page, x: number, y: number): boolean =>
  page.gen < 2 || page.zones.length < 2 || page.zones.some((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h);

function gridOf(page: Page, r: number): Grid {
  const { key, all } = pageColliders(page);
  const old = grids.get(page);
  if (old && old.key === key && old.r === r) return old;
  const cols = Math.ceil(page.w / CELL);
  const rows = Math.ceil(page.h / CELL);
  const shut = new Uint8Array(cols * rows);
  const lo = page.inset + r;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = (x + 0.5) * CELL;
      const py = (y + 0.5) * CELL;
      if (px < lo || py < lo || px > page.w - lo || py > page.h - lo || !inRoom(page, px, py)) shut[y * cols + x] = 1;
    }
  }
  for (const c of all) {
    const R = c.r + r + SLACK;
    for (let y = Math.max(0, Math.floor((c.y - R) / CELL)); y <= Math.min(rows - 1, Math.floor((c.y + R) / CELL)); y++) {
      for (let x = Math.max(0, Math.floor((c.x - R) / CELL)); x <= Math.min(cols - 1, Math.floor((c.x + R) / CELL)); x++) {
        if (Math.hypot((x + 0.5) * CELL - c.x, (y + 0.5) * CELL - c.y) < R) shut[y * cols + x] = 1;
      }
    }
  }
  for (const m of mouths(page, { x: Infinity, y: Infinity })) {
    for (let y = Math.max(0, Math.floor((m.y - MOUTH) / CELL)); y <= Math.min(rows - 1, Math.floor((m.y + MOUTH) / CELL)); y++) {
      for (let x = Math.max(0, Math.floor((m.x - MOUTH) / CELL)); x <= Math.min(cols - 1, Math.floor((m.x + MOUTH) / CELL)); x++) {
        if (Math.hypot((x + 0.5) * CELL - m.x, (y + 0.5) * CELL - m.y) < MOUTH) shut[y * cols + x] = 1;
      }
    }
  }
  const g = { key, r, cols, rows, shut, cost: new Float32Array(cols * rows), from: new Int32Array(cols * rows) };
  grids.set(page, g);
  return g;
}

/** Whether a body of radius `r` walks from `a` to `b` without touching a collider (one it already touches at `a` does not count) or stepping into a mouth of `shun`. */
export function clearWay(page: Page, a: Vec, b: Vec, r: number, shun: readonly Vec[] = []): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const meets = (c: Vec, R: number): boolean => {
    const k = len2 > 0 ? Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2)) : 0;
    return k > 0 && Math.hypot(a.x + dx * k - c.x, a.y + dy * k - c.y) < R;
  };
  for (const c of pageColliders(page).all) if (meets(c, c.r + r)) return false;
  return !shun.some((m) => meets(m, MOUTH - SLACK));
}

/** The open cell nearest to a point (rings outward), or -1. */
function openNear(g: Grid, p: Vec): number {
  const cx = Math.max(0, Math.min(g.cols - 1, Math.floor(p.x / CELL)));
  const cy = Math.max(0, Math.min(g.rows - 1, Math.floor(p.y / CELL)));
  for (let ring = 0; ring < 16; ring++) {
    let best = -1;
    let bestD = Infinity;
    for (let y = Math.max(0, cy - ring); y <= Math.min(g.rows - 1, cy + ring); y++) {
      for (let x = Math.max(0, cx - ring); x <= Math.min(g.cols - 1, cx + ring); x++) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== ring || g.shut[y * g.cols + x]) continue;
        const d = Math.hypot((x + 0.5) * CELL - p.x, (y + 0.5) * CELL - p.y);
        if (d < bestD) [best, bestD] = [y * g.cols + x, d];
      }
    }
    if (best >= 0) return best;
  }
  return -1;
}

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Waypoints from `a` (not included) to `b`; when `b` cannot be reached, to the nearest place that can. Never empty. */
export function routeTo(page: Page, a: Vec, b: Vec, r: number): Vec[] {
  const shun = mouths(page, b);
  if (clearWay(page, a, b, r, shun)) return [{ x: b.x, y: b.y }];
  const g = gridOf(page, r);
  const start = openNear(g, a);
  const goal = openNear(g, b);
  if (start < 0 || goal < 0) return [{ x: b.x, y: b.y }];
  const { cols, rows, shut, cost, from } = g;
  cost.fill(Infinity);
  const gx = goal % cols;
  const gy = Math.floor(goal / cols);
  const left = (i: number): number => {
    const dx = Math.abs((i % cols) - gx);
    const dy = Math.abs(Math.floor(i / cols) - gy);
    return Math.max(dx, dy) + 0.4142 * Math.min(dx, dy);
  };
  // a binary heap of [estimate, cell], flat
  const he: number[] = [];
  const hi: number[] = [];
  const push = (e: number, i: number): void => {
    let k = he.length;
    while (k > 0) {
      const up = (k - 1) >> 1;
      const ue = he[up] ?? 0;
      if (ue <= e) break;
      he[k] = ue;
      hi[k] = hi[up] ?? 0;
      k = up;
    }
    he[k] = e;
    hi[k] = i;
  };
  const pop = (): number => {
    const top = hi[0] ?? -1;
    const e = he.pop() ?? 0;
    const i = hi.pop() ?? 0;
    const n = he.length;
    if (n > 0) {
      let k = 0;
      for (;;) {
        let c = 2 * k + 1;
        if (c >= n) break;
        if (c + 1 < n && (he[c + 1] ?? 0) < (he[c] ?? 0)) c++;
        const ce = he[c] ?? 0;
        if (ce >= e) break;
        he[k] = ce;
        hi[k] = hi[c] ?? 0;
        k = c;
      }
      he[k] = e;
      hi[k] = i;
    }
    return top;
  };
  cost[start] = 0;
  from[start] = -1;
  push(left(start), start);
  const done = new Uint8Array(cols * rows);
  let end = start;
  let endLeft = left(start);
  while (he.length > 0) {
    const i = pop();
    if (done[i]) continue;
    done[i] = 1;
    const l = left(i);
    if (l < endLeft) [end, endLeft] = [i, l];
    if (i === goal) break;
    const x = i % cols;
    const y = Math.floor(i / cols);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const j = ny * cols + nx;
      if (shut[j] || done[j]) continue;
      if (dx !== 0 && dy !== 0 && (shut[y * cols + nx] || shut[ny * cols + x])) continue; // no cutting of corners
      const c = (cost[i] ?? 0) + (dx !== 0 && dy !== 0 ? 1.4142 : 1);
      if (c >= (cost[j] ?? Infinity)) continue;
      cost[j] = c;
      from[j] = i;
      push(c + left(j), j);
    }
  }
  const cells: Vec[] = [];
  for (let i = end; i >= 0; i = from[i] ?? -1) cells.push({ x: ((i % cols) + 0.5) * CELL, y: (Math.floor(i / cols) + 0.5) * CELL });
  cells.reverse();
  const last = cells[cells.length - 1];
  if (last && end === goal && clearWay(page, last, b, r, shun)) cells.push({ x: b.x, y: b.y });
  // pulled taut: from each kept point to the farthest one in plain sight
  const out: Vec[] = [];
  let at: Vec = a;
  let k = 0;
  while (k < cells.length) {
    let far = k;
    for (let j = Math.min(cells.length - 1, k + 60); j > k; j--) {
      const c = cells[j];
      if (c && clearWay(page, at, c, r, shun)) {
        far = j;
        break;
      }
    }
    const next = cells[far];
    if (!next) break;
    out.push(next);
    at = next;
    k = far + 1;
  }
  return out.length > 0 ? out : [{ x: b.x, y: b.y }];
}

/** The point `ahead` units along a route from `a`. */
export function alongRoute(a: Vec, route: readonly Vec[], ahead: number): Vec {
  let at = a;
  let left = ahead;
  for (const p of route) {
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (d >= left && d > 0) return { x: at.x + ((p.x - at.x) * left) / d, y: at.y + ((p.y - at.y) * left) / d };
    left -= d;
    at = p;
  }
  return at;
}
