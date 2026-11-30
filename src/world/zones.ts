/**
 * Zones of a generation-2 run page (DESIGN 4 "Pages as levels"): the page is cut into a LEVEL_COLS x LEVEL_ROWS grid of cells; a
 * winding route of ROUTE_MIN..ROUTE_MAX cells leads from the entrance cell to the exit's corner cell, one or two dead-end side
 * cells hang off it. Every border of a used cell is a wall; the borders the route (or a side zone) passes through get a door.
 * A flood fill for a body of radius FLOOD_BODY proves the exit and every zone walkable. Pure functions, seeded rng only.
 */
import type { Rng } from '../core/rng';
import type { Vec } from '../core/vec';
import { DOOR_W, FLOOD_BODY, FLOOD_CELL, LEVEL_COLS, LEVEL_ROWS, ROUTE_MAX, ROUTE_MIN, SIDE_MAX, SIDE_MIN } from '../balance/level';
import type { Circle } from './pages';

export interface Zone {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'route' | 'side';
  /** Position along the route (entrance zone 0); a side zone has the order of the route zone it hangs off. */
  order: number;
}

export interface Cell {
  c: number;
  r: number;
}

/** A border between two cells: horizontal (`y` fixed, from x0 to x1) or vertical (`x` fixed, from y0 to y1), with an optional door centre `t`. */
export interface Border {
  axis: 'h' | 'v';
  /** The fixed coordinate (y of a horizontal border, x of a vertical one). */
  at: number;
  t0: number;
  t1: number;
  door: number | null;
}

export interface ZonePlan {
  zones: Zone[];
  /** The cell of each zone, by zone id. */
  cells: Cell[];
  borders: Border[];
}

/** What a zone border is built of (render/walls.ts draws it; world/levelPage.ts picks it by the location). */
export type WallStyle = 'akta' | 'regal' | 'rack' | 'scianka' | 'plot' | 'skala' | 'mur' | 'paczki';

/**
 * One continuous run of a zone border as it is drawn: from t0 to t1 along the border, `half` thick either side of it. A jamb end
 * stands at a door (a post is drawn there, and the threshold from jamb1 across the door). Drawing only: the colliders are the wall obstacles'.
 */
export interface WallRun {
  axis: 'h' | 'v';
  at: number;
  t0: number;
  t1: number;
  half: number;
  style: WallStyle;
  jamb0: boolean;
  jamb1: boolean;
  seed: number;
}

const key = (c: Cell): number => c.r * LEVEL_COLS + c.c;

/** The cell a point stands in. */
export function cellOf(p: Vec, w: number, h: number): Cell {
  const cw = w / LEVEL_COLS;
  const ch = h / LEVEL_ROWS;
  return { c: Math.min(LEVEL_COLS - 1, Math.max(0, Math.floor(p.x / cw))), r: Math.min(LEVEL_ROWS - 1, Math.max(0, Math.floor(p.y / ch))) };
}

function neighbours(c: Cell): Cell[] {
  return [
    { c: c.c + 1, r: c.r },
    { c: c.c - 1, r: c.r },
    { c: c.c, r: c.r + 1 },
    { c: c.c, r: c.r - 1 },
  ].filter((n) => n.c >= 0 && n.c < LEVEL_COLS && n.r >= 0 && n.r < LEVEL_ROWS);
}

/** Every simple path of cells from `a` to `b` whose length (in cells) is within [lo, hi]. */
export function routesBetween(a: Cell, b: Cell, lo: number, hi: number): Cell[][] {
  const out: Cell[][] = [];
  const path: Cell[] = [a];
  const used = new Set<number>([key(a)]);
  const walk = (at: Cell): void => {
    if (at.c === b.c && at.r === b.r) {
      if (path.length >= lo) out.push([...path]);
      return;
    }
    if (path.length >= hi) return;
    for (const n of neighbours(at)) {
      if (used.has(key(n))) continue;
      used.add(key(n));
      path.push(n);
      walk(n);
      path.pop();
      used.delete(key(n));
    }
  };
  walk(a);
  return out;
}

/** Roll the doors of the borders of `cells` linked by `links` (pairs of cell keys). */
function bordersFor(r: Rng, cells: Cell[], links: Set<string>, w: number, h: number): Border[] {
  const cw = w / LEVEL_COLS;
  const ch = h / LEVEL_ROWS;
  const used = new Set(cells.map(key));
  const out: Border[] = [];
  const seen = new Set<string>();
  for (const cell of cells) {
    for (const n of neighbours(cell)) {
      const a = Math.min(key(cell), key(n));
      const b = Math.max(key(cell), key(n));
      const id = `${a}-${b}`;
      if (seen.has(id)) continue;
      seen.add(id);
      const linked = links.has(id);
      if (!linked && !used.has(key(n)) && !used.has(key(cell))) continue;
      const horizontal = n.r !== cell.r;
      const t0 = horizontal ? Math.min(cell.c, n.c) * cw : Math.min(cell.r, n.r) * ch;
      const t1 = t0 + (horizontal ? cw : ch);
      const at = horizontal ? Math.max(cell.r, n.r) * ch : Math.max(cell.c, n.c) * cw;
      const margin = DOOR_W / 2 + 90;
      out.push({ axis: horizontal ? 'h' : 'v', at, t0, t1, door: linked ? r.range(t0 + margin, t1 - margin) : null });
    }
  }
  return out;
}

const linkId = (a: Cell, b: Cell): string => `${Math.min(key(a), key(b))}-${Math.max(key(a), key(b))}`;

/**
 * The zone plan of a page entered at `entry` with its exit at `exit` (a corner point): route cells from the entrance to the exit's
 * cell, side cells off the route (never off the exit's cell when another will do), the borders and their doors.
 */
export function planZones(r: Rng, entry: Vec, exit: Vec, w: number, h: number): ZonePlan {
  const a = cellOf(entry, w, h);
  const b = cellOf(exit, w, h);
  let routes = routesBetween(a, b, ROUTE_MIN, ROUTE_MAX);
  if (routes.length === 0) routes = routesBetween(a, b, 2, LEVEL_COLS * LEVEL_ROWS);
  const route = r.pick(routes);
  const onRoute = new Set(route.map(key));
  const links = new Set<string>();
  for (let i = 1; i < route.length; i++) {
    const p = route[i - 1];
    const q = route[i];
    if (p && q) links.add(linkId(p, q));
  }
  // side zones: free cells next to a route cell that is not the entrance nor the exit when possible
  const candidates: { cell: Cell; parent: number }[] = [];
  route.forEach((rc, i) => {
    for (const n of neighbours(rc)) {
      if (onRoute.has(key(n)) || candidates.some((x) => key(x.cell) === key(n))) continue;
      candidates.push({ cell: n, parent: i });
    }
  });
  const inner = candidates.filter((x) => x.parent > 0 && x.parent < route.length - 1);
  const pool = inner.length >= SIDE_MIN ? inner : candidates;
  const want = Math.min(pool.length, r.int(SIDE_MIN, SIDE_MAX));
  const sides: { cell: Cell; parent: number }[] = [];
  const left = [...pool];
  while (sides.length < want && left.length > 0) {
    const i = r.int(0, left.length - 1);
    const got = left.splice(i, 1)[0];
    if (!got) break;
    sides.push(got);
    // two side zones never touch each other (each a dead end)
    for (let j = left.length - 1; j >= 0; j--) {
      const o = left[j];
      if (o && (key(o.cell) === key(got.cell) || Math.abs(o.cell.c - got.cell.c) + Math.abs(o.cell.r - got.cell.r) === 1)) left.splice(j, 1);
    }
  }
  const cw = w / LEVEL_COLS;
  const ch = h / LEVEL_ROWS;
  const zones: Zone[] = [];
  const cells: Cell[] = [];
  route.forEach((cell, i) => {
    zones.push({ id: zones.length, x: cell.c * cw, y: cell.r * ch, w: cw, h: ch, kind: 'route', order: i });
    cells.push(cell);
  });
  for (const s of sides) {
    const parent = route[s.parent];
    if (parent) links.add(linkId(parent, s.cell));
    zones.push({ id: zones.length, x: s.cell.c * cw, y: s.cell.r * ch, w: cw, h: ch, kind: 'side', order: s.parent });
    cells.push(s.cell);
  }
  return { zones, cells, borders: bordersFor(r, cells, links, w, h) };
}

/** Re-roll the doors of `plan` (the walls are regenerated, never the seed). */
export function rerollDoors(r: Rng, plan: ZonePlan): void {
  for (const b of plan.borders) {
    if (b.door === null) continue;
    const margin = DOOR_W / 2 + 90;
    b.door = r.range(b.t0 + margin, b.t1 - margin);
  }
}

/** The point on a border at position t. */
export const borderPoint = (b: Border, t: number): Vec => (b.axis === 'h' ? { x: t, y: b.at } : { x: b.at, y: t });

/** The interval [lo, hi] along the border a collider blocks for a body of radius `body`, or null. */
export function blockedSpan(b: Border, c: Circle, body = FLOOD_BODY): [number, number] | null {
  const along = b.axis === 'h' ? c.x : c.y;
  const perp = Math.abs((b.axis === 'h' ? c.y : c.x) - b.at);
  const reach = c.r + body;
  if (perp >= reach) return null;
  const half = Math.sqrt(reach * reach - perp * perp);
  return [along - half, along + half];
}

// ---------- flood fill ----------

export interface Reach {
  cols: number;
  rows: number;
  cell: number;
  /** 1 = reachable from the start. */
  seen: Uint8Array;
}

/** Cells (FLOOD_CELL) a body of radius FLOOD_BODY can reach from `from` without touching a collider or the paper's edge. */
export function flood(colliders: readonly Circle[], w: number, h: number, inset: number, from: Vec): Reach {
  const cell = FLOOD_CELL;
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const blocked = new Uint8Array(cols * rows);
  const lo = inset + FLOOD_BODY;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = (i + 0.5) * cell;
      const y = (j + 0.5) * cell;
      if (x < lo || y < lo || x > w - lo || y > h - lo) blocked[j * cols + i] = 1;
    }
  }
  for (const c of colliders) {
    const rr = c.r + FLOOD_BODY;
    const i0 = Math.max(0, Math.floor((c.x - rr) / cell));
    const i1 = Math.min(cols - 1, Math.floor((c.x + rr) / cell));
    const j0 = Math.max(0, Math.floor((c.y - rr) / cell));
    const j1 = Math.min(rows - 1, Math.floor((c.y + rr) / cell));
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const dx = (i + 0.5) * cell - c.x;
        const dy = (j + 0.5) * cell - c.y;
        if (dx * dx + dy * dy < rr * rr) blocked[j * cols + i] = 1;
      }
    }
  }
  const seen = new Uint8Array(cols * rows);
  // start at the free cell nearest to `from`
  let start = -1;
  let best = Infinity;
  const si = Math.floor(from.x / cell);
  const sj = Math.floor(from.y / cell);
  for (let j = Math.max(0, sj - 4); j <= Math.min(rows - 1, sj + 4); j++) {
    for (let i = Math.max(0, si - 4); i <= Math.min(cols - 1, si + 4); i++) {
      if (blocked[j * cols + i]) continue;
      const d = (i - si) ** 2 + (j - sj) ** 2;
      if (d < best) {
        best = d;
        start = j * cols + i;
      }
    }
  }
  if (start < 0) return { cols, rows, cell, seen };
  const queue = new Int32Array(cols * rows);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  seen[start] = 1;
  while (head < tail) {
    const k = queue[head++] ?? 0;
    const i = k % cols;
    const j = (k - i) / cols;
    const visit = (n: number): void => {
      if (!seen[n] && !blocked[n]) {
        seen[n] = 1;
        queue[tail++] = n;
      }
    };
    if (i > 0) visit(k - 1);
    if (i < cols - 1) visit(k + 1);
    if (j > 0) visit(k - cols);
    if (j < rows - 1) visit(k + cols);
  }
  return { cols, rows, cell, seen };
}

/** Whether the body can stand at `p` (its flood cell was reached). */
export function reached(f: Reach, p: Vec): boolean {
  const i = Math.floor(p.x / f.cell);
  const j = Math.floor(p.y / f.cell);
  if (i < 0 || j < 0 || i >= f.cols || j >= f.rows) return false;
  return f.seen[j * f.cols + i] === 1;
}

/** Whether some reached cell lies within `radius` of `p`. */
export function reachedNear(f: Reach, p: Vec, radius: number): boolean {
  const n = Math.ceil(radius / f.cell);
  const si = Math.floor(p.x / f.cell);
  const sj = Math.floor(p.y / f.cell);
  for (let j = Math.max(0, sj - n); j <= Math.min(f.rows - 1, sj + n); j++) {
    for (let i = Math.max(0, si - n); i <= Math.min(f.cols - 1, si + n); i++) {
      if (!f.seen[j * f.cols + i]) continue;
      if (Math.hypot((i + 0.5) * f.cell - p.x, (j + 0.5) * f.cell - p.y) <= radius) return true;
    }
  }
  return false;
}

/** Share of the zone's flood cells that were reached (0..1). */
export function zoneReach(f: Reach, z: Zone): number {
  let all = 0;
  let got = 0;
  for (let j = Math.floor(z.y / f.cell); j < Math.min(f.rows, Math.ceil((z.y + z.h) / f.cell)); j++) {
    for (let i = Math.floor(z.x / f.cell); i < Math.min(f.cols, Math.ceil((z.x + z.w) / f.cell)); i++) {
      all++;
      if (f.seen[j * f.cols + i]) got++;
    }
  }
  return all > 0 ? got / all : 0;
}

/** Whether the straight line from `a` to `b` passes through no collider (line of sight). */
export function inSight(colliders: readonly Circle[], a: Vec, b: Vec): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  return colliders.every((c) => {
    const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2));
    return Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y) > c.r;
  });
}
