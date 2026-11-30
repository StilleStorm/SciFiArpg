/** The Nalesnik's drawing (a flat asteroid, built in code) and his auto-attack animation: the flip with the ink slap. */
import { createRng } from '../../core/rng';
import { blobPoints, el, n2, smoothClosed } from '../../render/svg';
import type { Zone } from '../../entities/types';
import { circlePath, setPart, type BuildExtras, type FigureDef, type HeroFigure, type PartName, type Parts, type Walker } from '../figureKit';
import { ZMIANA_BEND } from './numbers';
import { clamp01, FLIP_MS, HOP, keyframes, neutralPose, SLAP_AT_MS, SLAP_DRAW_MS, SLAP_ERASE_MS, SLAP_HOLD_MS, type HeroPose } from '../poseKit';

/** a flat asteroid with a pending application: the drawing is built by buildPancake (the disc, its craters, the flag, the orbit) */
export const figureDef: FigureDef = {
  scale: 1.1,
  body: [],
  hatch: [],
  circles: [],
  // two marks on the ground under the disc; they swap while it rolls
  legs: [
    ['M-9 25H-3M3 25H9', 'M-9 25H-3M3 25H9'],
    ['M-12 25H-6M6 25H12', 'M-12 25H-6M6 25H12'],
  ],
};

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  // the disc turns over about its horizontal axis (vertical scale -1 -> 1) while it hops 12 units toward the enemy
  const p = clamp01(t / FLIP_MS);
  pose.flip = -Math.cos(Math.PI * p);
  pose.lurch = HOP * keyframes(p, [[0, 0], [0.45, 1], [1, 0]]);
  pose.draw = clamp01((t - SLAP_AT_MS) / SLAP_DRAW_MS);
  pose.erase = clamp01((t - SLAP_AT_MS - SLAP_DRAW_MS - SLAP_HOLD_MS) / SLAP_ERASE_MS);
  return pose;
}

// ---------- the pancake (Nalesnik) ----------

/** Radius of the disc in figure units, of the dotted orbit (an ellipse), and the pores in the disc. */
const DISC_R = 20;
const ORBIT_RX = 31;
const ORBIT_RY = 24;
/** Degrees the craters turn per world unit rolled (the disc is about 29 units across the page: 1 / 29 rad). */
const ROLL_DEG_PER_UNIT = 2;
/** Edge-on while rolling. */
const EDGE_ON = 0.35;
/** Rounded up (the quirk): the craters grow, the rim thickens. */
const ROUND_PORES = 1.3;
const ROUND_DISC = 1.08;
/**
 * Line weights of the disc in css px: the disc is squashed edge-on while it rolls, so its strokes do not scale with it
 * (vector-effect), and the rim stays one pen whether flat, rolling or rounded (L1 H2).
 */
const RIM_W = 2.2;
const RIM_W_ROUND = 2.5;
const DISC_DETAIL_W = 1.3;
const FLAT = { 'vector-effect': 'non-scaling-stroke' } as const;

const polar = (deg: number, r: number): string => `${n2(Math.cos((deg * Math.PI) / 180) * r)} ${n2(Math.sin((deg * Math.PI) / 180) * r)}`;

/**
 * Draws the pancake into `inner` and records its moving parts in `named`: a dotted orbit ring with a pebble, a small flag
 * planted at the top, and the disc (a rim, a folded lip at the lower right, hatching) with a sub-group of craters that turns
 * when it rolls. Returns the rim stroke. The craters are seeded: 8 small irregular circles that never touch.
 */
function buildPancake(inner: SVGGElement, named: Partial<Record<PartName, SVGGElement>>): SVGPathElement {
  const rng = createRng(0x4805).fork('pancake');
  inner.append(el('ellipse', { cx: 0, cy: 0, rx: ORBIT_RX, ry: ORBIT_RY, 'stroke-dasharray': '1.5 3.2', fill: 'none', 'stroke-width': 1.05 }));
  const pebble = el('g', { 'data-part': 'pebble' }, [el('path', { d: circlePath(0, 0, 2.6) }), el('path', { d: 'M-1 -0.6Q0 -1.4 1 -0.4', 'stroke-width': 1 })]);
  named.pebble = pebble;
  inner.append(pebble);
  // the planted flag: a pole from the rim of the disc, a hatched pennant
  inner.append(
    el('path', { d: `M0 ${-DISC_R + 1}V-41` }),
    el('path', { d: 'M0-41L12-37L0-33', 'stroke-linejoin': 'round' }),
    el('path', { d: 'M0-40.2L10.5-37L0-34', fill: 'url(#hatch)', stroke: 'none' }),
  );
  const disc = el('g', { 'data-part': 'disc' });
  // the folded edge: the lip curls over at the lower right, two arcs with hatching between
  disc.append(el('path', { d: `M${polar(105, DISC_R)}A${DISC_R} ${DISC_R} 0 0 0 ${polar(15, DISC_R)}L${polar(25, DISC_R - 4)}A${DISC_R - 4} ${DISC_R - 4} 0 0 1 ${polar(95, DISC_R - 4)}Z`, fill: 'url(#hatch)', stroke: 'none' }));
  const rim = el('path', { d: smoothClosed(blobPoints(rng, 0, 0, DISC_R, 14, 0.025)), 'stroke-width': RIM_W, ...FLAT });
  disc.append(rim);
  disc.append(el('path', { d: `M${polar(95, DISC_R - 4)}A${DISC_R - 4} ${DISC_R - 4} 0 0 0 ${polar(25, DISC_R - 4)}M${polar(112, DISC_R - 2)}l-3.5 -1.5M${polar(8, DISC_R - 2)}l1.6 -3.8`, 'stroke-width': DISC_DETAIL_W, ...FLAT }));
  const pores = el('g', { 'data-part': 'pores' });
  const placed: { x: number; y: number; r: number }[] = [];
  for (let tries = 0; placed.length < 8 && tries < 200; tries++) {
    const a = rng.range(0, Math.PI * 2);
    const d = Math.sqrt(rng.range(0, 1)) * (DISC_R - 7.5);
    const r = rng.range(1.5, 3.3);
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r + 2.2)) continue;
    placed.push({ x, y, r });
  }
  for (const q of placed) {
    pores.append(el('path', { d: smoothClosed(blobPoints(rng, q.x, q.y, q.r, 7, 0.28)), 'stroke-width': DISC_DETAIL_W, ...FLAT }));
    pores.append(el('path', { d: `M${n2(q.x - q.r * 0.5)} ${n2(q.y + q.r * 0.2)}Q${n2(q.x)} ${n2(q.y + q.r * 0.6)} ${n2(q.x + q.r * 0.5)} ${n2(q.y + q.r * 0.1)}`, 'stroke-width': 1.25, ...FLAT }));
  }
  named.pores = pores;
  disc.append(pores);
  named.disc = disc;
  inner.append(disc);
  return rim;
}

/**
 * The pancake rolls on its edge while it walks: the disc is drawn edge-on (horizontal scale 0.35) and the craters turn in
 * proportion to the distance walked; standing it lies flat, the full disc. The flip of the auto-attack scales it vertically
 * (-1 .. 1), the quirk draws it rounder (craters larger, rim thicker). The orbit pebble goes round all the time.
 */
function patchPancake(e: Walker, p: Parts, timeMs: number): void {
  const st = p.pancake;
  const dt = Math.min(100, Math.max(0, timeMs - st.lastMs));
  st.lastMs = timeMs;
  const want = e.moving ? EDGE_ON : 1;
  st.squash = Math.abs(want - st.squash) < 0.01 ? want : st.squash + (want - st.squash) * Math.min(1, dt / 70);
  if (e.x !== undefined && e.y !== undefined) {
    if (st.px !== null && st.py !== null) {
      const d = Math.hypot(e.x - st.px, e.y - st.py);
      if (d < 40) st.roll = (st.roll + d * ROLL_DEG_PER_UNIT) % 360;
    }
    st.px = e.x;
    st.py = e.y;
  }
  const sy = st.flip < 0 ? Math.min(st.flip, -0.02) : Math.max(st.flip, 0.02);
  const fuller = e.round ? ROUND_DISC : 1;
  setPart(p, 'disc', p.named.disc, `scale(${n2(st.squash * fuller)} ${n2(sy * fuller)})`);
  const k = e.round ? ROUND_PORES : 1;
  setPart(p, 'pores', p.named.pores, `rotate(${n2(Math.round(st.roll * 2) / 2)}) scale(${k})`);
  const round = e.round === true;
  if (p.rim && p.sig.rim !== String(round)) {
    p.sig.rim = String(round);
    p.rim.setAttribute('stroke-width', String(round ? RIM_W_ROUND : RIM_W));
  }
  const a = Math.round(timeMs / 1100 / 0.15) * 0.15;
  setPart(p, 'pebble', p.named.pebble, `translate(${n2(Math.cos(a) * ORBIT_RX)} ${n2(Math.sin(a) * ORBIT_RY)})`);
}

const f1 = (v: number): string => String(Math.round(v * 10) / 10);

/**
 * The things his skills leave on the page (S21), as strokes in the zone's own frame. The ring of debris (Pierscien): two dotted circles
 * and a scatter of pebbles between them. A crater (Upadek § 3, Zderzenie): a lipped, uneven rim with a dotted inner ring and ticks of
 * thrown earth. The curve (Zmiana orbity): a dotted arc from the centre to the point along the zone's angle, with an arrowhead.
 */
export function zoneParts(z: Zone): readonly string[] | null {
  if (z.variant === 'pierscien') {
    const inner = z.acc ?? z.r - 30;
    const mid = (inner + z.r) / 2;
    const rng = createRng(z.id * 5113);
    const pebbles: string[] = [];
    for (let i = 0; i < 18; i++) {
      const a = ((i + rng.range(-0.3, 0.3)) / 18) * Math.PI * 2;
      const d = mid + rng.range(-(z.r - inner) * 0.3, (z.r - inner) * 0.3);
      pebbles.push(circlePath(Math.cos(a) * d, Math.sin(a) * d, rng.range(1.3, 2.6)));
    }
    return [`~${circlePath(0, 0, inner)}`, `~${circlePath(0, 0, z.r)}`, pebbles.join('')];
  }
  if (z.variant === 'krater') {
    const rng = createRng(z.id * 3203);
    const phase = rng.range(0, 6);
    const rim = (k: number): string => {
      let d = '';
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const r = z.r * k * (1 + 0.06 * Math.sin(3 * a + phase) + 0.04 * Math.sin(5 * a + phase * 2));
        d += `${i === 0 ? 'M' : 'L'}${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)}`;
      }
      return `${d}Z`;
    };
    let ticks = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rng.range(-0.1, 0.1);
      ticks += `M${f1(Math.cos(a) * z.r * 1.05)} ${f1(Math.sin(a) * z.r * 1.05)}L${f1(Math.cos(a) * z.r * 1.2)} ${f1(Math.sin(a) * z.r * 1.2)}`;
    }
    return [rim(1), `~${rim(0.85)}`, `~${circlePath(0, 0, z.r * 0.5)}`, ticks]; // the inner rim dotted: the double rim read heavy at r 100 (S28)
  }
  if (z.variant === 'luk') {
    const a = z.angle ?? 0;
    const ux = Math.cos(a);
    const uy = Math.sin(a);
    const len = z.r;
    const cx = ux * len * 0.5 - uy * len * ZMIANA_BEND;
    const cy = uy * len * 0.5 + ux * len * ZMIANA_BEND;
    const ex = ux * len;
    const ey = uy * len;
    // the tangent at the end runs from the control point to the end; two short strokes make the head
    const tl = Math.hypot(ex - cx, ey - cy) || 1;
    const tx = (ex - cx) / tl;
    const ty = (ey - cy) / tl;
    const head = (turn: number): string => `M${f1(ex)} ${f1(ey)}L${f1(ex - (tx * Math.cos(turn) - ty * Math.sin(turn)) * 12)} ${f1(ey - (tx * Math.sin(turn) + ty * Math.cos(turn)) * 12)}`;
    return [`~M0 0Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}`, head(0.5) + head(-0.5), circlePath(0, 0, 3)];
  }
  return null;
}

export const figure: HeroFigure = {
  def: figureDef,
  wash: { cx: 0, cy: 1, r: 22, seed: 0x4805 },
  hue: 'ochre',
  attackMs: 220,
  stroke: 'slap',
  pose,
  build: (inner, named): BuildExtras => ({ rim: buildPancake(inner, named) }),
  drive: ({ p, pose }) => {
    p.pancake.flip = pose.flip;
  },
  patch: patchPancake,
  zoneParts,
};
