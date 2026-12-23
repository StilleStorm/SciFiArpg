/**
 * Cut paper in held poses (DESIGN 3.2): what a skill leaves on the page is a few flat pieces cut with scissors, thick contour, cream
 * edge, moved by hand from pose to pose like a stop-motion film. This file has the scissors (pure path strings) and the player.
 *
 * A drawing is a list of poses of 40 to 110 ms. The player swaps `d` when the pose changes and touches nothing in between: no style
 * animation, no opacity, no filter, so the phone paints one small area a dozen times a second and makes no layer for it.
 */
import { createRng } from '../core/rng';
import { el, n2 } from './svg';
import { tween } from './tween';

// ---------- the scissors (pure) ----------

export type Pt = readonly [number, number];
export const TAU = Math.PI * 2;

/** The point at distance `r` and angle `a` from (cx, cy). */
export const polar = (r: number, a: number, cx = 0, cy = 0): Pt => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];

const r1 = (n: number): string => String(Math.round(n * 10) / 10);

/** A closed piece through the points, straight cuts only. */
export function cut(pts: readonly Pt[]): string {
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${r1(x)} ${r1(y)}`).join('') + 'Z';
}
/** An open pen line through the points. */
export function pen(pts: readonly Pt[]): string {
  return pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${r1(x)} ${r1(y)}`).join('');
}

/** Turn, scale and move a piece: `k` the size, `a` the turn, then to (x, y); `sy` -1 mirrors it top to bottom first. */
export function put(pts: readonly Pt[], x: number, y: number, a = 0, k = 1, sy = 1): Pt[] {
  const c = Math.cos(a) * k;
  const s = Math.sin(a) * k;
  return pts.map(([px, py]) => [x + px * c - py * sy * s, y + px * s + py * sy * c]);
}

/** A disc as scissors leave it: straight snips, never quite round. */
export function disc(r: number, cx = 0, cy = 0, n = 13, turn = 0, uneven = 0.035): Pt[] {
  const rng = createRng(n * 977 + Math.round(r));
  return Array.from({ length: n }, (_, i) => polar(r * (1 + rng.range(-uneven, uneven)), turn + (i / n) * TAU, cx, cy));
}

/** A ring: the hole is cut the other way round, so it stays a hole. */
export function ring(r0: number, r1_: number, n = 16, turn = 0): string {
  return cut(disc(r1_, 0, 0, n, turn)) + cut(disc(r0, 0, 0, n, turn, 0.02).reverse());
}

/** A piece of a ring from angle a0 to a1. */
export function arcPiece(r0: number, r1_: number, a0: number, a1: number, n = 5): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) out.push(polar(r1_, a0 + ((a1 - a0) * i) / n));
  for (let i = n; i >= 0; i--) out.push(polar(r0, a0 + ((a1 - a0) * i) / n));
  return out;
}

/** `n` equal pieces of a ring, each `share` of its place. */
export function arcs(r0: number, r1_: number, n: number, share: number, turn = 0, steps = 3): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    d += cut(arcPiece(r0, r1_, a, a + (TAU / n) * share, steps));
  }
  return d;
}

/** A curved blade from (r0, a) sweeping by `sweep` out to a tip at r1; `w` is how wide it is at the root, radians. */
export function blade(r0: number, r1_: number, a: number, sweep: number, w: number, n = 4): Pt[] {
  const lead: Pt[] = [];
  const trail: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const r = r0 + (r1_ - r0) * Math.pow(t, 0.8);
    lead.push(polar(r, a + sweep * t + w * (1 - t) * 0.5));
    trail.push(polar(r * (1 - 0.12 * t * (1 - t)), a + sweep * t - w * (1 - t) * 0.5));
  }
  return [...lead, ...trail.reverse().slice(1)];
}
export function blades(r0: number, r1_: number, n: number, sweep: number, w: number, turn: number): string {
  let d = '';
  for (let i = 0; i < n; i++) d += cut(blade(r0, r1_, turn + (i / n) * TAU, sweep, w));
  return d;
}

/** A star of `n` points between two radii, uneven like a torn poster of the word "BUM". */
export function star(r0: number, r1_: number, n: number, turn = 0, seed = 1, cx = 0, cy = 0): Pt[] {
  const rng = createRng(seed * 7919 + n);
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    out.push(polar(r1_ * rng.range(0.82, 1), a + rng.range(-0.06, 0.06), cx, cy));
    out.push(polar(r0 * rng.range(0.94, 1.06), a + TAU / n / 2, cx, cy));
  }
  return out;
}

/** The pieces a star falls into: `n` shards lying between two radii. */
export function shards(r0: number, r1_: number, n: number, turn = 0, w = 0.2, cx = 0, cy = 0): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    d += cut([polar(r0, a - w, cx, cy), polar(r1_, a + w * 0.25, cx, cy), polar(r0 * 0.9, a + w, cx, cy)]);
  }
  return d;
}

/** A bank of round scallops: arcs between points on a circle, bulging out. */
export function scallops(r: number, n: number, bulge = 1.12, turn = 0, cx = 0, cy = 0, squash = 1): string {
  const chord = 2 * r * Math.sin(Math.PI / n);
  const lobe = r1((chord / 2) * bulge);
  let d = '';
  for (let i = 0; i <= n; i++) {
    const [x, y] = polar(r, turn + (i / n) * TAU, 0, 0);
    const p = `${r1(cx + x)} ${r1(cy + y * squash)}`;
    d += i === 0 ? `M${p}` : `A${lobe} ${lobe} 0 0 1 ${p}`;
  }
  return d + 'Z';
}

/** A round bubble as one closed path. */
export const bubble = (x: number, y: number, r: number): string => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 1 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 1 ${r1(-2 * r)} 0Z`;

/** A strip of paper along the points, `w(t)` wide (whole width) from one end to the other. */
export function strip(pts: readonly Pt[], w: number | ((t: number) => number)): Pt[] {
  const width = typeof w === 'number' ? (): number => w : w;
  const left: Pt[] = [];
  const right: Pt[] = [];
  const last = pts.length - 1;
  pts.forEach(([x, y], i) => {
    const a = pts[Math.max(0, i - 1)] ?? [x, y];
    const b = pts[Math.min(last, i + 1)] ?? [x, y];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / l;
    const ny = (b[0] - a[0]) / l;
    const h = width(last > 0 ? i / last : 0) / 2;
    left.push([x + nx * h, y + ny * h]);
    right.push([x - nx * h, y - ny * h]);
  });
  return [...left, ...right.reverse()];
}

/** A smear along x from x0 to a point at x1: its tail is torn into `teeth`, its head is blunt or sharp by `head` (0..1 of the width). */
export function smear(x0: number, x1: number, w0: number, w1: number, teeth = 4, head = 0.35, y = 0): Pt[] {
  const out: Pt[] = [];
  const len = x1 - x0;
  for (let i = 0; i <= teeth * 2; i++) {
    const t = i / (teeth * 2);
    out.push([x0 + (i % 2 === 0 ? 0 : Math.min(26, len * 0.2)) + (i % 4 === 0 ? 0 : 6), y + w0 / 2 - w0 * t]);
  }
  out.push([x1 - w1 * 0.6, y - w1 / 2], [x1, y - (w1 / 2) * head], [x1, y + (w1 / 2) * head], [x1 - w1 * 0.6, y + w1 / 2]);
  return out;
}

/** A fat road-sign arrow from (x0, y0) to (x1, y1). */
export function arrow(x0: number, y0: number, x1: number, y1: number, w: number, headW = w * 2.4, headL = headW * 0.62): Pt[] {
  const l = Math.hypot(x1 - x0, y1 - y0) || 1;
  const a = Math.atan2(y1 - y0, x1 - x0);
  const neck = Math.max(0, l - headL);
  return put([[0, -w / 2], [neck, -w / 2], [neck, -headW / 2], [l, 0], [neck, headW / 2], [neck, w / 2], [0, w / 2]], x0, y0, a);
}

/** The arguments' signs are written with absolute M L H V C Z only; this moves one to (x, y) at size `k`. */
export function moveSign(d: string, x: number, y: number, k: number): string {
  let out = '';
  for (const [, cmd = '', rest = ''] of d.matchAll(/([MLHVCZ])([^MLHVCZ]*)/g)) {
    const nums = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    out += cmd;
    if (cmd === 'H') out += nums.map((v) => r1(x + v * k)).join(' ');
    else if (cmd === 'V') out += nums.map((v) => r1(y + v * k)).join(' ');
    else out += nums.map((v, i) => r1((i % 2 === 0 ? x : y) + v * k)).join(' ');
  }
  return out;
}

// ---------- the sheets of a pose ----------

/**
 * What a piece is: `arg` paper in the colour of the argument, `shade` the same paper turned from the light, `sheet` cream paper, `ink`
 * black paper, `blank` thin cream paper through which the floor still shows, `pen` a drawn line, `mark` a thick drawn line (the signs).
 */
export type Stuff = 'arg' | 'shade' | 'sheet' | 'ink' | 'blank' | 'pen' | 'mark';
export type Piece = readonly [Stuff, string];
/** One held pose: pieces lying under the figures and pieces over them (over: short, or open shapes). */
export interface Pose {
  ms: number;
  under?: readonly Piece[];
  over?: readonly Piece[];
}

const SOLID: ReadonlySet<Stuff> = new Set<Stuff>(['arg', 'shade', 'sheet', 'ink']);
/** Pure: the outline the cream edge follows: every solid piece of a layer. */
export const edgeOf = (pieces: readonly Piece[]): string => pieces.filter(([s]) => SOLID.has(s)).map(([, d]) => d).join('');

/** Pure: the elements a drawing needs: one edge and the most pieces of any pose, for each layer it uses. */
export function nodesOf(poses: readonly Pose[]): number {
  const need = (at: 'under' | 'over'): number => {
    const most = Math.max(0, ...poses.map((p) => p[at]?.length ?? 0));
    return most === 0 ? 0 : most + 1;
  };
  return need('under') + need('over');
}

/** Pure: the pose shown `t` ms after the start, and `poses.length` once it is over. */
export function poseAt(poses: readonly Pose[], t: number): number {
  let end = 0;
  for (let i = 0; i < poses.length; i++) {
    end += poses[i]?.ms ?? 0;
    if (t < end) return i;
  }
  return poses.length;
}

export const lengthOf = (poses: readonly Pose[]): number => poses.reduce((n, p) => n + p.ms, 0);

// ---------- the player ----------

export interface Spot {
  x: number;
  y: number;
  /** Direction of an aimed drawing, radians: it is drawn along x and turned (and mirrored when it goes left, so that down stays down). */
  a?: number;
}
export interface Host {
  under: SVGGElement;
  over: SVGGElement;
}

/** Pure: the transform of a drawing at `at`. */
export function placed(at: Spot): string {
  const move = `translate(${n2(at.x)} ${n2(at.y)})`;
  if (at.a === undefined) return move;
  return `${move} rotate(${r1((at.a * 180) / Math.PI)})${Math.cos(at.a) < 0 ? ' scale(1 -1)' : ''}`;
}

/** The two layers a drawing uses, found from the fx layer: `#under` lies on the printed page, below every figure. */
export function hostOf(fx: SVGGElement): Host {
  const under = fx.ownerSVGElement?.querySelector<SVGGElement>('#under');
  return { under: under ?? fx, over: fx };
}

/** Pieces that lie still (a zone, the edge of an area): one group in the colour of `tone`. */
export function layPaper(pieces: readonly Piece[], tone: string): SVGGElement {
  return el('g', { class: tone ? `cut-paper ${tone}` : 'cut-paper' }, [el('path', { class: 'cp-edge', d: edgeOf(pieces) }), ...pieces.map(([s, d]) => el('path', { class: `cp-${s}`, d }))]);
}

interface Layer {
  g: SVGGElement;
  edge: SVGPathElement;
  pieces: SVGPathElement[];
}

function show(layer: Layer, pieces: readonly Piece[]): void {
  layer.edge.setAttribute('d', edgeOf(pieces));
  for (let i = layer.pieces.length; i < pieces.length; i++) {
    const node = el('path', {});
    layer.pieces.push(node);
    layer.g.append(node);
  }
  layer.pieces.forEach((node, i) => {
    const piece = pieces[i];
    const cls = piece ? `cp-${piece[0]}` : 'cp-pen';
    if (node.getAttribute('class') !== cls) node.setAttribute('class', cls);
    node.setAttribute('d', piece?.[1] ?? '');
  });
}

/**
 * Play the poses once at `at` in the colour of class `tone`. `at` may be a function: it is asked again at every change of pose (a drawing
 * that keeps to the hero moves with him in steps, like the rest of the film). Returns the way to take it off the page early.
 */
export function playPoses(host: Host, poses: readonly Pose[], at: Spot | (() => Spot), tone: string, opts: { delay?: number; done?: () => void } = {}): () => void {
  const layers: Partial<Record<'under' | 'over', Layer>> = {};
  let shown = -1;
  let where = '';
  const turnTo = (i: number): void => {
    if (i === shown) return;
    shown = i;
    const pose = poses[i];
    const to = placed(typeof at === 'function' ? at() : at);
    for (const side of ['under', 'over'] as const) {
      const pieces = pose?.[side];
      let layer = layers[side];
      if (!layer) {
        if (!pieces || pieces.length === 0) continue;
        const edge = el('path', { class: 'cp-edge' });
        layer = { g: el('g', { class: `cut-paper ${tone}`.trim(), transform: to }, [edge]), edge, pieces: [] };
        layers[side] = layer;
        // the over pieces go in under everything written there: numbers, balloons, notes and stamps
        if (side === 'over') host.over.prepend(layer.g);
        else host.under.append(layer.g);
      } else if (to !== where) layer.g.setAttribute('transform', to);
      show(layer, pieces ?? []);
    }
    where = to;
  };
  const clear = (): void => {
    layers.under?.g.remove();
    layers.over?.g.remove();
  };
  const total = lengthOf(poses);
  const delay = opts.delay ?? 0;
  if (delay <= 0) turnTo(0);
  const stop = tween(total, (p) => turnTo(Math.min(poses.length - 1, poseAt(poses, p * total))), {
    delay,
    done: () => {
      clear();
      opts.done?.();
    },
  });
  return () => {
    stop();
    clear();
  };
}
