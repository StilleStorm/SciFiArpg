/**
 * Room to speak (DESIGN 3.7): in a fight the riposte has the floor. A stamp or a pencilled word that happens beside it is set down where
 * it covers the least: off the furniture, off the reply, off the claims, off the figures. Pure geometry; what is taken is told by `setFloor`.
 */
import { type Box, inflate, overlaps } from './keepOut';

/** Something on the page that should stay readable; `weight` says how much it hurts to cover it. */
export interface Taken extends Box {
  weight: number;
}
export interface Floor {
  /** The part of the page free of the furniture that spans the screen. */
  free: Box;
  /** The furniture: never covered. */
  blocks: readonly Box[];
  taken: readonly Taken[];
}

let source: (() => Floor | null) | null = null;
/** Who knows what is on the page now (main.ts); null in tests and in the base, where prints land where they are asked to. */
export function setFloor(fn: (() => Floor | null) | null): void {
  source = fn;
}

/** The price of covering: for each thing under `b` its weight by the share of it (or of `b`, whichever is more) that is hidden. Pure. */
export function coverCost(b: Box, taken: readonly Taken[]): number {
  let cost = 0;
  const own = Math.max(1, (b.x1 - b.x0) * (b.y1 - b.y0));
  for (const k of taken) {
    if (!overlaps(b, k)) continue;
    const a = (Math.min(b.x1, k.x1) - Math.max(b.x0, k.x0)) * (Math.min(b.y1, k.y1) - Math.max(b.y0, k.y0));
    const its = Math.max(1, (k.x1 - k.x0) * (k.y1 - k.y0));
    cost += k.weight * (0.25 + 0.75 * Math.min(1, a / Math.min(own, its)));
  }
  return cost;
}

const COLS = 8;
const ROWS = 7;
/** What one unit of distance from where it was asked for costs, against a weight of 1 for a covered figure. */
const FAR = 1 / 420;

/** Where a print of w x h asked for at (x, y), its middle, covers the least and is still near. Pure. */
export function quietSpot(x: number, y: number, w: number, h: number, f: Floor): { x: number; y: number; cost: number } {
  const lo = { x: f.free.x0 + w / 2 + 6, y: f.free.y0 + h / 2 + 6 };
  const hi = { x: f.free.x1 - w / 2 - 6, y: f.free.y1 - h / 2 - 6 };
  const blocks = f.blocks.map((b) => inflate(b, 4));
  let best = { x, y, cost: Infinity };
  const weigh = (cx: number, cy: number): void => {
    const b = { x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 };
    if (blocks.some((k) => overlaps(b, k))) return;
    const cost = coverCost(b, f.taken) + Math.hypot(cx - x, cy - y) * FAR;
    if (cost < best.cost) best = { x: cx, y: cy, cost };
  };
  if (x >= lo.x && x <= hi.x && y >= lo.y && y <= hi.y) weigh(x, y);
  if (hi.x >= lo.x && hi.y >= lo.y) {
    for (let i = 0; i <= COLS; i++) for (let j = 0; j <= ROWS; j++) weigh(lo.x + ((hi.x - lo.x) * i) / COLS, lo.y + ((hi.y - lo.y) * j) / ROWS);
  }
  return best;
}

/** The same against the page as it is now; the asked place when nobody keeps the floor or there is no room at all. */
export function settle(x: number, y: number, w: number, h: number): { x: number; y: number } {
  const f = source?.();
  if (!f) return { x, y };
  const at = quietSpot(x, y, w, h, f);
  return { x: at.x, y: at.y };
}
