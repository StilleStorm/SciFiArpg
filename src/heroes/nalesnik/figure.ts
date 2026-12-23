/**
 * The Nalesnik's drawing and his motion, on the rig of ART-1: a pancake asteroid that considers itself a dwarf planet. At rest it
 * lies in three-quarter view (1 : 0.55), face to the reader, one edge folded over like a crepe, its flag on top and its pebble on a
 * dotted orbit. Walking, it stands up and rolls on its edge; stopping, it settles like a coin. The auto-attack is the flip.
 */
import { createRng } from '../../core/rng';
import { el, n2 } from '../../render/svg';
import type { Zone } from '../../entities/types';
import { circlePath, dyed, hide, setPart, type BuildExtras, type FigureDef, type HeroFigure, type PartName, type Parts, type Walker } from '../figureKit';
import { ZMIANA_BEND } from './numbers';
import { attackWeight, clamp01, FLIP_MS, HOP, keyframes, neutralPose, SLAP_AT_MS, SLAP_DRAW_MS, SLAP_ERASE_MS, SLAP_HOLD_MS, type HeroPose } from '../poseKit';

/** The ground under the disc, figure units; the disc lying (half axes RX, RY about y = LIE_Y) and standing on its edge (WHEEL_RX, RX). */
const FEET = 21;
const RX = 23;
const RY = 12.6;
const LIE_Y = FEET - RY;
const WHEEL_RX = 8;
const WHEEL_Y = FEET - RX;

/** Built in code (buildPancake): the rig has no legs to move, so its two leg paths draw nothing. */
export const figureDef: FigureDef = {
  scale: 1.1,
  body: [],
  hatch: [],
  circles: [],
  legs: [
    ['M0 0', 'M0 0'],
    ['M0 0', 'M0 0'],
  ],
  rig: {
    feet: FEET,
    span: [-8, 8],
    hips: [
      [-5, FEET - 2],
      [5, FEET - 2],
    ],
    gait: 'stalk',
    tick: [19, -8],
  },
};

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  // the disc turns over about its horizontal axis (vertical scale -1 -> 1) while it hops 12 units toward the enemy
  const p = clamp01(t / FLIP_MS);
  pose.flip = -Math.cos(Math.PI * p);
  pose.lurch = HOP * keyframes(p, [[0, 0], [0.45, 1], [1, 0]]);
  const w = attackWeight(t, FLIP_MS);
  pose.lean = w.lean;
  pose.squashX = w.squashX;
  pose.squashY = w.squashY;
  pose.draw = clamp01((t - SLAP_AT_MS) / SLAP_DRAW_MS);
  pose.erase = clamp01((t - SLAP_AT_MS - SLAP_DRAW_MS - SLAP_HOLD_MS) / SLAP_ERASE_MS);
  return pose;
}

// ---------- the pancake (Nalesnik) ----------

/** The dotted orbit of the pebble (an ellipse about the disc). */
const ORBIT_RX = 31;
const ORBIT_RY = 18.5;
/** Degrees the craters turn per world unit rolled, shown in held steps of ROLL_STEP degrees. */
const ROLL_DEG_PER_UNIT = 2;
const ROLL_STEP = 30;
/** Rounded up (the quirk) the lying disc is drawn fuller, toward a circle; puffed up (the fidget) a little of the same. */
const ROUND = [1.05, 1.28] as const;
const PUFF = [0.03, 0.16] as const;
/** Stopping, it settles like a coin: degrees of the lying disc in three held poses of SETTLE_MS. */
const SETTLE: readonly number[] = [8, -4, 0];
const SETTLE_MS = 100;
/** Pens of what is drawn here, over the contour pen of the figure (render/heroFigures.ts: 2.4): detail 1.3, the orbit's dots 1.25. */
const DETAIL_RATIO = 1.3 / 2.4;
const RING_RATIO = 1.25 / 2.4;
/** The craters of the rolling disc sit in a group squashed edge-on, so their pen does not scale with it (css px). */
const WHEEL_DETAIL_W = 1.3;
const PAPER = 'var(--paper)';
/** Batter and where the pan was hotter. */
const BATTER = '#e2ab69';
const BAKED = '#b87843';
/** The cream cut edge, as on every figure. */
const EDGE = 8;

/** A crater: an ellipse open at the lit upper left. */
const crater = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${n2(cx - rx * 0.62)} ${n2(cy - ry * 0.78)}A${rx} ${ry} 0 1 1 ${n2(cx - rx * 0.93)} ${n2(cy - ry * 0.36)}`;

/** What `buildPancake` makes and `patchPancake` moves, and what was last written. */
interface Own {
  lie: SVGGElement;
  wheel: SVGGElement;
  flag: SVGGElement;
  orbit: SVGGElement;
  /** Where the stain goes in each view: above the paper, under the ink. */
  lieInk: SVGElement;
  wheelInk: SVGElement;
  rolling: boolean | null;
  turnMs: number;
  puff: number;
  flinch: boolean;
  flagSig: string;
}
const own = new WeakMap<SVGGElement, Own>();

/**
 * Draws the pancake into the rig's torso: the dotted orbit with its pebble behind; the lying disc (`disc`: paper, the folded edge
 * hatched, the rim open at the lit side, three craters, the face); the same disc standing on its edge (hidden until it rolls: a
 * narrow ellipse with its hatched edge and the craters in `pores`, which turn); the flag on top.
 */
function buildPancake(inner: SVGGElement, named: Partial<Record<PartName, SVGGElement>>): void {
  const host = named.torso ?? inner;
  const pen = Number(inner.getAttribute('stroke-width')) || 1.9;
  const detailW = n2(pen * DETAIL_RATIO);

  const pebble = el('g', { 'data-part': 'pebble' }, [el('path', { d: 'M-2.4 0.2Q-2.2-2.2 0.2-2.3Q2.6-2 2.4 0.4Q2 2.4-0.2 2.3Q-2.4 2.2-2.4 0.2Z', ...dyed('#b9a6cf'), stroke: 'var(--ink)', 'stroke-width': detailW })]);
  named.pebble = pebble;
  const orbit = el('g', { transform: `translate(0 ${LIE_Y})` }, [
    el('ellipse', { cx: 0, cy: 0, rx: ORBIT_RX, ry: ORBIT_RY, fill: 'none', 'stroke-width': n2(pen * RING_RATIO), 'stroke-dasharray': '0.1 5', 'stroke-linecap': 'round' }),
    pebble,
  ]);

  // lying: the outline runs round the disc and straight along the fold at the lower right; the flap lies inside it, in shade
  const lieInk = el('path', { d: 'M21.61-4.31Q8.4-1.2 11.5 10.91Z', fill: 'url(#hatch)', stroke: 'none' });
  const lie = el('g', { 'data-part': 'disc', transform: `translate(0 ${LIE_Y})` }, [
    el('path', { d: `M11.5 10.91A${RX} ${RY} 0 1 1 21.61-4.31Z`, ...dyed(BATTER), stroke: 'var(--sheet)', 'stroke-width': EDGE, 'paint-order': 'stroke' }),
    // baked darker toward the rim; the flap shows its other side
    el('path', { d: 'M21.61-4.31Q8.4-1.2 11.5 10.91Z', ...dyed('#f6dcae') }),
    el('path', { d: crater(-13.8, -2.2, 4.2, 2.3) + crater(12.6, -8, 2.8, 1.5) + crater(-6.4, 7, 3.6, 2), ...dyed(BAKED) }),
    lieInk,
    el('path', { d: `M-19.29-6.86A${RX} ${RY} 0 0 1 21.61-4.31L11.5 10.91A${RX} ${RY} 0 0 1-20.85-5.33` }),
    // the flap's edge and three craters
    el('path', { d: `M21.61-4.31Q8.4-1.2 11.5 10.91${crater(-13.8, -2.2, 4.2, 2.3)}${crater(12.6, -8, 2.8, 1.5)}${crater(-6.4, 7, 3.6, 2)}`, 'stroke-width': detailW }),
    // the eyes: paper, the pupils against the side it faces
    el('path', { d: circlePath(-2.6, -1.5, 2.8) + circlePath(6.1, -2, 2.4), fill: PAPER, 'stroke-width': detailW }),
    // in the contour pen, as the one brow of every hero is: a brow held high, a small satisfied mouth, the pupils
    el('path', { d: 'M-6-5.8Q-2.9-7.6 0.1-6M0.2 4H3.9L5.5 2.7M-0.9-1.4h.01M7.3-1.9h.01' }),
  ]);
  named.disc = lie;

  // rolling: the face of the disc as a narrow ellipse, its edge beside it on the shaded right; the craters keep to the rim
  const pores = el('g', { 'data-part': 'pores' }, [
    el('path', { d: circlePath(-11, -14, 3.2) + circlePath(15, -8, 2.6) + circlePath(-5, 17, 3), 'stroke-width': WHEEL_DETAIL_W, 'vector-effect': 'non-scaling-stroke' }),
  ]);
  named.pores = pores;
  const wheelInk = el('path', { d: `M0-${RX}H3A${WHEEL_RX} ${RX} 0 0 1 3 ${RX}H0A${WHEEL_RX} ${RX} 0 0 0 0-${RX}Z`, fill: 'url(#hatch)', stroke: 'none' });
  const wheel = el('g', { transform: `translate(0 ${WHEEL_Y})` }, [
    el('path', { d: `M0-${RX}H3A${WHEEL_RX} ${RX} 0 0 1 3 ${RX}H0A${WHEEL_RX} ${RX} 0 0 1 0-${RX}Z`, ...dyed(BATTER), stroke: 'var(--sheet)', 'stroke-width': EDGE, 'paint-order': 'stroke' }),
    wheelInk,
    el('path', { d: `M-5.56-16.54A${WHEEL_RX} ${RX} 0 0 1 0-${RX}H3A${WHEEL_RX} ${RX} 0 0 1 3 ${RX}H0A${WHEEL_RX} ${RX} 0 0 1-6.3-14.16` }),
    el('path', { d: `M0-${RX}A${WHEEL_RX} ${RX} 0 0 1 0 ${RX}`, 'stroke-width': detailW }),
    el('g', { transform: `scale(${n2(WHEEL_RX / RX)} 1)` }, [pores]),
    // the face stays on the narrow disc and stays upright while the craters turn round it (without it two craters read as eyes)
    el('path', { d: circlePath(-2.6, -4.6, 2.3) + circlePath(3.2, -5, 1.9), fill: PAPER, 'stroke-width': detailW }),
    el('path', { d: 'M-5-8.8Q-2.6-10.4-0.2-9M-1.4 3.6H1.8L3.2 2.4M-1.5-4.5h.01M4.1-4.9h.01' }),
  ]);
  hide(wheel, true);

  // the flag: the pole in the detail pen out of a small mound, the pennant in the contour pen
  const flag = el('g', { transform: `translate(3 ${n2(LIE_Y - 9.6)})` }, [
    el('path', { d: 'M0 0V-30M-2.4 0.5Q0-1.2 2.4 0.5', 'stroke-width': detailW }),
    el('path', { d: 'M0-29.6L11.6-26.4L0-23.4Z', ...dyed('#d8679f'), stroke: 'var(--ink)' }),
  ]);

  const wash = host.firstElementChild;
  host.append(orbit, lie, wheel, flag);
  if (wash) lie.insertBefore(wash, lieInk);
  own.set(inner, { lie, wheel, flag, orbit, lieInk, wheelInk, rolling: null, turnMs: -1e9, puff: 0, flinch: false, flagSig: '' });
}

/**
 * Every frame. Walking, the disc stands on its edge and its craters turn with the distance rolled, in held steps; standing (or in
 * an attack) it lies face to the reader, and for three poses after a stop it rocks like a coin coming to rest. The flip of the
 * auto-attack turns the lying disc over; the quirk and the fidget draw it fuller. The pebble goes round all the time.
 * Attributes are written when a pose changes (and while the flip turns).
 */
function patchPancake(e: Walker, p: Parts, timeMs: number): void {
  const st = own.get(p.inner);
  if (!st) return;
  const k = p.pancake;
  if (e.x !== undefined && e.y !== undefined) {
    if (k.px !== null && k.py !== null) {
      const d = Math.hypot(e.x - k.px, e.y - k.py);
      if (d < 40) k.roll = (k.roll + d * ROLL_DEG_PER_UNIT) % 360;
    }
    k.px = e.x;
    k.py = e.y;
  }
  const rolling = e.moving && !p.posed;
  if (rolling !== st.rolling) {
    // the first frame of a figure is not a stop
    if (st.rolling !== null && !p.posed) st.turnMs = timeMs;
    st.rolling = rolling;
    hide(st.lie, rolling);
    hide(st.wheel, !rolling);
    st.orbit.setAttribute('transform', `translate(0 ${rolling ? WHEEL_Y + 3 : LIE_Y})`);
  }
  const a = Math.round(timeMs / 1100 / 0.15) * 0.15;
  setPart(p, 'pebble', p.named.pebble, `translate(${n2(Math.cos(a) * ORBIT_RX)} ${n2(Math.sin(a) * ORBIT_RY)})`);
  if (rolling) {
    setPart(p, 'pores', p.named.pores, `rotate(${Math.round(k.roll / ROLL_STEP) * ROLL_STEP})`);
    const tf = `translate(-1 ${WHEEL_Y - 9}) rotate(-16)`;
    if (st.flagSig !== tf) {
      st.flagSig = tf;
      st.flag.setAttribute('transform', tf);
    }
    return;
  }
  const rock = st.flinch ? -10 : p.posed ? 0 : (SETTLE[Math.floor((timeMs - st.turnMs) / SETTLE_MS)] ?? 0);
  const fx = e.round ? ROUND[0] : 1 + PUFF[0] * st.puff;
  const fy = (e.round ? ROUND[1] : 1 + PUFF[1] * st.puff) * (k.flip < 0 ? Math.min(k.flip, -0.02) : Math.max(k.flip, 0.02));
  setPart(p, 'disc', p.named.disc, `translate(0 ${LIE_Y})${rock === 0 ? '' : ` rotate(${rock})`}${fx === 1 && fy === 1 ? '' : ` scale(${n2(fx)} ${n2(fy)})`}`);
  // the flag stands on the upper face of the disc and rocks with it
  const tf = `${rock === 0 ? '' : `rotate(${rock} 0 ${LIE_Y}) `}translate(3 ${n2(LIE_Y - 9.6 * Math.abs(fy))})`;
  if (st.flagSig !== tf) {
    st.flagSig = tf;
    st.flag.setAttribute('transform', tf);
  }
}

/** The fidget: it puffs itself up toward a sphere, holds, and lets go. */
const PUFF_POSES: readonly number[] = [0.5, 1, 1, 1, 1, 0.5];
function fidgetPose(p: Parts, k: number): number {
  const st = own.get(p.inner);
  if (st) st.puff = PUFF_POSES[k] ?? 0;
  return 0;
}

/** A blow tips the lying disc back for the one held pose of the recoil. */
function flinch(p: Parts, on: boolean): void {
  const st = own.get(p.inner);
  if (st) st.flinch = on;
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
  // in the disc's own frame (buildPancake moves it into the disc); the stain's own seeded drift carries it down, over the lower rim only
  wash: { cx: 3, cy: -4, r: 11, seed: 0x4805 },
  hue: 'ochre',
  attackMs: 220,
  stroke: 'slap',
  pose,
  build: (inner, named): BuildExtras => {
    buildPancake(inner, named);
    return {};
  },
  drive: ({ p, pose }) => {
    p.pancake.flip = pose.flip;
  },
  fidget: { poses: PUFF_POSES.length, pose: fidgetPose },
  flinch,
  patch: patchPancake,
  zoneParts,
};
