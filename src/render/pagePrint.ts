/**
 * The printed matter of the sheet (L1 R3): the page is a printout of the ticket, so under the world there is faint print —
 * the tractor-feed holes of continuous paper down both edges with the perforation beside them, a margin rule, greeked typed
 * rows (no readable words), a fields block or a small table, and the page number in the bottom outer corner. Static, drawn once
 * per page into the #page layer (no filter, no per-frame work), seeded from the page so a page always prints the same.
 * Render only: never the run's rng.
 */
import { createRng, type Rng } from '../core/rng';
import type { Page } from '../world/pages';
import { el, n2 } from './svg';

/** Opacity of the typed print and of the paper's furniture (holes, perforation, margin rule). */
const PRINT_OPACITY = 0.17;
const FURNITURE_OPACITY = 0.3;
/** Row pitch of the typed lines, in units. */
const PITCH = 14;
/** Where the print may start: below the page header (three lines, or set below a torn corner). */
const PRINT_TOP = 290;
/** Distance of the tractor-feed holes from the page's frame, and their pitch. */
const HOLE_IN = 16;
const HOLE_PITCH = 26;
/** The margin rule's distance from the frame. */
const MARGIN_IN = 44;

/** A row of typed "words": short dashes of uneven length with gaps, from x0 for about `len` units. */
function typedRow(r: Rng, x0: number, y: number, len: number): string {
  let d = '';
  let x = x0;
  const end = x0 + len;
  while (x < end - 6) {
    const w = Math.min(end - x, r.range(8, 46));
    d += `M${n2(x)} ${n2(y + r.range(-0.4, 0.4))}h${n2(w)}`;
    x += w + r.range(5, 8);
  }
  return d;
}

/** A greeked paragraph: 6-9 rows, the last one short; the first line indented. */
function paragraph(r: Rng, x0: number, y0: number, w: number): { d: string; h: number } {
  const rows = r.int(6, 9);
  let d = '';
  for (let i = 0; i < rows; i++) {
    const indent = i === 0 ? 28 : 0;
    const len = i === rows - 1 ? w * r.range(0.25, 0.6) : w * r.range(0.86, 1);
    d += typedRow(r, x0 + indent, y0 + i * PITCH, len - indent);
  }
  return { d, h: rows * PITCH };
}

/** A block of form fields: a short typed label, then a long blank to fill, five rows; a tick box at the end of some. */
function fields(r: Rng, x0: number, y0: number, w: number): { d: string; h: number } {
  const rows = r.int(4, 6);
  const step = PITCH * 1.7;
  let d = '';
  for (let i = 0; i < rows; i++) {
    const y = y0 + i * step;
    const label = r.range(50, 110);
    d += typedRow(r, x0, y, label);
    const bx = x0 + label + 12;
    const bw = w - label - 12 - (r.chance(0.5) ? 30 : 0);
    d += `M${n2(bx)} ${n2(y + 3)}h${n2(bw)}`;
    if (bx + bw < x0 + w - 10) d += `M${n2(x0 + w - 12)} ${n2(y - 7)}h10v10h-10Z`;
  }
  return { d, h: rows * step };
}

/** A small ruled table: a header row and 4-6 rows of typed cells, three or four columns. */
function table(r: Rng, x0: number, y0: number, w: number): { d: string; h: number } {
  const cols = r.int(3, 4);
  const rows = r.int(4, 6);
  const rh = PITCH * 1.5;
  const h = (rows + 1) * rh;
  const cuts: number[] = [x0];
  for (let c = 1; c < cols; c++) cuts.push(x0 + (w * c) / cols + r.range(-w * 0.06, w * 0.06));
  cuts.push(x0 + w);
  let d = `M${n2(x0)} ${n2(y0)}h${n2(w)}v${n2(h)}h${n2(-w)}Z`;
  d += `M${n2(x0)} ${n2(y0 + rh)}h${n2(w)}M${n2(x0)} ${n2(y0 + rh + 2.5)}h${n2(w)}`;
  for (let c = 1; c < cols; c++) d += `M${n2(cuts[c] ?? x0)} ${n2(y0)}v${n2(h)}`;
  for (let row = 0; row <= rows; row++) {
    for (let c = 0; c < cols; c++) {
      const cx0 = (cuts[c] ?? x0) + 6;
      const cw = (cuts[c + 1] ?? x0 + w) - (cuts[c] ?? x0) - 12;
      d += typedRow(r, cx0, y0 + row * rh + rh * 0.62, cw * (row === 0 ? r.range(0.4, 0.7) : r.range(0.3, 0.95)));
    }
  }
  return { d, h };
}

const BLOCKS = [paragraph, paragraph, fields, table] as const;

/** Small circles along a vertical line: the sprocket holes of continuous printer paper. */
function holes(x: number, y0: number, y1: number): string {
  let d = '';
  for (let y = y0; y <= y1; y += HOLE_PITCH) d += `M${n2(x - 4)} ${n2(y)}a4 4 0 1 0 8 0a4 4 0 1 0 -8 0`;
  return d;
}

/** A perforation: a dotted cut along a vertical line. */
function perforation(x: number, y0: number, y1: number): string {
  let d = '';
  for (let y = y0; y < y1; y += 7) d += `M${n2(x)} ${n2(y)}v2.5`;
  return d;
}

/** The printed matter of `page` as one group for the #page layer, under the stains and the ink. */
export function drawPrint(page: Page, opts: { /** The typed blocks (off where a location floor or the base scene prints instead). */ blocks?: boolean; /** The page number (off on the base). */ number?: boolean } = {}): SVGGElement {
  const { w, h, inset } = page;
  const r = createRng(page.obstacles.reduce((a, o) => (a ^ o.seed) >>> 0, 0x9e1d + page.index * 977)).fork('print');
  const g = el('g', { class: 'page-print' });
  g.style.pointerEvents = 'none';

  // the paper's furniture: holes and perforations down both edges, the margin rule on the left
  const top = inset + 14;
  const bottom = h - inset - 10;
  const lx = inset + HOLE_IN;
  const rx = w - inset - HOLE_IN;
  const furniture = el('path', {
    d: holes(lx, top, bottom) + holes(rx, top, bottom) + perforation(lx + 14, inset + 4, h - inset - 4) + perforation(rx - 14, inset + 4, h - inset - 4),
    'stroke-width': 0.9,
  });
  const margin = el('path', { d: `M${inset + MARGIN_IN} ${inset}V${h - inset}M${inset + MARGIN_IN + 3.5} ${inset}V${h - inset}`, 'stroke-width': 0.8 });
  const paperParts = el('g', { opacity: FURNITURE_OPACITY }, [furniture, margin]);
  g.append(paperParts);

  // the page number, typed in the bottom outer corner (odd pages right, even pages left)
  if (opts.number !== false) {
    const right = page.index % 2 === 0;
    const num = el('text', { class: 't-plate', x: right ? w - inset - 58 : inset + 72, y: h - inset - 22, 'font-size': 11 }, [`– ${page.index + 1} –`]);
    num.setAttribute('opacity', '0.45');
    g.append(num);
  }
  if (opts.blocks === false) return g;

  // two typed blocks, one in each half of the page below the header, at a seeded left edge and width
  const left0 = inset + MARGIN_IN + 26;
  const usable = w - inset - 40 - left0;
  const halves: [number, number][] = [
    [PRINT_TOP, h * 0.5 - 40],
    [h * 0.5 + 20, h - inset - 120],
  ];
  const kinds = [r.pick(BLOCKS), r.pick(BLOCKS)];
  if (kinds[0] !== paragraph && kinds[1] !== paragraph) kinds[r.int(0, 1)] = paragraph;
  halves.forEach(([y0, y1], i) => {
    const make = kinds[i] ?? paragraph;
    const bw = w * r.range(0.55, 0.7);
    const x0 = left0 + r.range(0, Math.max(0, usable - bw));
    const block = make(r, x0, 0, make === table ? bw * 0.8 : bw);
    const y = y0 + r.range(0, Math.max(0, y1 - y0 - block.h));
    // the block was laid out from y = 0
    const print = el('path', { d: block.d, 'stroke-width': 0.9, transform: `translate(0 ${n2(y)})` });
    print.setAttribute('opacity', String(PRINT_OPACITY));
    g.append(print);
  });
  return g;
}
