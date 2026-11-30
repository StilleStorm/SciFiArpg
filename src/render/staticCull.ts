/**
 * Culling of the page's static ink (LEVEL decision 4): the props, obstacles, content marks and dried blots of a big page
 * that lie outside the view + CULL_MARGIN are display:none. Their boxes are measured once per drawn page and bucketed in a
 * coarse grid, so a frame looks only at the cells the view touches and at what was shown the frame before; a node's
 * display is written only when it changes. Nodes bigger than a cell or two (the frame, the floor, the header) always show,
 * and so does the exit's corner (its reveal draws it in).
 */
import { CULL_MARGIN, type CullRect } from './view';

/** Side of a grid cell, units. */
export const CULL_CELL = 400;
/** A node wider or taller than this is never culled. */
const BIG = 900;
/** The view is tested every this many frames (the margin covers what the camera can travel meanwhile). */
const EVERY = 4;

export interface CullGrid<T> {
  cols: number;
  rows: number;
  cells: T[][];
}

/** Bucket items by their boxes into cells of `cell` units over a w x h page (an item goes into every cell its box touches). Pure. */
export function bucketBoxes<T>(items: readonly { item: T; box: CullRect }[], w: number, h: number, cell = CULL_CELL): CullGrid<T> {
  const cols = Math.max(1, Math.ceil(w / cell));
  const rows = Math.max(1, Math.ceil(h / cell));
  const cells: T[][] = Array.from({ length: cols * rows }, () => []);
  const cx = (v: number): number => Math.max(0, Math.min(cols - 1, Math.floor(v / cell)));
  const cy = (v: number): number => Math.max(0, Math.min(rows - 1, Math.floor(v / cell)));
  for (const { item, box } of items) {
    for (let r = cy(box.y0); r <= cy(box.y1); r++) for (let q = cx(box.x0); q <= cx(box.x1); q++) cells[r * cols + q]?.push(item);
  }
  return { cols, rows, cells };
}

/** The items in the cells that `view` grown by `margin` touches (each once). Pure. */
export function visibleIn<T>(grid: CullGrid<T>, view: CullRect, margin = CULL_MARGIN, cell = CULL_CELL): Set<T> {
  const out = new Set<T>();
  const q0 = Math.max(0, Math.floor((view.x0 - margin) / cell));
  const q1 = Math.min(grid.cols - 1, Math.floor((view.x1 + margin) / cell));
  const r0 = Math.max(0, Math.floor((view.y0 - margin) / cell));
  const r1 = Math.min(grid.rows - 1, Math.floor((view.y1 + margin) / cell));
  for (let r = r0; r <= r1; r++) for (let q = q0; q <= q1; q++) for (const it of grid.cells[r * grid.cols + q] ?? []) out.add(it);
  return out;
}

/** The world box of an element in its layer: its bbox through its own transform. */
function worldBox(n: SVGGraphicsElement): CullRect | null {
  let b: DOMRect;
  try {
    b = n.getBBox();
  } catch {
    return null;
  }
  if (b.width === 0 && b.height === 0) return null;
  const m = n.transform.baseVal.consolidate()?.matrix;
  if (!m) return { x0: b.x, y0: b.y, x1: b.x + b.width, y1: b.y + b.height };
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [x, y] of [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]] as const) {
    xs.push(m.a * x + m.c * y + m.e);
    ys.push(m.b * x + m.d * y + m.f);
  }
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}

export interface StaticCull {
  /** Call every rendered frame of a run page with the camera's view. */
  frame(view: CullRect, page: { w: number; h: number }): void;
  /** Show everything again and forget the page (the base, a page turn's redraw). */
  reset(): void;
}

export function createStaticCull(pageLayer: SVGGElement): StaticCull {
  let ink: Element | null = null;
  let grid: CullGrid<SVGGraphicsElement> | null = null;
  let shown = new Set<SVGGraphicsElement>();
  let all: SVGGraphicsElement[] = [];
  let tick = 0;

  const reset = (): void => {
    for (const n of all) n.style.display = '';
    all = [];
    grid = null;
    ink = null;
    shown = new Set();
  };

  const measure = (page: { w: number; h: number }): void => {
    reset();
    ink = pageLayer.querySelector('[data-page-ink]');
    if (!ink) return;
    const items: { item: SVGGraphicsElement; box: CullRect }[] = [];
    for (const c of Array.from(ink.children)) {
      if (!(c instanceof SVGGraphicsElement) || c.hasAttribute('data-exit') || c.querySelector('[data-exit]')) continue;
      const box = worldBox(c);
      if (!box || box.x1 - box.x0 > BIG || box.y1 - box.y0 > BIG) continue;
      items.push({ item: c, box });
    }
    all = items.map((i) => i.item);
    grid = bucketBoxes(items, page.w, page.h);
    for (const n of all) n.style.display = 'none';
  };

  return {
    frame(view, page) {
      if (!ink || !ink.isConnected) {
        measure(page);
        tick = 0;
      } else if (++tick % EVERY !== 0) return;
      if (!grid) return;
      const next = visibleIn(grid, view);
      for (const n of shown) if (!next.has(n)) n.style.display = 'none';
      for (const n of next) if (!shown.has(n)) n.style.display = '';
      shown = next;
    },
    reset,
  };
}
