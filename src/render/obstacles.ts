import { createRng, type Rng } from '../core/rng';
import { type Vec } from '../core/vec';
import { CONTENT, type PageContent, type SealId, type Teczka, type Pieczec, type Zdarzenie } from '../world/contentKinds';
import { FOLD, type Obstacle, type Page, type PageExit } from '../world/pages';
import { t } from '../i18n';
import { blobPoints, dotPath, el, n2, polyline, smoothClosed, wobblyCircle } from './svg';
import { drawProp } from './locations';
import { drawFloor } from './locations/floors';
import { clearBlots, drawIn, strike } from './ink';
import { drawPrint } from './pagePrint';
import { drawChair } from './locations/biuro';
import { drawNpc } from './npc';
import { drawStopPost } from './stop';
import { tween, easeIn } from './tween';
import { gateFigureAt } from '../world/gate';
import { STAIN_HUES, washGroup } from './wash';
import { hueOf, laySheet, tint } from './palette';
import { drawWalls } from './walls';

const solid = (node: SVGElement, fill: string): void => {
  node.style.fill = fill;
  node.style.stroke = 'none';
};

/**
 * A spilled blot on the sheet (L1 R4): the silhouette of the old solid blob, but its mass broken so it never outweighs the hero —
 * a hatched spread with a 2-unit contour, a small solid core where the ink pooled and a few satellite drops.
 */
function drawBlot(o: Obstacle, r: Rng): SVGGElement {
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)})` });
  const outline = smoothClosed(blobPoints(r, 0, 0, o.size * 0.85, 11, 0.3));
  const spread = el('path', { d: outline, fill: 'url(#hatch)', 'stroke-width': 2 });
  const cx = r.range(-0.12, 0.12) * o.size;
  const cy = r.range(-0.12, 0.12) * o.size;
  let d = smoothClosed(blobPoints(r, cx, cy, o.size * 0.5, 9, 0.28));
  for (let i = 0; i < r.int(2, 4); i++) {
    const a = r.range(0, 6.28);
    d += dotPath(Math.cos(a) * o.size * r.range(1.05, 1.5), Math.sin(a) * o.size * r.range(1.05, 1.5), r.range(1.2, 3));
  }
  const core = el('path', { d });
  solid(core, 'var(--ink)');
  g.append(spread, core);
  return g;
}

function drawRing(o: Obstacle, r: Rng): SVGGElement {
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)})` });
  // DESIGN 3.4: the coffee soaked the paper inside the ring and a little past it; ochre or brick, seeded
  const wr = createRng(o.seed).fork('wash');
  g.append(washGroup(wr, wr.pick(['ochre', 'brick'] as const), o.size * 0.82, { opacity: 0.26 }));
  // the rim the cup left: the outer line broken in two places where the cup did not touch, a fine inner line, and a
  // hatched crescent on the side the coffee pooled (L1 R9)
  const s = o.size;
  const gapA = r.range(0, 6.28);
  const gapB = gapA + r.range(2.4, 3.6);
  const outer = el('path', { d: arc(r, s, gapA + 0.22, gapB - 0.18) + arc(r, s, gapB + 0.14, gapA + 6.28 - 0.2), 'stroke-width': 1.9 });
  const inner = el('path', { d: arc(r, s * 0.88, gapA + 0.9, gapA + 6.28 - 0.5), 'stroke-width': 1 });
  const pool = r.range(0, 6.28);
  const crescent = arc(r, s * 0.99, pool - 0.8, pool + 0.8) + arc(r, s * 0.9, pool + 0.7, pool - 0.7).replace(/^M/, 'L') + 'Z';
  const shade = el('path', { d: crescent, fill: 'url(#hatch)', 'stroke-width': 0.8 });
  // a drip ran off the rim and dried in a drop: a tapered tongue of ink from the rim, solid
  const da = (gapA + gapB) / 2 + r.range(-0.4, 0.4); // on the long run of the rim, never in a gap
  const at = (rad: number, a: number): string => `${n2(Math.cos(a) * rad)} ${n2(Math.sin(a) * rad)}`;
  const tail = el('path', {
    d: `M${at(s * 0.99, da - 0.03)}Q${at(s * 1.08, da - 0.004)} ${at(s * 1.17, da - 0.02)}A${n2(s * 0.05)} ${n2(s * 0.05)} 0 1 0 ${at(s * 1.17, da + 0.02)}Q${at(s * 1.08, da + 0.004)} ${at(s * 0.99, da + 0.03)}Z`,
  });
  solid(tail, 'var(--ink)');
  const dots = el('path', { d: dotPath(s * 0.7, s * 1.1, 1.8) + dotPath(-s * 0.4, s * 1.2, 1.2) });
  solid(dots, 'var(--ink)');
  g.append(shade, outer, inner, tail, dots);
  return g;
}

/** An open hand-drawn arc of radius `rad` round the origin from angle a0 to a1 (radians, either direction). */
function arc(r: Rng, rad: number, a0: number, a1: number): string {
  const steps = Math.max(3, Math.round(Math.abs(a1 - a0) / 0.22));
  const pts: Vec[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const rr = rad * (1 + r.range(-0.018, 0.018));
    pts.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr });
  }
  return polyline(pts);
}

function drawNote(o: Obstacle, r: Rng): SVGGElement {
  const w = o.size;
  const h = o.size * 0.68;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) rotate(${n2((o.rot * 180) / Math.PI)})` });
  const sheet = el('path', { d: polyline([{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }], true) });
  sheet.style.fill = 'var(--paper)';
  // hatched "thickness" along the lower and right edges instead of a shadow
  const edge = el('path', {
    d: polyline([{ x: w / 2, y: -h / 2 + 4 }, { x: w / 2 + 6, y: -h / 2 + 8 }, { x: w / 2 + 6, y: h / 2 + 5 }, { x: -w / 2 + 6, y: h / 2 + 5 }, { x: -w / 2, y: h / 2 }, { x: w / 2, y: h / 2 }], true),
    fill: 'url(#hatch)',
  });
  g.append(edge, sheet);
  for (let i = 0; i < 3; i++) {
    const y = -h / 2 + 14 + i * 11;
    const len = w * r.range(0.55, 0.8);
    g.append(el('path', { d: scribble(r, -w / 2 + 9, y, len), 'stroke-width': 0.9 }));
  }
  // staple
  g.append(el('path', { d: `M${n2(-w / 2 + 7)} ${n2(-h / 2 + 3)}l9 -1`, 'stroke-width': 2.2 }), el('path', { d: `M${n2(-w / 2 + 7)} ${n2(-h / 2 + 3)}l0 3M${n2(-w / 2 + 16)} ${n2(-h / 2 + 2)}l0 3`, 'stroke-width': 1 }));
  return g;
}

/** A line of fake handwriting. */
function scribble(r: Rng, x: number, y: number, len: number): string {
  const pts: Vec[] = [];
  for (let px = 0; px <= len; px += 4) pts.push({ x: x + px, y: y + (px % 8 === 0 ? -1.6 : 1.6) * r.range(0.5, 1.2) });
  return polyline(pts);
}

function drawTorn(o: Obstacle, r: Rng, page: Page): SVGGElement {
  const s = o.size;
  // drawn for the top-right corner, then moved onto the corner the obstacle sits in
  const fx = o.x <= 0 ? -1 : 1;
  const fy = o.y <= 0 ? 1 : -1;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) scale(${fx} ${fy}) translate(${n2(-page.w)} 0)` });
  const pts: Vec[] = [{ x: page.w - s, y: 0 }];
  const steps = 9;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    pts.push({ x: page.w - s + s * t + r.range(-5, 5), y: s * t + r.range(-5, 5) });
  }
  pts.push({ x: page.w, y: s });
  // the missing corner, then the same cut offset inward and hatched like a fibrous torn edge
  const hole = el('path', { d: polyline([...pts, { x: page.w + 4, y: -4 }, { x: page.w - s, y: -4 }], true) });
  solid(hole, 'var(--paper-edge)');
  const inner = pts.map((p) => ({ x: p.x - 9 + r.range(-2, 2), y: p.y - 9 + r.range(-2, 2) }));
  const fibre = el('path', { d: polyline([...pts, ...[...inner].reverse()], true), fill: 'url(#hatch)', stroke: 'none' });
  const cut = el('path', { d: polyline(pts) });
  g.append(hole, fibre, cut);
  return g;
}

/** A hand-drawn QR code: three finder squares and a grid of hatched cells. */
function drawQr(o: Obstacle, r: Rng): SVGGElement {
  const n = 9;
  const cell = o.size / n;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) rotate(${n2((o.rot * 180) / Math.PI)})` });
  const x0 = -o.size / 2;
  const y0 = -o.size / 2;
  const j = (): number => r.range(-0.7, 0.7);
  const box = (cx: number, cy: number, w: number, h: number): string =>
    polyline(
      [
        { x: x0 + cx * cell + j(), y: y0 + cy * cell + j() },
        { x: x0 + (cx + w) * cell + j(), y: y0 + cy * cell + j() },
        { x: x0 + (cx + w) * cell + j(), y: y0 + (cy + h) * cell + j() },
        { x: x0 + cx * cell + j(), y: y0 + (cy + h) * cell + j() },
      ],
      true,
    );
  const finder = (cx: number, cy: number): void => {
    g.append(el('path', { d: box(cx, cy, 3, 3), 'stroke-width': 2 }));
    const core = el('path', { d: box(cx + 0.9, cy + 0.9, 1.2, 1.2) });
    solid(core, 'var(--ink)');
    g.append(core);
  };
  g.append(el('path', { d: box(-0.4, -0.4, n + 0.8, n + 0.8), 'stroke-width': 1.8 }));
  // the timing rows between the finders, dotted, as a printed code has them
  let timing = '';
  for (let i = 4; i < n - 4; i += 1) if (i % 2 === 0) timing += dotPath(x0 + (i + 0.5) * cell, y0 + 3.5 * cell, cell * 0.22) + dotPath(x0 + 3.5 * cell, y0 + (i + 0.5) * cell, cell * 0.22);
  if (timing) {
    const tp = el('path', { d: timing });
    solid(tp, 'var(--ink)');
    g.append(tp);
  }
  finder(0, 0);
  finder(n - 3, 0);
  finder(0, n - 3);
  let hatched = '';
  for (let cy = 0; cy < n; cy++) {
    for (let cx = 0; cx < n; cx++) {
      const inFinder = (cx < 4 && cy < 4) || (cx > n - 5 && cy < 4) || (cx < 4 && cy > n - 5);
      if (inFinder || !r.chance(0.5)) continue;
      hatched += box(cx + 0.08, cy + 0.08, 0.84, 0.84);
    }
  }
  g.append(el('path', { d: hatched, fill: 'url(#hatch)', 'stroke-width': 1 }));
  return g;
}

/** A sticky note: curled corner, a gummed strip, two lines and an exclamation mark. */
function drawSticky(o: Obstacle, r: Rng): SVGGElement {
  const w = o.size;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) rotate(${n2((o.rot * 180) / Math.PI)})` });
  const c = w * 0.22;
  const sheet = el('path', {
    d: polyline([{ x: -w / 2, y: -w / 2 }, { x: w / 2, y: -w / 2 }, { x: w / 2, y: w / 2 - c }, { x: w / 2 - c, y: w / 2 }, { x: -w / 2, y: w / 2 }], true),
  });
  sheet.style.fill = 'var(--paper)';
  // the folded corner: the back of the note shows, hatched, with the crease line and the paper's curl under it
  const curl = el('path', { d: polyline([{ x: w / 2, y: w / 2 - c }, { x: w / 2 - c * 0.95, y: w / 2 - c * 0.95 }, { x: w / 2 - c, y: w / 2 }], true), fill: 'url(#hatch)', 'stroke-width': 1.5 });
  const lift = el('path', { d: `M${n2(w / 2 - c * 0.95)} ${n2(w / 2 - c * 0.95)}Q${n2(w / 2 - c * 0.3)} ${n2(w / 2 - c * 0.3)} ${n2(w / 2 + 2)} ${n2(w / 2 - c - 3)}`, 'stroke-width': 0.9 });
  const strip = el('path', { d: polyline([{ x: -w / 2, y: -w / 2 }, { x: w / 2, y: -w / 2 }, { x: w / 2, y: -w / 2 + 9 }, { x: -w / 2, y: -w / 2 + 9 }], true), fill: 'url(#hatch-wide)', 'stroke-width': 1 });
  // a strip of tape over the top-left corner, ends torn, overhanging the note
  const tw = w * 0.42;
  const tape = el('g', { transform: `translate(${n2(-w / 2 + 4)} ${n2(-w / 2 + 2)}) rotate(-38)` });
  const tapeEdge = (sgn: number): Vec[] => Array.from({ length: 4 }, (_, i) => ({ x: sgn * (tw / 2) + r.range(-1.6, 1.6), y: -7 + (i * 14) / 3 }));
  const tapeShape = el('path', { d: polyline([...tapeEdge(-1), ...tapeEdge(1).reverse()], true), 'stroke-width': 1.2 });
  tapeShape.style.fill = 'var(--paper)';
  tape.append(tapeShape, el('path', { d: `M${n2(-tw / 2 + 5)} -3H${n2(tw / 2 - 6)}M${n2(-tw / 2 + 8)} 2H${n2(tw / 2 - 10)}`, 'stroke-width': 0.7 }));
  g.append(sheet, strip, curl, lift, tape);
  for (let i = 0; i < 3; i++) g.append(el('path', { d: scribble(r, -w / 2 + 8, -w / 2 + 24 + i * 12, w * r.range(0.4, 0.72)), 'stroke-width': 0.9 }));
  g.append(el('path', { d: `M${n2(w / 2 - 14)} ${n2(-w / 2 + 18)}l-1 12`, 'stroke-width': 2.2 }), el('path', { d: dotPath(w / 2 - 15, -w / 2 + 38, 1.6), 'stroke-width': 1 }));
  return g;
}

/**
 * A paperclip lying on the sheet (L1 R9): the wire in three runs and three bends, the inner loop drawn, a second fine line
 * along the wire for its roundness, and a short row of cast hatching along the side away from the light.
 */
function drawClip(o: Obstacle): SVGGElement {
  const hl = o.size / 2;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) rotate(${n2((o.rot * 180) / Math.PI)})` });
  // outer bend r 9 on the left, the right bend r 6.5, the inner bend r 4 on the left again
  const wire = `M${n2(hl - 20)} 9H${n2(-hl + 9)}a9 9 0 0 1 0 -18H${n2(hl - 7)}a6.5 6.5 0 0 1 0 13H${n2(-hl + 15)}a4 4 0 0 1 0 -8H${n2(hl - 24)}`;
  const shine = `M${n2(-hl + 12)} -7.2H${n2(hl - 12)}M${n2(-hl + 18)} 5.6H${n2(hl - 14)}`;
  let cast = '';
  for (let x = -hl + 8; x < hl - 18; x += 4) cast += `M${n2(x)} 12.5l3 -2.2`;
  for (let a = 0.3; a < 1.4; a += 0.32) cast += `M${n2(hl - 7 + Math.cos(-a + 1.57) * 9.6)} ${n2(-2.5 + Math.sin(-a + 1.57) * 9.6)}l2 -2.2`;
  g.append(el('path', { d: cast, 'stroke-width': 0.8 }), el('path', { d: wire, 'stroke-width': 1.8 }), el('path', { d: shine, 'stroke-width': 0.6 }));
  return g;
}

/** The paczkomat: a column of lockers on stilts, a hatched screen, an antenna, a label. */
function drawKiosk(o: Obstacle, r: Rng): SVGGElement {
  const w = o.size * 0.62;
  const h = o.size * 1.05;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y - 4)})` });
  const body = el('path', { d: polyline([{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }], true), 'stroke-width': 2 });
  body.style.fill = 'var(--paper)';
  g.append(body);
  g.append(el('path', { d: `M${n2(w / 2 - 9)} ${n2(-h / 2)}L${n2(w / 2 - 9)} ${n2(-h / 2 - 22)}M${n2(w / 2 - 9)} ${n2(-h / 2 - 22)}l-5 -4M${n2(w / 2 - 9)} ${n2(-h / 2 - 22)}l5 -4`, 'stroke-width': 1.3 }));
  const screen = el('path', { d: polyline([{ x: -w / 2 + 7, y: -h / 2 + 18 }, { x: w / 2 - 7, y: -h / 2 + 18 }, { x: w / 2 - 7, y: -h / 2 + 36 }, { x: -w / 2 + 7, y: -h / 2 + 36 }], true), fill: 'url(#hatch)', 'stroke-width': 1.2 });
  g.append(screen);
  const label = el('text', { class: 't-plate', x: 0, y: n2(-h / 2 + 12), 'font-size': 8 }, [t('laws.kiosk.label')]);
  g.append(label);
  const cols = 3;
  const rows = 4;
  const cw = (w - 14) / cols;
  const ch = (h - 58) / rows;
  for (let ry = 0; ry < rows; ry++) {
    for (let cx = 0; cx < cols; cx++) {
      const x = -w / 2 + 7 + cx * cw;
      const y = -h / 2 + 44 + ry * ch;
      const door = el('path', { d: polyline([{ x, y }, { x: x + cw - 2, y }, { x: x + cw - 2, y: y + ch - 2 }, { x, y: y + ch - 2 }], true), 'stroke-width': 1 });
      if (r.chance(0.35)) door.setAttribute('fill', 'url(#hatch)');
      g.append(door);
    }
  }
  for (const side of [-1, 1]) {
    const lx = side * (w / 2 - 9);
    g.append(el('path', { d: `M${n2(lx)} ${n2(h / 2)}L${n2(lx + side * 3)} ${n2(h / 2 + 15)}M${n2(lx + side * 3)} ${n2(h / 2 + 15)}h${n2(side * 8)}`, 'stroke-width': 1.7 }));
  }
  return g;
}

/**
 * The exit: the page's corner folded over (a dog-ear). The cut-off corner shows the table; the flap is
 * the back of the sheet, hatched, with an arrow into the corner. Drawn for the top-left corner, mirrored for the rest.
 */
function drawExit(page: Page, exit: PageExit, seed: number): SVGGElement {
  const r = createRng(seed);
  const fx = exit.corner[1] === 'l' ? 1 : -1;
  const fy = exit.corner[0] === 't' ? 1 : -1;
  const a = FOLD;
  const pad = page.inset + 5;
  const g = el('g', { transform: `translate(${n2(exit.x)} ${n2(exit.y)}) scale(${fx} ${fy})` });
  const j = (): number => r.range(-1.6, 1.6);
  // the missing corner, with the table showing through
  const hole = el('path', { d: polyline([{ x: -pad, y: -pad }, { x: a + pad, y: -pad }, { x: -pad, y: a + pad }], true) });
  solid(hole, 'var(--paper-edge)');
  // the flap: reflection of the cut-off corner across the fold line
  const flapPts: Vec[] = [{ x: a + pad, y: -pad }, { x: a * 0.5 + j(), y: a * 0.5 + j() }, { x: -pad, y: a + pad }, { x: a + pad + j(), y: a + pad + j() }];
  const flap = el('path', { d: polyline([flapPts[0] as Vec, flapPts[2] as Vec, flapPts[3] as Vec], true), 'stroke-width': 1.9 });
  flap.style.fill = 'var(--paper)';
  const back = el('path', { d: polyline([flapPts[0] as Vec, flapPts[2] as Vec, flapPts[3] as Vec], true), fill: 'url(#hatch-wide)', stroke: 'none' });
  const crease = el('path', { d: `M${n2(a + pad - 6)} ${n2(-pad + 2)}Q${n2(a * 0.5)} ${n2(a * 0.5 - 6)} ${n2(-pad + 2)} ${n2(a + pad - 6)}`, 'stroke-width': 0.9 });
  g.append(hole, flap, back, crease);
  // a pen arrow on the flap pointing at the corner
  const arrow = el('g', { transform: `translate(${n2(a * 0.62)} ${n2(a * 0.62)}) rotate(-135)` });
  arrow.append(el('path', { d: 'M-16 0H16M6-7L17 0L6 7', 'stroke-width': 2.2 }));
  g.append(arrow);
  const cx = exit.x + fx * (a + pad - 14);
  const cy = exit.y + fy * (a + pad + 22);
  const word = el('text', { class: 't-note', x: n2(cx), y: n2(cy), 'text-anchor': 'middle', 'font-size': 13 }, [t('ui.exit.next')]);
  // Not on the paper until the player is close (or is the Kartograf): render/exitReveal.ts draws it in.
  const wrap = el('g', { 'data-exit': '1' }, [g, word]);
  wrap.style.opacity = '0';
  return wrap;
}

export interface PageHeader {
  /** The form line: ticket number, page "n z m". */
  top: string;
  /** The regulamin clause as printed. */
  clause: string;
  /**
   * The span of the page the camera shows when the header is printed, in portrait only (`portraitSpan` in render/camera.ts):
   * the header is then set inside it, at most two lines, so a 390-unit view never cuts it off. Absent: the whole page width.
   */
  view?: { x0: number; x1: number };
  /**
   * The margin-note row over the top of the page in page units (`headerKeepOut` in render/camera.ts): the header is narrowed
   * to the side of it when that leaves a readable width, otherwise set below it. Absent: nothing to avoid.
   */
  avoid?: HeaderAvoid | readonly HeaderAvoid[];
}

/** Break a text into lines of at most `max` characters. */
export function wrapText(text: string, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    if (cur && cur.length + 1 + word.length > max) {
      lines.push(cur);
      cur = word;
    } else cur = cur ? `${cur} ${word}` : word;
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Wrap to `max` characters and keep at most `maxLines` lines. A text that does not fit is cut after its last whole sentence
 * that does (a clause reads as printed, only shorter); when not even the first sentence fits, the last line ends with an ellipsis.
 */
export function wrapLines(text: string, max: number, maxLines: number): string[] {
  const all = wrapText(text, max);
  if (all.length <= maxLines) return all;
  const sentences = text.match(/[^.!?]+[.!?]+(\s+|$)/g) ?? [];
  for (let n = sentences.length - 1; n > 0; n--) {
    const lines = wrapText(sentences.slice(0, n).join('').trim(), max);
    if (lines.length <= maxLines) return lines;
  }
  const kept = all.slice(0, maxLines);
  const words = (kept[maxLines - 1] ?? '').split(' ');
  while (words.length > 1 && words.join(' ').length + 1 > max) words.pop();
  kept[maxLines - 1] = `${words.join(' ').replace(/[,.;:\u2013-]+$/, '')}\u2026`;
  return kept;
}

/** Where the header is set and how: left and right edge, the first baseline, the clause's size and wrap. */
export interface HeaderBox {
  x0: number;
  x1: number;
  /** Baseline of the form line; the clause follows 22 units lower. */
  y: number;
  /** Font size of the clause in units. */
  size: number;
  maxChars: number;
  maxLines: number;
}

/** A rectangle over the top of the page, in page units, that the header keeps clear of. */
export type HeaderAvoid = { x0: number; y0: number; x1: number; y1: number };

/** Average advance of an EB Garamond italic letter, as a share of the font size. */
const SERIF_ADVANCE = 0.435;
const HEADER_SIZE = 17;
const HEADER_SIZE_NARROW = 14;
const HEADER_Y = 52;
/** How far a header that cannot avoid a torn top corner is set below it. */
const BELOW_CORNER = 72;

/** Width of the mono form line (11 px, tracked 0.12 em) per character, in units. */
const TOP_ADVANCE = 11 * 0.72;
/** The narrowest clause column that still reads as a header. */
const MIN_HEADER_W = 240;
/** Gap kept between the header and the note row. */
const ROW_GAP = 10;

/**
 * The header's box on `page`. On the whole page width it keeps clear of a torn (or, `avoidExit`, folded) top corner and
 * takes up to three lines. In a portrait view (`view` given) it is set inside the visible span with a 24-unit margin,
 * a smaller italic and two lines at most; when a top corner leaves too little room there, it goes below the corner.
 * `avoid` (the margin-note row): the header is narrowed to the side of it when the form line (`topChars` long) and a
 * 240-unit clause still fit, otherwise it is set below the row.
 */
export function headerBox(
  page: Pick<Page, 'w' | 'torn' | 'exit'>,
  view?: { x0: number; x1: number },
  avoidExit = true,
  avoid?: HeaderAvoid | readonly HeaderAvoid[],
  topChars = 0,
): HeaderBox {
  const topLeft = page.torn === 'tl' || (avoidExit && page.exit?.corner === 'tl');
  const topRight = page.torn === 'tr' || (avoidExit && page.exit?.corner === 'tr');
  let x0 = topLeft ? 180 : 52;
  let x1 = topRight ? page.w - 180 : page.w - 52;
  let y = HEADER_Y;
  let size = HEADER_SIZE;
  let maxLines = 3;
  if (view) {
    size = HEADER_SIZE_NARROW;
    maxLines = 2;
    const v0 = Math.max(52, view.x0 + 24);
    const v1 = Math.min(page.w - 52, view.x1 - 24);
    x0 = Math.max(x0, v0);
    x1 = Math.min(x1, v1);
    if (x1 - x0 < MIN_HEADER_W) {
      x0 = v0;
      x1 = v1;
      y = HEADER_Y + BELOW_CORNER;
    }
  }
  // the screen furniture over the top of the page (landscape: the HUD corner box, then the margin-note row), one after the other
  const boxes: readonly HeaderAvoid[] = avoid === undefined ? [] : 'x0' in avoid ? [avoid] : avoid;
  for (const a of [...boxes].sort((p, q) => p.x0 - q.x0)) {
    const bottom = y + 22 + maxLines * Math.round(size * 1.18);
    if (!(a.x0 < x1 && a.x1 > x0 && a.y1 > y - 12 && a.y0 < bottom)) continue;
    // it stands over the header's line: narrow the header to the wider side of it, or set it below
    const left = { x0, x1: Math.min(x1, a.x0 - ROW_GAP) };
    const right = { x0: Math.max(x0, a.x1 + ROW_GAP), x1 };
    const side = left.x1 - left.x0 >= right.x1 - right.x0 ? left : right;
    const need = Math.max(MIN_HEADER_W, topChars * TOP_ADVANCE + 8);
    if (side.x1 - side.x0 >= need) {
      x0 = side.x0;
      x1 = side.x1;
    } else y = Math.max(y, Math.ceil(a.y1 + ROW_GAP + 11));
  }
  return { x0, x1, y, size, maxChars: Math.max(12, Math.floor((x1 - x0) / (size * SERIF_ADVANCE))), maxLines };
}

/** The page header: one printed form with the HUD above it. Mono form line, then the clause in italic. */
export function drawHeader(page: Page, header: PageHeader, opts: { cls?: string; avoidExit?: boolean } = {}): SVGGElement {
  const g = el('g', { class: opts.cls ? `page-header ${opts.cls}` : 'page-header' });
  const box = headerBox(page, header.view, opts.avoidExit ?? true, header.avoid, header.top.length);
  g.append(el('text', { class: 't-head-top', x: box.x0, y: box.y }, [header.top]));
  const lines = wrapLines(header.clause, box.maxChars, box.maxLines);
  const step = Math.round(box.size * 1.18);
  lines.forEach((line, i) => {
    const text = el('text', { class: 't-head', x: box.x0, y: box.y + 22 + i * step }, [line]);
    if (box.size !== HEADER_SIZE) text.style.fontSize = `${box.size}px`;
    g.append(text);
  });
  const ruleY = box.y + 22 + lines.length * step - 6;
  g.append(el('path', { d: `M${box.x0} ${ruleY}H${n2(Math.min(box.x1, box.x0 + 300))}`, 'stroke-width': 0.9 }));
  // the header's printed extent, read by render/headerYield.ts (the clause is as wide as its longest line)
  const textW = Math.min(box.x1 - box.x0, Math.max(...lines.map((l) => l.length), header.top.length) * Math.max(box.size * 0.55, 8));
  g.dataset['x0'] = String(Math.round(box.x0));
  g.dataset['x1'] = String(Math.round(box.x0 + textW));
  g.dataset['y0'] = String(Math.round(box.y - 12));
  g.dataset['y1'] = String(Math.round(ruleY + 4));
  return g;
}

/**
 * Two or three loose stains per page (DESIGN 3.4): someone put a wet brush down. Pale, away from the edges, the header
 * and the entry and exit, beside the obstacles rather than on them. Seeded from the page, so a page always has them.
 */
function drawStains(page: Page): SVGGElement {
  const g = el('g', { class: 'stains' });
  const rng = createRng(page.obstacles.reduce((a, o) => (a ^ o.seed) >>> 0, 0x57a1 + page.index * 131)).fork('stains');
  const n = rng.int(2, 3);
  const keep = Math.max(page.inset + 150, 190);
  const placed: { x: number; y: number; r: number }[] = [];
  for (let i = 0; i < n; i++) {
    const r = rng.range(20, 46);
    for (let tries = 0; tries < 40; tries++) {
      const x = rng.range(keep, page.w - keep);
      const y = rng.range(Math.max(keep, 200), page.h - keep);
      const clear = (c: { x: number; y: number; r: number }, gap: number): boolean => Math.hypot(c.x - x, c.y - y) > c.r + r * 0.6 + gap;
      const free =
        page.obstacles.every((o) => o.colliders.every((c) => clear(c, 6))) &&
        placed.every((p) => clear(p, 40)) &&
        clear({ ...page.entry, r: 220 }, 0) &&
        (!page.exit || clear({ x: page.exit.x, y: page.exit.y, r: 160 }, 0));
      if (!free && tries < 39) continue;
      if (!free) break;
      placed.push({ x, y, r });
      const hue = rng.pick(STAIN_HUES);
      const wash = washGroup(rng.fork(`s${i}`), hue, r, { opacity: rng.range(0.18, 0.22) });
      wash.setAttribute('transform', `translate(${n2(x)} ${n2(y)})`);
      g.append(wash);
      break;
    }
  }
  return g;
}

/** Mark an obstacle drawing so tools (shots, the smoke) can find it in the #page layer. */
/**
 * A page gate (world/gate.ts): a band of hatched ink across the exit corner, from wall to wall, with stapled cross-strokes
 * like a strip of sealing tape. Drawn in the frame of the top-left corner, mirrored for the others.
 */
function drawGate(o: Obstacle, r: Rng): SVGGElement {
  const fx = o.x < 600 ? 1 : -1;
  const fy = o.y < 800 ? 1 : -1;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) scale(${fx} ${fy})` });
  const ro = o.size + 22;
  const ri = o.size - 22;
  const steps = 14;
  const arc = (rad: number, from: number): Vec[] =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const a = ((from === 0 ? i : steps - i) / steps) * (Math.PI / 2);
      return { x: Math.cos(a) * rad + r.range(-1.4, 1.4), y: Math.sin(a) * rad + r.range(-1.4, 1.4) };
    });
  const outline = [...arc(ro, 0), ...arc(ri, 1)];
  g.append(el('path', { d: polyline(outline, true), fill: 'url(#hatch)', 'stroke-width': 1.9 }));
  const ticks: string[] = [];
  for (let i = 1; i < 8; i++) {
    const a = (i / 8) * (Math.PI / 2) + r.range(-0.03, 0.03);
    ticks.push(`M${n2(Math.cos(a) * (ri - 4))} ${n2(Math.sin(a) * (ri - 4))}L${n2(Math.cos(a + 0.05) * (ro + 4))} ${n2(Math.sin(a + 0.05) * (ro + 4))}`);
  }
  g.append(el('path', { d: ticks.join(''), 'stroke-width': 1.3 }));
  return g;
}

/**
 * A wall of parcels (planet 2's gate): hatched and plain boxes two deep along the barrier arc, laid like bricks, tape across each,
 * with a gap on the diagonal where the figure stands. Drawn in the frame of the top-left corner, mirrored for the others.
 */
function drawParcelWall(o: Obstacle, r: Rng): SVGGElement {
  const fx = o.x < 600 ? 1 : -1;
  const fy = o.y < 800 ? 1 : -1;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) scale(${fx} ${fy})` });
  const box = (rad: number, a: number, w: number, h: number, hatch: boolean): void => {
    const cx = Math.cos(a) * rad;
    const cy = Math.sin(a) * rad;
    const tx = -Math.sin(a);
    const ty = Math.cos(a);
    const nx = Math.cos(a);
    const ny = Math.sin(a);
    const at = (u: number, v: number): Vec => ({ x: cx + tx * u * w + nx * v * h + r.range(-1, 1), y: cy + ty * u * w + ny * v * h + r.range(-1, 1) });
    const pts = [at(-0.5, -0.5), at(0.5, -0.5), at(0.5, 0.5), at(-0.5, 0.5)];
    const p = el('path', { d: polyline(pts, true), 'stroke-width': 1.6 });
    if (hatch) p.setAttribute('fill', 'url(#hatch)');
    else p.style.fill = 'var(--paper)';
    const a1 = at(0, -0.5);
    const a2 = at(0, 0.5);
    const b1 = at(-0.5, -0.1);
    const b2 = at(0.5, -0.1);
    g.append(p, el('path', { d: `M${n2(a1.x)} ${n2(a1.y)}L${n2(a2.x)} ${n2(a2.y)}M${n2(b1.x)} ${n2(b1.y)}L${n2(b2.x)} ${n2(b2.y)}`, 'stroke-width': 0.9 }));
  };
  const inner = o.size - 17;
  const outer = o.size + 17;
  for (let i = 0; i < 7; i++) if (i !== 3) box(inner, ((i + 0.5) / 7) * (Math.PI / 2), 36 + r.range(-3, 4), 30 + r.range(-2, 3), r.chance(0.35));
  for (let i = 0; i < 7; i++) if (i !== 3) box(outer, ((i + 1) / 8) * (Math.PI / 2), 40 + r.range(-3, 4), 30 + r.range(-2, 3), r.chance(0.35));
  return g;
}

/**
 * A turnstile across the exit corner (planet 3's gate): hatched posts along the barrier arc joined by two rails, and at the
 * diagonal a tripod turnstile (a hatched column with three bars, `data-turnstile-arm`) beside the gap where the Portier stands.
 * Drawn in the frame of the top-left corner, mirrored for the others.
 */
function drawTurnstileWall(o: Obstacle, r: Rng): SVGGElement {
  const fx = o.x < 600 ? 1 : -1;
  const fy = o.y < 800 ? 1 : -1;
  const g = el('g', { transform: `translate(${n2(o.x)} ${n2(o.y)}) scale(${fx} ${fy})` });
  const at = (a: number): Vec => ({ x: Math.cos(a) * o.size, y: Math.sin(a) * o.size });
  const post = (a: number, h: number): void => {
    const p = at(a);
    const pts = [{ x: p.x - 6, y: p.y }, { x: p.x + 6, y: p.y }, { x: p.x + 6, y: p.y - h }, { x: p.x - 6, y: p.y - h }].map((q) => ({ x: q.x + r.range(-0.8, 0.8), y: q.y + r.range(-0.8, 0.8) }));
    g.append(el('path', { d: polyline(pts, true), fill: 'url(#hatch)', 'stroke-width': 1.7 }));
  };
  const rail = (a0: number, a1: number, h: number): void => {
    const steps = Math.max(2, Math.round((a1 - a0) / 0.06));
    const pts = Array.from({ length: steps + 1 }, (_, i) => {
      const p = at(a0 + ((a1 - a0) * i) / steps);
      return { x: p.x + r.range(-0.6, 0.6), y: p.y - h + r.range(-0.6, 0.6) };
    });
    g.append(el('path', { d: polyline(pts, false), 'stroke-width': 1.4 }));
  };
  const left = [0.1, 0.3, 0.5];
  const right = [1.36, 1.54];
  for (const a of [...left, ...right]) post(a, 40);
  rail(0.1, 0.5, 30);
  rail(0.1, 0.5, 16);
  rail(1.36, 1.54, 30);
  rail(1.36, 1.54, 16);
  // the turnstile: two end posts, the hatched column between them and the arm with its three bars
  const a0 = 1.05;
  const c = at(a0);
  post(a0 - 0.2, 46);
  post(a0 + 0.2, 46);
  rail(a0 + 0.2, 1.36, 30);
  rail(0.5, 0.64, 30);
  const arm = el('g', { 'data-turnstile-arm': '1' });
  const col = [{ x: c.x - 8, y: c.y + 4 }, { x: c.x + 8, y: c.y + 4 }, { x: c.x + 8, y: c.y - 52 }, { x: c.x - 8, y: c.y - 52 }];
  arm.append(el('path', { d: polyline(col, true), fill: 'url(#hatch)', 'stroke-width': 1.8 }));
  const top = { x: c.x, y: c.y - 44 };
  const bar = (dx: number, dy: number): void => {
    arm.append(el('path', { d: polyline([top, { x: top.x + dx, y: top.y + dy }], false), 'stroke-width': 2.2 }), el('circle', { cx: n2(top.x + dx), cy: n2(top.y + dy), r: 2.4, 'stroke-width': 1.4 }));
  };
  bar(-30, -3);
  bar(30, -3);
  bar(0, 24);
  g.append(arm);
  return g;
}

/** The figure at the gap of a gated page: the standing clerk of render/npc.ts, a little smaller. */
function drawGateFigure(look: number, at: { x: number; y: number }, seat?: { x: number; y: number }): SVGGElement {
  const def = { id: 'gate-figure', nameKey: '', roleKey: '', lineKeys: [], look };
  const g = el('g', { transform: `translate(${n2(at.x)} ${n2(at.y)}) scale(0.85)`, 'data-gate-figure': '1', 'data-x': n2(at.x), 'data-y': n2(at.y) });
  if (seat) {
    g.setAttribute('data-seat-x', n2(seat.x));
    g.setAttribute('data-seat-y', n2(seat.y));
  }
  g.append(drawNpc(def));
  return g;
}

/** Where the Portier sits when the turnstile is struck: on a waiting chair on the page side of the barrier, along the top or bottom wall. */
function portierSeat(page: Page): { x: number; y: number } | undefined {
  const e = page.exit;
  if (!e) return undefined;
  const fx = e.x < 600 ? 1 : -1;
  const fy = e.y < 800 ? 1 : -1;
  return { x: e.x + fx * Math.cos(0.32) * 225, y: e.y + fy * Math.sin(0.32) * 225 };
}

/** The drawings of the gate of a page: the barrier (tape band or parcel wall) and, when the gate has one, its figure. */
function gateDrawings(o: Obstacle, page: Page): SVGElement[] {
  const r = createRng(o.seed);
  const parcels = o.variant === 'parcels';
  const turnstile = o.variant === 'turnstile';
  const wall = tagObstacle(parcels ? drawParcelWall(o, r) : turnstile ? drawTurnstileWall(o, r) : drawGate(o, r), o.kind);
  if (parcels || turnstile) wall.setAttribute('data-gate-look', o.variant ?? '');
  const out: SVGElement[] = [wall];
  const at = gateFigureAt(page);
  if (at && page.gate?.figure) out.push(drawGateFigure(page.gate.figure.look, at, turnstile ? portierSeat(page) : undefined));
  return out;
}

/** The gate has lifted: a parcel wall is struck through and drawn away, its figure walks toward the corner and off the page, the tape band just goes. */
function liftedGate(n: Element, page: Page): void {
  if (n.getAttribute('data-gate-look') === 'turnstile' && n instanceof SVGGElement) {
    // the arm of the turnstile is struck through (the red strike), the posts are rubbed out behind it
    const arm = n.querySelector('[data-turnstile-arm]');
    if (arm instanceof SVGGElement) {
      // `strike` reads the box of the group through its own transform only: the arm moves into a wrapper that carries the wall's
      const wrap = el('g', { transform: n.getAttribute('transform') ?? '' });
      wrap.append(arm);
      n.after(wrap);
      try {
        strike(wrap);
      } catch {
        wrap.remove(); // the ink layer is not up (a hook before the first frame)
      }
    }
    tween(700, (p) => n.setAttribute('opacity', String(1 - p)), { delay: 1100, done: () => n.remove() });
    return;
  }
  if (n instanceof SVGGElement && n.hasAttribute('data-gate-figure') && n.hasAttribute('data-seat-x')) {
    // the Portier does not walk off: he crosses to the waiting chairs and sits down
    const x = Number(n.getAttribute('data-x'));
    const y = Number(n.getAttribute('data-y'));
    const sx = Number(n.getAttribute('data-seat-x'));
    const sy = Number(n.getAttribute('data-seat-y'));
    const chair = drawChair(sx, sy + 6, page.index * 7 + 11);
    chair.setAttribute('data-gate-chair', '1');
    n.parentElement?.insertBefore(chair, n);
    try {
      drawIn(chair, 500);
    } catch {
      /* no ink layer yet */
    }
    n.removeAttribute('data-gate-figure');
    n.setAttribute('data-gate-seated', '1');
    tween(
      1500,
      (p) => {
        const sit = Math.max(0, p - 0.7) / 0.3;
        n.setAttribute('transform', `translate(${n2(x + (sx - x) * p)} ${n2(y + (sy - y) * p + sit * 8)}) scale(0.85 ${n2(0.85 - sit * 0.1)})`);
      },
      { ease: easeIn, delay: 500 },
    );
    return;
  }
  if (n.getAttribute('data-gate-look') === 'parcels' && n instanceof SVGGElement) {
    try {
      strike(n);
    } catch {
      n.remove(); // the ink layer is not up (a hook before the first frame)
    }
    return;
  }
  if (n instanceof SVGGElement && n.hasAttribute('data-gate-figure')) {
    const x = Number(n.getAttribute('data-x'));
    const y = Number(n.getAttribute('data-y'));
    const e = page.exit;
    const dx = e ? (e.x - x) * 0.9 : 0;
    const dy = e ? (e.y - y) * 0.9 : 0;
    tween(
      1500,
      (p) => {
        n.setAttribute('transform', `translate(${n2(x + dx * p)} ${n2(y + dy * p)}) scale(0.85)`);
        n.setAttribute('opacity', String(Math.max(0, 1 - Math.max(0, p - 0.45) / 0.55)));
      },
      { ease: easeIn, delay: 500, done: () => n.remove() },
    );
    return;
  }
  n.remove();
}

/** Draw the gate of the current page again (a hook put one there), or take it off the paper when the page has none (the lift). */
export function redrawGate(page: Page): void {
  if (typeof document === 'undefined') return;
  const old = [...document.querySelectorAll('#page [data-obstacle="gate"], #page [data-gate-figure]')];
  const o = page.obstacles.find((p) => p.kind === 'gate');
  if (!o) {
    for (const n of old) liftedGate(n, page);
    return;
  }
  for (const n of old) n.remove();
  document.querySelector('#page [data-page-ink]')?.append(...gateDrawings(o, page));
}

function tagObstacle(g: SVGElement, kind: string): SVGElement {
  g.setAttribute('data-obstacle', kind);
  return g;
}

/** A solid prop's footprint (its blocking circles, grown by a third of its width for the drawing) on its group, for render/propYield.ts. */
function footprinted(g: SVGElement, o: Obstacle): SVGElement {
  if (o.colliders.length === 0) return g;
  const grow = o.size * 0.3;
  g.dataset['fx0'] = String(Math.round(Math.min(...o.colliders.map((c) => c.x - c.r)) - grow));
  g.dataset['fy0'] = String(Math.round(Math.min(...o.colliders.map((c) => c.y - c.r)) - grow));
  g.dataset['fx1'] = String(Math.round(Math.max(...o.colliders.map((c) => c.x + c.r)) + grow));
  g.dataset['fy1'] = String(Math.round(Math.max(...o.colliders.map((c) => c.y + c.r)) + grow));
  return g;
}

/** Fill the #page layer: the margin, the frame, the hatched edge and every obstacle. */
export function drawPage(layer: SVGGElement, page: Page, header?: PageHeader): SVGGElement {
  layer.replaceChildren();
  layer.parentNode?.querySelectorAll(':scope > .base-labels').forEach((n) => n.remove()); // the base's labels live beside the world layer
  const { w, h, inset } = page;
  const pad = 600;

  // beyond the paper: a darker surface, with the page cut out of it
  const beyond = el('path', {
    d: `M${-pad} ${-pad}H${w + pad}V${h + pad}H${-pad}ZM0 0V${h}H${w}V0Z`,
    'fill-rule': 'evenodd',
  });
  solid(beyond, 'var(--paper-edge)');
  // paper grain, in world space so it moves with the page
  const sheet = laySheet(layer, page.location);
  const ground = el('rect', { x: 0, y: 0, width: w, height: h, stroke: 'none', style: 'fill: var(--ground)' });
  const grain = el('rect', { x: 0, y: 0, width: w, height: h, fill: 'url(#paper)', stroke: 'none' });
  // hatched edge strip between the paper's edge and the inner frame
  const strip = el('path', {
    d: `M0 0H${w}V${h}H0ZM${inset - 5} ${inset - 5}V${h - inset + 5}H${w - inset + 5}V${inset - 5}Z`,
    'fill-rule': 'evenodd',
    fill: 'url(#hatch-wide)',
    stroke: 'none',
  });
  const frame = el('path', {
    d: `M${inset} ${inset}H${w - inset}V${h - inset}H${inset}Z`,
    'stroke-width': 1.3,
  });
  const frame2 = el('path', {
    d: `M${inset - 5} ${inset - 5}H${w - inset + 5}V${h - inset + 5}H${inset - 5}Z`,
    'stroke-width': 0.8,
  });
  const ink = el('g', {});
  const floor = drawFloor(page);
  // the printed matter of the ticket under the stains (L1 R3); a location floor prints its own marks, the base has its scene
  const print = drawPrint(page, { blocks: !floor && !page.base, number: !page.base });
  // a hit's blot dries into the paper: under the figures and pickups, above the obstacles; a new page starts clean (L1 B7, R15)
  const dried = el('g', { class: 'dried-blots' });
  clearBlots(dried);
  layer.append(beyond, ground, grain, print, drawStains(page), ink, dried);
  ink.append(strip, frame2, frame);
  if (floor) ink.append(floor);

  // the zone borders: continuous runs (render/walls.ts) in place of their beads
  const runs = page.walls ?? [];
  for (const w of drawWalls(runs)) {
    tint(w, sheet.hues[0]);
    ink.append(tagObstacle(w, 'wall'));
  }
  for (const o of page.obstacles) {
    if (o.wall && runs.length > 0) continue;
    const r = createRng(o.seed);
    const cut = <T extends SVGElement>(g: T): T => {
      tint(g, hueOf(sheet, o.seed));
      return g;
    };
    switch (o.kind) {
      case 'blot':
        ink.append(tagObstacle(drawBlot(o, r), o.kind));
        break;
      case 'ring':
        ink.append(tagObstacle(drawRing(o, r), o.kind));
        break;
      case 'note':
        ink.append(tagObstacle(drawNote(o, r), o.kind));
        break;
      case 'torn':
        ink.append(tagObstacle(drawTorn(o, r, page), o.kind));
        break;
      case 'qr':
        ink.append(tagObstacle(drawQr(o, r), o.kind));
        break;
      case 'sticky':
        ink.append(tagObstacle(drawSticky(o, r), o.kind));
        break;
      case 'clip':
        ink.append(tagObstacle(drawClip(o), o.kind));
        break;
      case 'kiosk':
        ink.append(tagObstacle(cut(drawKiosk(o, r)), o.kind));
        break;
      case 'gate':
        ink.append(...gateDrawings(o, page));
        break;
      case 'prop':
        ink.append(footprinted(tagObstacle(cut(drawProp(o, r)), o.kind), o));
        break;
    }
  }
  for (const c of page.content ?? []) ink.append(drawContentItem(c));
  if (page.stop) ink.append(drawStopPost(page.stop)); // the przystanek (world/stops.ts), under the exit and the header
  if (page.exit) ink.append(drawExit(page, page.exit, page.index * 977 + 13));
  if (header) ink.append(drawHeader(page, header));
  ink.setAttribute('data-page-ink', '1');
  return ink;
}

// ---------- page content (world/contentKinds.ts): teczki, seals, events ----------

/** A ring of small ink dots: the mark of something the player may walk to or into. */
function dotRing(radius: number, count: number, dr = 1.3): string {
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    d += dotPath(Math.cos(a) * radius, Math.sin(a) * radius, dr);
  }
  return d;
}

function inkDots(d: string): SVGPathElement {
  const p = el('path', { d });
  solid(p, 'var(--ink)');
  return p;
}

function hatched(d: string): SVGPathElement {
  return el('path', { d, fill: 'url(#hatch)', stroke: 'none' });
}

const box = (x0: number, y0: number, x1: number, y1: number): string =>
  polyline([{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }], true);

const circleD = (cx: number, cy: number, r: number): string => `M${n2(cx - r)} ${n2(cy)}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0Z`;

/** A folder: closed with its string, or open and empty. */
function drawTeczka(c: Teczka): SVGGElement {
  const r = createRng(c.seed);
  const j = (): number => r.range(-0.9, 0.9);
  const rot = ((c.seed % 100) - 50) * 0.0035;
  const g = el('g', { transform: `translate(${n2(c.x)} ${n2(c.y)}) rotate(${n2((rot * 180) / Math.PI)})` });
  const body = polyline([{ x: -28 + j(), y: -16 + j() }, { x: 28 + j(), y: -16 + j() }, { x: 28 + j(), y: 20 + j() }, { x: -28 + j(), y: 20 + j() }], true);
  const tab = polyline([{ x: -28, y: -16 }, { x: -26, y: -23 }, { x: -6, y: -23 }, { x: -2, y: -16 }]);
  if (!c.opened) {
    const front = el('path', { d: body, 'stroke-width': 1.9 });
    front.style.fill = 'var(--paper)';
    g.append(front, el('path', { d: tab, 'stroke-width': 1.6 }), hatched(box(-28, 14, 28, 20)));
    g.append(el('path', { d: box(-21, -8, 1, 2), 'stroke-width': 1 }), el('path', { d: `M-18 -3H-2`, 'stroke-width': 0.9 }));
    // the string: a button on the edge and a loop round it
    g.append(el('path', { d: circleD(24, 2, 3.2), 'stroke-width': 1.3 }), el('path', { d: 'M24 2C14 -10 6 -2 -2 6', 'stroke-width': 1 }));
    g.append(inkDots(dotRing(46, 14)));
  } else {
    // open: the front cover lies to the left, the back shows its emptiness
    const back = el('path', { d: body, 'stroke-width': 1.5 });
    back.style.fill = 'var(--paper)';
    const cover = el('path', { d: polyline([{ x: -28, y: -16 }, { x: -52, y: -8 }, { x: -52, y: 27 }, { x: -28, y: 20 }], true), 'stroke-width': 1.5 });
    cover.style.fill = 'var(--paper)';
    g.append(back, el('path', { d: tab, 'stroke-width': 1.3 }), cover, hatched(polyline([{ x: -28, y: -16 }, { x: -52, y: -8 }, { x: -52, y: 27 }, { x: -28, y: 20 }], true)));
    g.append(el('path', { d: 'M-20 -9H18M-20 -3H10M-20 3H20', 'stroke-width': 0.8 }));
    g.setAttribute('opacity', '0.72');
  }
  return g;
}

/** Inside the seal: one drawn mark per buff. */
const SEAL_GLYPH: Record<SealId, string> = {
  pilnosc: 'M-10 -9L-1 0L-10 9M1 -9L10 0L1 9',
  kontrola: `${circleD(0, 0, 7)}M0 -12V-4M0 4V12M-12 0H-4M4 0H12`,
  argument: 'M-9 9V3M-3 9V-2M3 9V-7M9 9V-12',
  obieg: 'M-9 -7H4V9H-9ZM-4 -11H9V5',
  zwolnienie: `${circleD(0, 0, 8)}M-9 9L9 -9`,
  wypoczynek: 'M0 -10V10M-10 0H10',
};

/** An office seal: a toothed round stamp with its mark, pressed once. */
function drawPieczec(c: Pieczec): SVGGElement {
  const r = createRng(c.seed);
  const g = el('g', { transform: `translate(${n2(c.x)} ${n2(c.y)}) rotate(${n2(r.range(-12, 12))})` });
  let teeth = '';
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    teeth += `M${n2(Math.cos(a) * 24)} ${n2(Math.sin(a) * 24)}L${n2(Math.cos(a) * 29)} ${n2(Math.sin(a) * 29)}`;
  }
  const band = hatched(`${circleD(0, 0, 24)}${circleD(0, 0, 18)}`);
  band.setAttribute('fill-rule', 'evenodd');
  g.append(band);
  g.append(el('path', { d: wobblyCircle(r, 0, 0, 24, 14, 0.03), 'stroke-width': 1.8 }), el('path', { d: wobblyCircle(r, 0, 0, 18, 12, 0.03), 'stroke-width': 1 }), el('path', { d: teeth, 'stroke-width': 1.2 }));
  g.append(el('path', { d: SEAL_GLYPH[c.seal], 'stroke-width': 2.4 }));
  if (c.used) {
    g.append(el('path', { d: 'M-30 20L30 -20', 'stroke-width': 1.2 }));
    g.setAttribute('opacity', '0.3');
  } else g.append(inkDots(dotRing(42, 16)));
  return g;
}

function tick(x: number, y: number, s = 1): string {
  return `M${n2(x)} ${n2(y)}L${n2(x + 3 * s)} ${n2(y + 4 * s)}L${n2(x + 10 * s)} ${n2(y - 5 * s)}`;
}

/** The form to fill: a sheet whose boxes get ticked while the player stands at it. */
function drawFormularz(z: Zdarzenie, g: SVGGElement): void {
  const r = createRng(z.seed);
  const f = el('g', { transform: `translate(${n2(z.x)} ${n2(z.y)}) rotate(${n2(r.range(-5, 5))})` });
  const sheet = el('path', { d: box(-32, -42, 32, 42), 'stroke-width': 1.7 });
  sheet.style.fill = 'var(--paper)';
  f.append(sheet, el('path', { d: 'M-24 -34H24M-24 -30H8', 'stroke-width': 1.6 }));
  const rows = 5;
  const filled = z.phase === 'done' ? rows : Math.floor((z.progress / CONTENT.formNeed) * rows + 1e-6);
  let ticks = '';
  let lines = '';
  for (let i = 0; i < rows; i++) {
    const y = -18 + i * 14;
    lines += box(-26, y - 4, -19, y + 3) + `M-14 ${y}H${i < filled ? 24 : 18}`;
    if (i < filled) ticks += tick(-26, y - 1, 0.8);
  }
  f.append(el('path', { d: lines, 'stroke-width': 1 }), el('path', { d: ticks, 'stroke-width': 1.7 }));
  g.append(f);
  if (z.phase === 'idle' || z.phase === 'active') {
    const ring = inkDots(dotRing(CONTENT.formR, z.phase === 'active' ? 44 : 30, z.phase === 'active' ? 1.6 : 1.1));
    ring.setAttribute('transform', `translate(${n2(z.x)} ${n2(z.y)})`);
    g.append(ring);
  }
}

/** A parcel at its place, its addressee's door elsewhere. */
function drawPrzesylka(z: Zdarzenie, g: SVGGElement): void {
  const r = createRng(z.seed);
  if (z.phase === 'idle') {
    const p = el('g', { transform: `translate(${n2(z.x)} ${n2(z.y)}) rotate(${n2(r.range(-8, 8))})` });
    const front = el('path', { d: box(-22, -8, 22, 18), 'stroke-width': 1.7 });
    front.style.fill = 'var(--paper)';
    const top = el('path', { d: polyline([{ x: -22, y: -8 }, { x: -12, y: -18 }, { x: 32, y: -18 }, { x: 22, y: -8 }], true), 'stroke-width': 1.4 });
    top.style.fill = 'var(--paper)';
    p.append(top, front, hatched(polyline([{ x: 22, y: -8 }, { x: 32, y: -18 }, { x: 32, y: 8 }, { x: 22, y: 18 }], true)));
    p.append(el('path', { d: polyline([{ x: 22, y: -8 }, { x: 32, y: -18 }, { x: 32, y: 8 }, { x: 22, y: 18 }], true), 'stroke-width': 1.4 }));
    p.append(el('path', { d: 'M0 -8V18M7 -18L-3 -8', 'stroke-width': 1.2 }), el('path', { d: `${box(-18, 3, -5, 13)}M-16 6H-7M-16 10H-9`, 'stroke-width': 0.9 }));
    p.append(inkDots(dotRing(44, 14)));
    g.append(p);
  }
  if (z.to && z.phase !== 'failed') {
    const a = el('g', { transform: `translate(${n2(z.to.x)} ${n2(z.to.y)})` });
    a.append(el('path', { d: `${box(-20, -30, 20, 26)}M-12 -22H12M-12 -22V26M12 -22V26M-26 26H26`, 'stroke-width': 1.6 }));
    a.append(el('path', { d: `${box(-9, -40, 9, -33)}`, 'stroke-width': 1 }), el('path', { d: 'M-36 -2H-26M-31 -7L-26 -2L-31 3', 'stroke-width': 1.5 }));
    if (z.phase === 'done') a.append(el('path', { d: tick(-8, 0, 1.6), 'stroke-width': 2.6 }));
    else a.append(inkDots(dotRing(CONTENT.addresseeR, z.phase === 'active' ? 30 : 14, z.phase === 'active' ? 1.6 : 1.1)));
    g.append(a);
  }
}

/** The audit: a clipboard at a desk; its ring is the stand the auditor allows. */
function drawAudyt(z: Zdarzenie, g: SVGGElement): void {
  const r = createRng(z.seed);
  const f = el('g', { transform: `translate(${n2(z.x)} ${n2(z.y)}) rotate(${n2(r.range(-6, 6))})` });
  const board = el('path', { d: box(-26, -34, 26, 34), 'stroke-width': 1.8 });
  board.style.fill = 'var(--paper)';
  f.append(board);
  const clip = el('path', { d: box(-10, -40, 10, -30) });
  solid(clip, 'var(--ink)');
  f.append(clip);
  let rows = '';
  for (let i = 0; i < 3; i++) {
    const y = -18 + i * 13;
    rows += box(-19, y - 4, -12, y + 3) + `M-7 ${y}H18`;
  }
  f.append(el('path', { d: rows, 'stroke-width': 1 }), el('path', { d: `M-19 22H-2${box(4, 14, 20, 28)}`, 'stroke-width': 1 }));
  if (z.phase === 'done') f.append(el('path', { d: 'M-14 4L-3 16L18 -14', 'stroke-width': 3 }));
  else if (z.phase === 'failed') f.append(el('path', { d: 'M-16 -12L16 18M16 -12L-16 18', 'stroke-width': 2.6 }));
  g.append(f);
  if (z.phase === 'idle' || z.phase === 'active') {
    const ring = inkDots(dotRing(z.phase === 'active' ? CONTENT.auditR : CONTENT.auditStart, z.phase === 'active' ? 44 : 22, z.phase === 'active' ? 1.6 : 1.1));
    ring.setAttribute('transform', `translate(${n2(z.x)} ${n2(z.y)})`);
    g.append(ring);
  }
}

/** One object of the page content as a `<g data-content>`; redrawn from the item's state by `redrawContent`. */
export function drawContentItem(c: PageContent): SVGGElement {
  let g: SVGGElement;
  if (c.kind === 'teczka') g = drawTeczka(c);
  else if (c.kind === 'pieczec') g = drawPieczec(c);
  else {
    g = el('g', {});
    if (c.event === 'formularz') drawFormularz(c, g);
    else if (c.event === 'przesylka') drawPrzesylka(c, g);
    else drawAudyt(c, g);
  }
  g.setAttribute('data-content', String(c.id));
  g.setAttribute('data-kind', c.kind === 'zdarzenie' ? c.event : c.kind);
  return g;
}

/** Make an item's drawing again after its state changed (or draw it on the page if it is new). */
export function redrawContent(c: PageContent): void {
  if (typeof document === 'undefined') return;
  const fresh = drawContentItem(c);
  const old = document.querySelector(`#page [data-content="${c.id}"]`);
  if (old) old.replaceWith(fresh);
  else document.querySelector('#page [data-page-ink]')?.append(fresh);
}
