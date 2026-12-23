/**
 * The base page (DESIGN 4.1): the stations of the ticket system drawn as ink objects, the layout's props, the locked and
 * the open exit, the clause header that appears once the ticket is accepted, and the margin-note label under each
 * station (always shown: Space Mono, 12 px on the screen, upper case, a hand-drawn underline like the HUD labels).
 *
 * Everything lives in the #page layer (no wobble filter), like the obstacles of the run's pages. Paint (DESIGN 3.4) sits
 * under the drawings as a few pale washes. Nothing here owns state: `drawBase` draws once, `view.frame(s)` keeps the
 * labels at 12 px when the zoom changes and puts the Tunel label under the hole, `view.unlock(header)` swaps the exit.
 */
import { createRng, type Rng } from '../core/rng';
import { type Vec } from '../core/vec';
import { t } from '../i18n';
import { FOLD, type Page } from '../world/pages';
import { LABEL_DY, LABEL_H2_PX, LABEL_H_PX, STATION_BOX, LABEL_PX, labelScale, labelSub, labelText, plateWidthPx, ROAD, subLines, TWO_LINES_ZOOM, type BaseProp, type Station, type TappableStation } from '../world/base';
import { errandOf } from '../world/errand';
import { npcAt } from '../world/npc';
import type { RunState } from '../world/run';
import { viewZoom } from './camera';
import { drawIn } from './ink';
import { drawNpc } from './npc';
import { plateSize, plateWidth } from './plates';
import { createTownsfolk } from './townsfolk';
import { drawStopBoard } from './stop';
import { drawHeader, drawPage, type PageHeader } from './obstacles';
import { dotPath, el, n2, polyline, wobblyCircle, wobblyLine } from './svg';
import { tint } from './palette';

type Pt = [number, number];
const poly = (pts: readonly Pt[], close = false): string => polyline(pts.map(([x, y]) => ({ x, y })), close);
const paper = (node: SVGElement): void => {
  node.style.fill = 'var(--paper)';
};
const solid = (node: SVGElement): void => {
  node.style.fill = 'var(--ink)';
  node.style.stroke = 'none';
};
const at = (x: number, y: number, rot = 0): SVGGElement => el('g', { transform: `translate(${n2(x)} ${n2(y)})${rot ? ` rotate(${n2((rot * 180) / Math.PI)})` : ''}` });
const stroke = (d: string, w = 1.6, extra: Record<string, string | number> = {}): SVGPathElement => el('path', { d, 'stroke-width': w, ...extra });
const sheet = (pts: readonly Pt[], w = 1.7): SVGPathElement => {
  const p = el('path', { d: poly(pts, true), 'stroke-width': w });
  paper(p);
  return p;
};
const hatched = (pts: readonly Pt[], pattern: 'hatch' | 'hatch-wide' = 'hatch', w = 1.2): SVGPathElement =>
  el('path', { d: poly(pts, true), fill: `url(#${pattern})`, 'stroke-width': w });
/** A short line of fake handwriting. */
const scrawl = (r: Rng, x: number, y: number, len: number): string => {
  const pts: Vec[] = [];
  for (let px = 0; px <= len; px += 3.5) pts.push({ x: x + px, y: y + (px % 7 === 0 ? -1.2 : 1.2) * r.range(0.5, 1.2) });
  return polyline(pts);
};
const rect = (x0: number, y0: number, x1: number, y1: number): Pt[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// ---------- the four stations ----------

/** The Asystent's desk: a school desk with a terminal, a call bell, a stamp, a stack of forms and a drawer. */
function drawBiurko(r: Rng): SVGGElement {
  const g = at(0, 0);
  // legs, back pair shorter
  g.append(stroke('M-60 22L-57 52M60 22L57 52M-46 12L-45 38M46 12L45 38', 2));
  g.append(stroke('M-57 52h-7M57 52h7', 1.6));
  // the top (a plane seen from the front and a little above) and its front apron
  g.append(sheet([[-56, 2], [56, 2], [68, 20], [-68, 20]], 1.9));
  g.append(hatched(rect(-68, 20, 68, 29), 'hatch-wide', 1.6));
  // the drawer unit under the right half
  g.append(sheet(rect(22, 29, 62, 50), 1.5));
  g.append(stroke('M28 40h22M38 34v-0.1', 1.3), el('path', { d: dotPath(39, 45, 1.6) }));
  g.children[g.children.length - 1]?.setAttribute('class', 'ink-dot');
  // the terminal: a boxy monitor with a stand
  g.append(stroke('M-24 -6L-26 2M-6 -6L-4 2M-30 2h30', 1.8));
  g.append(sheet([[-40, -50], [2, -50], [4, -8], [-42, -8]], 2));
  const screen = sheet([[-35, -45], [-2, -45], [-1, -14], [-37, -14]], 1.2);
  g.append(screen);
  for (let i = 0; i < 3; i++) g.append(stroke(scrawl(r, -31, -39 + i * 8, 20 + r.range(-4, 6)), 0.9));
  const cursor = el('path', { d: poly(rect(-31, -18, -26, -15), true) });
  solid(cursor);
  g.append(cursor);
  // the call bell
  g.append(stroke('M18 1A11 9 0 0 1 40 1Z', 1.7), stroke('M29 -9v-3M26 -12h6', 1.4));
  // the stamp (a rubber stamp on its pad)
  g.append(stroke('M48 -1h14v-8h-14Z', 1.5), stroke('M52 -9v-10a4 4 0 0 1 8 0v10', 1.5));
  // a stack of forms
  g.append(sheet([[-64, 0], [-46, -2], [-44, 1], [-62, 3]], 1.4), sheet([[-63, -4], [-45, -6], [-43, -3], [-61, -1]], 1.4));
  return g;
}

/** The Sklep: a market stall under a striped awning, with a phone, a jar and a box on the counter. */
function drawKiosk(r: Rng): SVGGElement {
  const g = at(0, 0);
  g.append(stroke('M-50 -40V36M50 -40V36', 2.1));
  // the counter
  g.append(sheet([[-52, 8], [52, 8], [58, 19], [-58, 19]], 1.8));
  const front = sheet(rect(-58, 19, 58, 42), 1.7);
  g.append(front);
  for (let x = -48; x < 56; x += 16) g.append(stroke(`M${x} 19V42`, 0.9));
  // the awning: six panels, every other one hatched, a scalloped hem
  const panels = 6;
  const wdt = 120 / panels;
  for (let i = 0; i < panels; i++) {
    const x0 = -60 + i * wdt;
    const x1 = x0 + wdt;
    const d = `M${n2(x0)} -46L${n2(x1)} -46L${n2(x1)} -26Q${n2((x0 + x1) / 2)} -14 ${n2(x0)} -26Z`;
    const p = el('path', { d, 'stroke-width': 1.5 });
    if (i % 2) p.setAttribute('fill', 'url(#hatch-wide)');
    else paper(p);
    g.append(p);
  }
  // the sign under the awning
  // the type reads 11 css px at the zoom now; the sign is cut to the word and hangs from the awning's hem (S28b)
  const word = t('screens.base.plate.kiosk');
  const ps = plateSize(8.5);
  const hw = plateWidth(word.length, ps, 4, 48) / 2;
  const plate = sheet(rect(-hw, -3 - ps - 4, hw, -3), 1.3);
  g.append(plate, el('text', { class: 't-plate', x: 0, y: n2(-5.5), style: `font-size:${n2(ps)}px` }, [word]));
  // goods on the counter: a phone, a jar, a box with a ribbon
  g.append(sheet(rect(-44, -1, -32, 9), 1.2), stroke('M-42 7h8', 0.8));
  g.append(el('path', { d: wobblyCircle(r, 4, 3.5, 5.5, 8, 0.05), 'stroke-width': 1.3 }));
  g.append(sheet(rect(26, 0, 42, 9), 1.3), stroke('M34 0V9M26 4.5h16', 0.9));
  return g;
}

/** The notice board: two posts, a small roof, a board with pinned slips. */
function drawTablica(r: Rng): SVGGElement {
  const g = at(0, 0);
  g.append(stroke('M-44 -44V24M44 -44V24M-52 24h16M36 24h16', 2.2));
  g.append(stroke('M-60 -52L0 -58L60 -52', 1.6), stroke('M-44 -50L-40 -54M44 -50L40 -54', 1));
  const board = sheet(rect(-52, -46, 52, 4), 1.9);
  g.append(board, stroke(poly(rect(-48, -42, 48, 0), true), 0.8));
  const slips: { x: number; y: number; w: number; h: number; rot: number }[] = [
    { x: -42, y: -38, w: 26, h: 21, rot: -4 },
    { x: -9, y: -39, w: 24, h: 24, rot: 3 },
    { x: 22, y: -37, w: 22, h: 30, rot: -2 },
    { x: -40, y: -12, w: 30, h: 10, rot: 2 },
  ];
  for (const s of slips) {
    const sg = at(s.x + s.w / 2, s.y + s.h / 2, (s.rot * Math.PI) / 180);
    sg.append(sheet(rect(-s.w / 2, -s.h / 2, s.w / 2, s.h / 2), 1.2));
    for (let i = 0; i < Math.floor((s.h - 6) / 5); i++) sg.append(stroke(scrawl(r, -s.w / 2 + 3, -s.h / 2 + 8 + i * 5, s.w * r.range(0.45, 0.75)), 0.7));
    const pin = el('path', { d: dotPath(0, -s.h / 2 + 2.5, 1.7) });
    solid(pin);
    sg.append(pin);
    g.append(sg);
  }
  return g;
}

/** The paczkomat: a column of lockers on spindly legs, a dead screen crossed out in pen, an antenna with a dish. */
function drawPaczkomat(r: Rng): SVGGElement {
  const g = at(0, 0);
  const w = 46;
  const body = sheet(rect(-w / 2, -50, w / 2, 24), 2);
  g.append(body);
  g.append(stroke('M13 -50V-70M13 -70l-6 -5M13 -70l6 -5M5 -74a9 6 0 0 1 16 0', 1.4));
  // the screen, dead: hatched, crossed out with the pen
  g.append(hatched(rect(-17, -44, 17, -29), 'hatch', 1.2), stroke('M-15 -42L15 -31M15 -42L-15 -31', 1.8));
  // lockers: three columns, four rows; one stands open
  const cw = (w - 12) / 3;
  const ch = 12;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 3; col++) {
      const x = -w / 2 + 6 + col * cw;
      const y = -24 + row * (ch + 1.5);
      if (row === 2 && col === 1) {
        g.append(sheet(rect(x, y, x + cw - 2, y + ch), 1));
        g.append(stroke(poly([[x + cw - 2, y], [x + cw + 4, y - 2], [x + cw + 4, y + ch - 2], [x + cw - 2, y + ch]], true), 1));
      } else {
        const d = el('path', { d: poly(rect(x, y, x + cw - 2, y + ch), true), 'stroke-width': 1 });
        if (r.chance(0.3)) d.setAttribute('fill', 'url(#hatch)');
        g.append(d);
      }
    }
  }
  // legs with knees, feet apart
  for (const side of [-1, 1]) {
    g.append(stroke(`M${side * 14} 24L${side * 20} 38L${side * 15} 52h${side * 9}`, 1.7));
    g.append(stroke(`M${side * 20} 38l${side * -3} 0`, 1.2));
  }
  return g;
}

// ---------- the props ----------

/**
 * The landing spot, flat on the paper (L1 B5): a hatched scorch with blast streaks, the chalk circle in two broken arcs, eight
 * survey ticks across it and a hand-lettered L for the landing pad in the circle.
 */
function drawScorch(r: Rng): SVGGElement {
  const g = at(0, 0);
  const soot = el('path', { d: smoothBlob(r, 0, 4, 30), fill: 'url(#hatch-wide)', stroke: 'none' });
  let streaks = '';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r.range(-0.2, 0.2);
    const r0 = r.range(24, 32);
    const r1 = r0 + r.range(8, 16);
    streaks += `M${n2(Math.cos(a) * r0)} ${n2(4 + Math.sin(a) * r0 * 0.9)}L${n2(Math.cos(a) * r1)} ${n2(4 + Math.sin(a) * r1 * 0.9)}`;
  }
  g.append(soot, stroke(streaks, 1.1));
  const gap = r.range(0, 6.28);
  g.append(stroke(arcD(r, 0, 4, 62, gap + 0.25, gap + 2.9) + arcD(r, 0, 4, 62, gap + 3.2, gap + 6.0), 1.6));
  g.append(stroke(arcD(r, 0, 4, 47, 0, 6.28), 1.1));
  let ticks = '';
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.2;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    ticks += `M${n2(cx * 56)} ${n2(4 + cy * 56)}L${n2(cx * 70)} ${n2(4 + cy * 70)}`;
    // a short cross-bar on every other tick, like a surveyor's mark
    if (i % 2 === 0) ticks += `M${n2(cx * 66 - cy * 4)} ${n2(4 + cy * 66 + cx * 4)}L${n2(cx * 66 + cy * 4)} ${n2(4 + cy * 66 - cx * 4)}`;
  }
  g.append(stroke(ticks, 1.3));
  // the painted L, a little crooked, in the lower right of the circle
  g.append(stroke('M30 18L28.5 38L42 37.2', 2.2), stroke('M27 18.5h6', 1.1));
  return g;
}

/** A closed blob path round (cx, cy), a little flattened. */
function smoothBlob(r: Rng, cx: number, cy: number, rad: number): string {
  const pts: Vec[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rr = rad * r.range(0.75, 1.15);
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.85 });
  }
  return polyline(pts, true);
}

/** An open hand-drawn arc round (cx, cy) from a0 to a1 (radians). */
function arcD(r: Rng, cx: number, cy: number, rad: number, a0: number, a1: number): string {
  const steps = Math.max(3, Math.round(Math.abs(a1 - a0) / 0.2));
  const pts: Vec[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = a0 + ((a1 - a0) * i) / steps;
    const rr = rad * (1 + r.range(-0.02, 0.02));
    pts.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr });
  }
  return polyline(pts);
}

/** Short arcs along a line: a row of roof tiles from x0 to x1 at y, each `w` wide. */
function tiles(x0: number, x1: number, y: number, w: number): string {
  let d = '';
  for (let x = x0; x + w <= x1 + 0.5; x += w) d += `M${n2(x)} ${n2(y)}a${n2(w / 2)} ${n2(w / 2.2)} 0 0 0 ${n2(w)} 0`;
  return d;
}

/** A landing leg of the capsule: a piece of hull with rivets, splayed struts, a telescoping piston and a foot plate. */
function drawLeg(r: Rng): SVGGElement {
  const g = at(0, 0);
  // the foot plate, flat on the ground, hatched underneath
  const foot = el('path', { d: 'M-38 0A38 8 0 0 0 38 0A38 8 0 0 0 -38 0Z', 'stroke-width': 1.8 });
  paper(foot);
  g.append(foot, stroke('M-30 5Q0 14 30 5', 1));
  // splayed struts and a cross brace
  g.append(stroke('M-22 -64L-30 -6M22 -64L30 -6', 2.1));
  g.append(stroke('M-27 -40L25 -52M27 -40L-25 -52', 1.1));
  // the piston: a thick sleeve, a thin rod, a ring where they meet
  g.append(stroke('M0 -64V-32', 3.2), stroke('M0 -32V-6', 1.5), sheet(rect(-5, -37, 5, -29), 1.3));
  // a piece of the hull above, with a row of rivets
  g.append(sheet([[-40, -74], [-22, -92], [22, -92], [40, -74], [32, -64], [-32, -64]], 1.9));
  let rivets = '';
  for (let i = 0; i < 6; i++) rivets += dotPath(-26 + i * 10.4, -82 + r.range(-0.6, 0.6), 1.2);
  const rv = el('path', { d: rivets });
  solid(rv);
  g.append(rv);
  return g;
}

/** A flag stuck in a heap of earth. The cloth is blank but for a pencilled question mark. */
function drawFlag(r: Rng): SVGGElement {
  const g = at(0, 0);
  g.append(stroke('M0 4V-76', 2));
  const ball = el('path', { d: dotPath(0, -78, 2.4) });
  solid(ball);
  g.append(ball);
  g.append(sheet([[0, -74], [38, -70], [31, -61], [38, -52], [0, -50]], 1.6));
  g.append(el('text', { class: 't-note', x: 15, y: -57, 'font-size': 13, 'text-anchor': 'middle' }, ['?']));
  g.append(stroke(`M-12 4Q0 -4 12 4`, 1.3), stroke('M-8 6l-3 3M0 6l0 3M8 6l3 3', 0.9));
  g.append(el('path', { d: wobblyLine(r, -14, 4, 14, 4, 3, 0.8), 'stroke-width': 1.2 }));
  return g;
}

/**
 * A hut (L1 B5): a crooked plank front, a hatched side wall in shade, a tiled roof (two rows of short arcs) with its shaded side
 * plane, a chimney with smoke, an arched door on a doorstep, a cross-framed window with a sill, a gutter and a drainpipe.
 */
function drawHut(r: Rng): SVGGElement {
  const g = at(0, 0);
  const ax = r.range(-4, 4);
  // the side wall and the side of the roof, in shade
  g.append(hatched([[31, -14], [42, -21], [41, 20], [30, 27]], 'hatch', 1.4));
  g.append(hatched([[41, -14], [ax, -48], [ax + 10, -54], [51, -21]], 'hatch-wide', 1.4));
  g.append(sheet([[-30, -12], [31, -14], [30, 27], [-31, 26]], 2));
  // planks
  let planks = '';
  for (const y of [-4, 4, 12, 20]) planks += wobblyLine(r, -30, y, 30, y - 0.6, 4, 0.5);
  g.append(stroke(planks, 1.1));
  // the roof: the gable, two rows of tiles, the gutter under the eave
  g.append(sheet([[-40, -12], [ax, -48], [41, -14]], 2));
  const span = (y: number): [number, number] => {
    const k = (y + 13) / (-48 + 13);
    return [-40 + (ax + 40) * k + 3, 41 + (ax - 41) * k - 3];
  };
  const [l1, r1] = span(-19);
  const [l2, r2] = span(-29);
  g.append(stroke(tiles(l1, r1, -19, 7) + tiles(l2 + 3.5, r2, -29, 7), 1.1));
  g.append(stroke('M-38 -9.5L40 -11.5', 1.1));
  const smokeBase = at(19, -42);
  smokeBase.append(sheet(rect(-5, 0, 5, 14), 1.4), stroke('M-6 0h12', 1.1), stroke('M0 -4Q-6 -10 0 -16Q6 -22 0 -28', 1.1));
  g.append(smokeBase);
  // drainpipe down the corner, bent at the foot
  g.append(stroke('M27 -11V23Q27 27 31 28M29.5 -11V22.5Q29.5 25.5 32.5 26', 1.1));
  // door, doorstep, knob; window with a cross frame and a sill
  g.append(sheet([[-8, 27], [-8, 8], [0, 3], [8, 8], [8, 27]], 1.6), stroke('M-3 27V9.5M3 27V9.5', 0.9));
  const knob = el('path', { d: dotPath(5, 18, 1.2) });
  solid(knob);
  g.append(knob, sheet(rect(-12, 27, 12, 31), 1.3));
  g.append(sheet(rect(12, -4, 25, 9), 1.4), stroke('M18.5 -4V9M12 2.5h13', 1.1), stroke('M10.5 10.5h16', 1.4));
  g.append(stroke(`M-31 26h-6M31 27h7`, 1.2));
  return g;
}

/**
 * A house front of the little town (L1 B5): narrow, tall, a stepped top with a cornice, a hatched side wall in shade, four
 * course lines, windows with sills, a door on a doorstep and a drainpipe.
 */
function drawHouse(r: Rng): SVGGElement {
  const g = at(0, 0);
  g.append(hatched([[26, -58], [35, -64], [35, 52], [26, 58]], 'hatch', 1.4));
  g.append(sheet([[-26, -58], [-12, -58], [-12, -66], [12, -66], [12, -58], [26, -58], [26, 58], [-26, 58]], 2));
  // the cornice under the step, and the courses of the wall
  let courses = 'M-28 -55H28M-14 -63H14';
  for (const y of [-21, 7, 35, 50]) courses += wobblyLine(r, -26, y, 26, y + r.range(-0.6, 0.6), 4, 0.4);
  g.append(stroke(courses, 1.1));
  for (let row = 0; row < 3; row++) {
    for (const x of [-17, 5]) {
      const y0 = -48 + row * 28;
      const w = sheet(rect(x, y0, x + 12, y0 + 17), 1.3);
      if ((row + (x > 0 ? 1 : 0)) % 3 === 0) {
        w.style.removeProperty('fill'); // the inline paper fill would win over the pattern
        w.setAttribute('fill', 'url(#hatch)');
      }
      g.append(w, stroke(`M${x + 6} ${y0}V${y0 + 17}M${x - 1.5} ${y0 + 18.5}h15`, 1.1));
    }
  }
  g.append(sheet([[-9, 58], [-9, 39], [0, 33], [9, 39], [9, 58]], 1.6));
  const knob = el('path', { d: dotPath(5, 49, 1.1) });
  solid(knob);
  g.append(knob, sheet(rect(-13, 58, 13, 62), 1.3));
  g.append(stroke('M22 -55V54Q22 58 26 59M24 -55V53', 1.1));
  g.append(stroke(scrawl(r, -22, -52, 14), 0.9));
  return g;
}

/** The little town's square: cobbles in two rings and scattered stones. Flat on the paper. */
function drawSquare(r: Rng): SVGGElement {
  const g = at(0, 0);
  // a kerb of laid stones between two rings (L1 B5: no dashed debug circle): each stone a short cross-joint between the rings
  let kerb = '';
  for (let i = 0; i < 44; i++) {
    const a = (i / 44) * Math.PI * 2 + r.range(-0.02, 0.02);
    kerb += `M${n2(Math.cos(a) * 122)} ${n2(Math.sin(a) * 122)}L${n2(Math.cos(a) * 132)} ${n2(Math.sin(a) * 132)}`;
  }
  g.append(el('path', { d: wobblyCircle(r, 0, 0, 132, 18, 0.012), 'stroke-width': 1.5 }), el('path', { d: wobblyCircle(r, 0, 0, 122, 18, 0.012) + kerb, 'stroke-width': 1.1 }));
  // cobbles inside in loose arcs, a few stones' caps per row
  let cobbles = '';
  for (const rad of [104, 86, 66]) {
    for (let a = r.range(0, 0.3); a < Math.PI * 2 - 0.1; a += 10 / rad + r.range(0.05, 0.2)) {
      if (r.chance(0.45)) continue;
      const span = 7 / rad;
      cobbles += `M${n2(Math.cos(a) * rad)} ${n2(Math.sin(a) * rad)}A${rad} ${rad} 0 0 1 ${n2(Math.cos(a + span) * rad)} ${n2(Math.sin(a + span) * rad)}`;
    }
  }
  g.append(el('path', { d: cobbles, 'stroke-width': 1.1 }));
  let stones = '';
  for (let i = 0; i < 22; i++) {
    const a = r.range(0, Math.PI * 2);
    const rad = Math.sqrt(r.range(0.04, 1)) * 100;
    stones += dotPath(Math.cos(a) * rad, Math.sin(a) * rad, r.range(0.9, 1.8));
  }
  const dots = el('path', { d: stones });
  solid(dots);
  g.append(dots);
  return g;
}

/** Each station is cut from its own paper, the same on every planet, so it is known by its colour from across the street. */
const STATION_HUE: Record<TappableStation, string> = { tablica: '#d9b48a', biurko: '#c98f79', kiosk: '#e8b7a8', paczkomat: '#8fb3ae', urzednik: '#c5b8d0', przystanek: '#a9c08f' };
const PROP_HUE: Record<BaseProp['kind'], readonly string[]> = {
  scorch: ['#8a8f78'],
  leg: ['#b9c0c0'],
  flag: ['#d98f7f'],
  hut: ['#dcae86', '#c9a0a0', '#d6c58c', '#a9b9a6'],
  house: ['#d9a58f', '#a8b8c4', '#dcc48f', '#b9a9bd'],
  square: ['#d8d2bd'],
};

/** The station large, for the empty side of its own sheet. */
export function stationArt(id: Station['id'], planet: number): SVGSVGElement {
  const b = STATION_BOX[id];
  return el('svg', { class: `station-art sa-${id}`, viewBox: `${b.x0 - 14} ${b.y0 - 14} ${b.x1 - b.x0 + 28} ${b.y1 - b.y0 + 28}`, preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true' }, [drawStation({ id, x: 0, y: 0 }, planet)]);
}

export function drawStation(st: Station, planet: number): SVGGElement {
  const r = createRng(977 + Math.round(st.x) * 31 + Math.round(st.y)).fork(st.id);
  const body = ((): SVGGElement => {
    switch (st.id) {
      case 'biurko':
        return drawBiurko(r);
      case 'kiosk':
        return drawKiosk(r);
      case 'tablica':
        return drawTablica(r);
      case 'paczkomat':
        return drawPaczkomat(r);
      case 'urzednik':
        return drawNpc(npcAt(planet));
      case 'przystanek':
        return drawStopBoard(r);
    }
  })();
  const g = at(st.x, st.y);
  g.setAttribute('data-station', st.id);
  const box = STATION_BOX[st.id];
  g.append(el('ellipse', { class: 'ground-shade', cx: 0, cy: box.y1 - 4, rx: n2((box.x1 - box.x0) * 0.62), ry: 13 }));
  tint(body, STATION_HUE[st.id]);
  g.append(body);
  return g;
}

export function drawProp(p: BaseProp): SVGGElement {
  const r = createRng(p.seed);
  const body = ((): SVGGElement => {
    switch (p.kind) {
      case 'scorch':
        return drawScorch(r);
      case 'leg':
        return drawLeg(r);
      case 'flag':
        return drawFlag(r);
      case 'hut':
        return drawHut(r);
      case 'house':
        return drawHouse(r);
      case 'square':
        return drawSquare(r);
    }
  })();
  const g = at(p.x, p.y, p.rot);
  const hues = PROP_HUE[p.kind];
  tint(body, hues[p.seed % hues.length] ?? '#d9a58f');
  g.append(body);
  return g;
}

// ---------- the road ----------

/** The road of the base: a flat band from the left edge that bends down into the exit corner, with arrows painted along it. */
function drawRoad(page: Page): SVGGElement {
  const { y0, y1 } = ROAD;
  const g = el('g', { class: 'base-road' });
  const bend = page.w - 330;
  const d = `M0 ${y0}H${bend}C${page.w - 170} ${y0} ${page.w - 60} ${y0 + 20} ${page.w} ${page.h - 150}V${page.h}H${page.w - 190}C${page.w - 220} ${y1 + 30} ${bend - 10} ${y1} ${bend - 60} ${y1}H0Z`;
  g.append(el('path', { d, style: 'fill: var(--shade); stroke: none' }));
  const mid = (y0 + y1) / 2;
  let arrows = '';
  for (let x = 260; x < bend; x += 190) arrows += `M${x} ${mid}H${x + 54}M${x + 36} ${mid - 15}L${x + 56} ${mid}L${x + 36} ${mid + 15}`;
  arrows += `M${page.w - 215} ${page.h - 165}L${page.w - 160} ${page.h - 118}M${page.w - 186} ${page.h - 117}L${page.w - 158} ${page.h - 116}L${page.w - 162} ${page.h - 145}`;
  g.append(el('path', { d: arrows, style: 'fill: none; stroke: var(--sheet)', 'stroke-width': 8 }));
  return g;
}

// ---------- the exit ----------

/**
 * The folded corner of the base page, in the frame of the top-left corner (mirrored by the caller): the real dog-ear of the
 * run's pages with its pen arrow. The exit of the base is never locked.
 */
function exitShapes(page: Page, seed: number): { open: SVGGElement; at: Vec } {
  const exit = page.exit;
  if (!exit) throw new Error('base page without an exit');
  const r = createRng(seed);
  const fx = exit.corner[1] === 'l' ? 1 : -1;
  const fy = exit.corner[0] === 't' ? 1 : -1;
  const a = FOLD;
  const pad = page.inset + 5;
  const j = (): number => r.range(-1.6, 1.6);
  const frame = (): SVGGElement => el('g', { transform: `translate(${n2(exit.x)} ${n2(exit.y)}) scale(${fx} ${fy})` });

  const open = frame();
  const hole = el('path', { d: poly([[-pad, -pad], [a + pad, -pad], [-pad, a + pad]], true) });
  hole.style.fill = 'var(--paper-edge)';
  hole.style.stroke = 'none';
  const tri: Pt[] = [[a + pad, -pad], [-pad, a + pad], [a + pad + j(), a + pad + j()]];
  const flap = el('path', { d: poly(tri, true), 'stroke-width': 1.9 });
  flap.style.fill = 'var(--accent)';
  flap.setAttribute('stroke-width', '3');
  const back = el('path', { d: '' });
  const crease = el('path', { d: `M${n2(a + pad - 6)} ${n2(-pad + 2)}Q${n2(a * 0.5)} ${n2(a * 0.5 - 6)} ${n2(-pad + 2)} ${n2(a + pad - 6)}`, 'stroke-width': 0.9 });
  const arrow = el('g', { transform: `translate(${n2(a * 0.62)} ${n2(a * 0.62)}) rotate(-135)` });
  arrow.append(el('path', { d: 'M-20 0H18M6-13L20 0L6 13', 'stroke-width': 6, style: 'stroke: var(--sheet)' }));
  open.append(hole, flap, back, crease, arrow);
  return { open, at: { x: exit.x + fx * (a + pad + 75), y: exit.y + fy * 30 } };
}

// ---------- the header ----------

/** The printed header of the base page: the form line and the clause; it appears once the ticket is accepted. */
const drawBaseHeader = (page: Page, header: PageHeader): SVGGElement => drawHeader(page, header, { cls: 'base-header', avoidExit: false });

// ---------- the view ----------

export interface BaseView {
  /** Every rendered frame: the margin-note labels come up near a station and go down again. */
  frame(s: RunState, now: number): void;
  /** The group the base was drawn into (for the page-turn sweep). */
  readonly ink: SVGGElement;
}

interface Label {
  id: StationId2;
  g: SVGGElement;
  /** Where the label hangs now (world units; the Tunel label follows the hole). */
  x: number;
  y: number;
  text: string;
  sub: string;
  /** The stand has just been opened: a red slip on its plate. */
  fresh: boolean;
  /** What is drawn on the plate now. */
  drawn: string;
  shown: boolean;
}
type StationId2 = TappableStation | 'tunel';

/** Under the hole of the service tunnel (the note "c.d. na stronie" hangs above it). */
const TUNEL_DY = 24;

/**
 * The plate of a station: its name in capitals, `LABEL_PX` on the screen, and what one does there. The group is drawn in screen
 * pixels and scaled by 1 / zoom, so the type keeps its size when the camera zoom changes.
 */
function makeLabel(id: StationId2, x: number, y: number, text: string, sub = ''): Label {
  return { id, g: el('g', { class: 'base-label', 'data-label': id }), x, y, text, sub, fresh: false, drawn: '', shown: true };
}

/** The plate itself: the name and, under it, what one does there, in one line or two (a phone). Drawn again only when it changes. */
function drawPlate(l: Label, two: boolean): void {
  const lines = l.sub ? subLines(l.sub, two) : [];
  const key = `${lines.join('|')}|${l.fresh}`;
  if (l.drawn === key) return;
  l.drawn = key;
  const w = plateWidthPx(l.text, lines);
  const h = lines.length > 1 ? LABEL_H2_PX : lines.length === 1 ? LABEL_H_PX : 22;
  const ink = 'fill: var(--sheet); stroke: none;';
  l.g.replaceChildren(
    el('rect', { x: n2(-w / 2), y: 0, width: n2(w), height: h, rx: 3, style: 'fill: var(--ink); stroke: var(--sheet)', 'stroke-width': 2 }),
    el('text', { x: 0, y: 16, 'text-anchor': 'middle', 'font-size': LABEL_PX, style: `${ink} font-family: var(--mono); font-weight: 700` }, [l.text]),
    ...lines.map((line, i) => el('text', { class: 'label-sub', x: 0, y: 31 + i * 15, 'text-anchor': 'middle', 'font-size': 14.5, style: `${ink} font-family: var(--serif); font-style: italic` }, [line])),
  );
  if (!l.fresh) return;
  // a stand opened since the last visit: a red slip stuck across the corner of the plate
  const word = t('screens.base.fresh');
  const fw = word.length * 7.6 + 10;
  l.g.append(
    el('g', { class: 'label-fresh', transform: `translate(${n2(w / 2 - 8)} -5) rotate(5)` }, [
      el('rect', { x: n2(-fw / 2), y: -11, width: n2(fw), height: 18, rx: 2, style: 'fill: var(--accent); stroke: var(--sheet)', 'stroke-width': 2 }),
      el('text', { x: 0, y: 3, 'text-anchor': 'middle', 'font-size': 12, style: `${ink} font-family: var(--mono); font-weight: 700` }, [word]),
    ]),
  );
}

const placeLabel = (l: Label, zoom: number): void => {
  l.g.setAttribute('transform', `translate(${n2(l.x)} ${n2(l.y)}) scale(${n2(labelScale(zoom) / Math.max(0.2, zoom))})`);
  drawPlate(l, zoom < TWO_LINES_ZOOM);
};

/** The lot of a stand that is not open yet: marked out on the ground with a peg at each corner. */
function drawLot(st: Station): SVGGElement {
  const g = at(st.x, st.y + LABEL_DY[st.id] - 34);
  g.setAttribute('class', 'base-lot');
  g.append(
    el('path', { d: 'M-46 -16H40L52 16H-56Z', 'stroke-width': 2, 'stroke-dasharray': '9 7', opacity: 0.45 }),
    stroke('M-46 -16v-9M40 -16v-9M52 16v-10M-56 16v-10', 3, { opacity: 0.45 }),
  );
  return g;
}

/**
 * Draw the base page into the #page layer: paper, frame, the decor, then the props and stations, the open exit, the clause
 * header and the labels.
 */
export function drawBase(layer: SVGGElement, page: Page, opts: { header: PageHeader | null; /** 0-based planet of the plan (game.ts passes `questPlanet(s)`); picks the clerk `npcAt(planet)`. */ planet?: number }): BaseView {
  const info = page.base;
  if (!info || !page.exit) throw new Error('drawBase needs a base page');
  const decorOnly: Page = { ...page, obstacles: page.obstacles.filter((o) => o.station === undefined), exit: null };
  const ink = drawPage(layer, decorOnly);
  // draw order: props behind (flat ones first), then stations, back to front
  const props = el('g', { class: 'base-props' });
  for (const p of [...info.props].sort((a, b) => (a.kind === 'scorch' || a.kind === 'square' ? -1 : 0) - (b.kind === 'scorch' || b.kind === 'square' ? -1 : 0) || a.y - b.y)) props.append(drawProp(p));
  const stations = el('g', { class: 'base-stations' });
  for (const st of [...info.stations].sort((a, b) => a.y - b.y)) stations.append(drawStation(st, opts.planet ?? 0));
  const folk = createTownsfolk(977 + (opts.planet ?? 0));
  const lots = el('g', { class: 'base-lots' }, (info.shut ?? []).map(drawLot));
  ink.append(drawRoad(page), lots, props, stations, folk.g);

  const exit = exitShapes(page, 977 + page.w);
  const word = t('screens.base.exitSign');
  const exitWord = el('g', { transform: `translate(${n2(page.w - 108)} ${n2(page.h - 222)}) rotate(4)` });
  exitWord.append(el('path', { d: 'M0 18V74', 'stroke-width': 7 }), el('path', { d: 'M-70 -19H58L80 0L58 19H-70Z', 'stroke-width': 3, style: 'fill: var(--accent)' }));
  exitWord.append(el('text', { x: -4, y: 7, 'text-anchor': 'middle', style: 'fill: var(--sheet); stroke: none; font-family: var(--title); font-size: 18px' }, [word]));
  const exitG = el('g', { class: 'base-exit', 'data-exit-base': '1' });
  exitG.append(exit.open, exitWord);
  ink.append(exitG);

  const labels: Label[] = info.stations.map((st) => makeLabel(st.id, st.x, st.y + LABEL_DY[st.id], labelText(st.id), labelSub(st.id)));
  const tunel = makeLabel('tunel', info.hole.x, info.hole.y + TUNEL_DY, t('screens.base.station.tunel').toLocaleUpperCase('pl-PL'));
  tunel.shown = false;
  tunel.g.style.display = 'none';
  labels.push(tunel);
  const labelLayer = el('g', { class: 'base-labels' });
  for (const l of labels) labelLayer.append(l.g);
  // the pointer: an arrow of red paper over the one thing worth doing now (world/errand.ts)
  const pointer = el('g', { class: 'base-pointer' }, [el('path', { d: 'M-8 -34H8V-17H18L0 0L-18 -17H-8Z', 'stroke-width': 3, 'stroke-linejoin': 'round', style: 'fill: var(--accent); stroke: var(--ink)' })]);
  let target: Vec | null = null;
  let looked = -1;
  let pointed = '';
  labelLayer.append(pointer, folk.words);
  // the labels are margin notes written over the page: they hang above the figures (the hero must not cover a clerk's label),
  // in a group beside the world layer that drawPage clears again when the next page is drawn (S28c)
  const worldLayer = layer.ownerDocument.getElementById('world');
  if (worldLayer) worldLayer.after(labelLayer);
  else ink.append(labelLayer);
  let lastZoom = -1;
  const place = (): void => {
    const z = viewZoom();
    if (z === lastZoom) return;
    lastZoom = z;
    for (const l of labels) placeLabel(l, z);
  };
  place();

  let headerG: SVGGElement | null = null;
  const showHeader = (header: PageHeader): void => {
    headerG?.remove();
    headerG = drawBaseHeader(page, header);
    ink.append(headerG);
  };
  if (opts.header) showHeader(opts.header);

  // the stations draw themselves in when the page is first shown
  drawIn(props, 500);
  drawIn(stations, 700);

  return {
    ink,
    frame(s, now) {
      place();
      folk.frame(now, s.player);
      if (s.phase === 'base' && Math.abs(now - looked) >= 0.3) {
        looked = now;
        const { to } = errandOf(s);
        const st = info.stations.find((q) => q.id === to);
        target = st ? { x: st.x - (st.id === 'paczkomat' ? 9 : 0), y: st.y + (st.id === 'paczkomat' ? -53 : STATION_BOX[st.id].y0 - 3) } : { x: page.w - 108, y: page.h - 248 };
        for (const l of labels) {
          const fresh = s.unseen?.some((f) => f === l.id) === true;
          if (fresh === l.fresh) continue;
          l.fresh = fresh;
          placeLabel(l, lastZoom);
        }
      }
      if (target) {
        // it hops in four held poses, moved here and not by a style sheet (a style's animation would lift it onto a layer of its own)
        const hop = [0, 7, 11, 7][Math.floor(now * 7) % 4] ?? 0;
        const at = `translate(${n2(target.x)} ${n2(target.y - hop)})`;
        if (at !== pointed) pointer.setAttribute('transform', (pointed = at));
      }
      // the Tunel label hangs under the hole while one is open on the base (the way back into the held run)
      const hole = s.phase === 'base' ? s.tunnel : undefined;
      if (hole) {
        if (tunel.x !== hole.x || tunel.y !== hole.y + TUNEL_DY) {
          tunel.x = hole.x;
          tunel.y = hole.y + TUNEL_DY;
          placeLabel(tunel, lastZoom);
        }
      }
      if ((hole !== undefined) !== tunel.shown) {
        tunel.shown = hole !== undefined;
        tunel.g.style.display = tunel.shown ? '' : 'none';
      }
    },
  };
}
