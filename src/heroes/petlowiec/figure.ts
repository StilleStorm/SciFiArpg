/**
 * The Petlowiec's drawing and his motion (ART-2, on the rig of ART-1): a cosmonaut who arrived before departing, calm, slightly
 * doubled. The helmet is two fifths of his height, with an aerial; under it a stubby suit with one chest panel and a backpack. Two
 * eyes look out of the flat visor. The dashed arc behind the helmet is his echo: it hugs the helmet while he stands and hangs where
 * the helmet was one pose ago while he walks. He checks his wrist, then makes the same gesture again.
 */
import { el, n2 } from '../../render/svg';
import type { Zone } from '../../entities/types';
import { circlePath, hide, setPart, type BuildExtras, type DriveCtx, type FigureDef, type HeroFigure, type PartName, type Parts, type Walker } from '../figureKit';
import { attackWeight, clamp01, keyframes, neutralPose, type HeroPose } from '../poseKit';

/** Where each part turns, in figure units: the helmet at the neck ring, the near arm at its shoulder. */
const PIVOT = { neck: [1, -10], shoulder: [-4.4, -7.6] } as const;
const SUIT = '#ec94ba';
const TRIM = '#58b09f';
/** One pose of the low-gravity walk, ms. */
const POSE_MS = 130;

/** A stubby suit leg in a heavy boot, toe forward, as one line open at the hip: `x` the back edge, `y` the sole. */
const leg = (x: number, y: number): string =>
  `M${x} 7V${n2(y - 4.2)}L${n2(x - 0.6)} ${y}H${n2(x + 8)}Q${n2(x + 8)} ${n2(y - 3.4)} ${n2(x + 4.8)} ${n2(y - 4)}V7M${x} ${n2(y - 4.2)}H${n2(x + 4.8)}`;
const FAR_LEG = leg(2, 16.6);
const NEAR_LEG = leg(-5.8, 18);

/**
 * Three-quarter view toward +x, light from the upper left. The pack rides on his back (hatched below its lid only), the far arm
 * hangs in front, clear of it; the suit carries one panel with two dials and a belt.
 */
export const figureDef: FigureDef = {
  scale: 1.3,
  paper: [`M-14.4-10.8H-6L8.4-10.6Q10.8-8.6 10.6-2L9.4 8.4H-7.6V3.4H-14.4ZM9.6-8.8Q14.6-7.8 16-3L12.2 0L10-2.6Z${circlePath(14.4, -0.6, 2.3)}`],
  // a rose suit, a sea-green pack and gloves
  dyes: [
    ['M-7.6-10.8L8.4-10.6Q10.8-8.6 10.6-2L9.4 8.4H-7.6ZM9.6-8.8Q14.6-7.8 16-3L12.2 0L10-2.6Z', SUIT],
    [`M-14.4-10.8H-7.6V3.4H-14.4Z${circlePath(14.4, -0.6, 2.3)}`, TRIM],
    ['M-0.4-7H8.6V-0.8H-0.4Z', '#fbf4e1'],
  ],
  legDye: ['#c96493', SUIT],
  body: [
    // the pack, open at its lit corner, its lower back corner overshot; the suit; the far sleeve and its glove
    'M-12.2-10.8H-7.6M-7.6 3.4H-15.1M-14.4 4.1V-8.6M8.4-10.4Q10.8-8.6 10.6-2L9.4 8.4H-7.6V3.4' +
      `M9.8-8.6Q14.2-7.6 15.8-3M10.4-3Q11.2-1.6 12.1-0.6${circlePath(14.4, -0.6, 2.3)}`,
  ],
  detail: [
    // where the pack meets the suit, its lid; the chest panel with two dials (half faces on one base line) and their needles
    'M-7.6-10.8V3.4M-14.4-6.8H-7.6M-0.4-7H8.6V-0.8H-0.4ZM0.1-3a1.8 1.8 0 0 1 3.6 0M4.5-3a1.8 1.8 0 0 1 3.6 0M0.1-3H8.1M1.9-3l-1-1.1M6.3-3l1.1-.9',
  ],
  hatch: ['M-14.4-6.8H-7.6V3.4H-14.4Z'],
  circles: [],
  parts: {
    // the helmet, open at the upper left; the aerial and its knob; the flat visor across the front, two eyes in it
    head: {
      paper: [circlePath(1.5, -18.8, 9.4)],
      dyes: [
        ['M10.2-22.4H1.4Q-0.8-22.4-0.8-20.2V-17Q-0.8-14.8 1.4-14.8H10Q11.4-18.6 10.2-22.4Z', '#5a4c86'],
        [`${circlePath(3.7, -18.5, 1.9)}${circlePath(8.1, -18.7, 1.5)}`, '#fbf4e1'],
        [`${circlePath(-4.4, -17.8, 2)}${circlePath(-3.8, -37.4, 1.4)}`, TRIM],
      ],
      body: [`M-4.09-26.36A9.4 9.4 0 1 1-6.06-24.39M-0.9-27.9L-3.4-36${circlePath(-3.8, -37.4, 1.4)}`],
      detail: [
        // the visor as a flat window (a round one closed with the helmet into a single eye), two eyes in it, the far one
        // smaller; the neck seal, the radio disc over the ear
        `M10.2-22.4H1.4Q-0.8-22.4-0.8-20.2V-17Q-0.8-14.8 1.4-14.8H10${circlePath(3.7, -18.5, 1.9)}${circlePath(8.1, -18.7, 1.5)}` +
          `M-5-12.6Q1.6-9.8 8.2-12.9${circlePath(-4.4, -17.8, 2)}`,
      ],
      dots: ['M4.7-18.4h.01M8.8-18.6h.01'],
    },
    // the near arm and its glove, the instrument strapped to the wrist
    arm: {
      paper: [`M-1.8-8.2Q-0.8-2-1.6 2.6L-6.6 2.8Q-7.8-3-6.8-8.6Q-4.2-10.4-1.8-8.2Z${circlePath(-4, 4.8, 2.5)}`],
      dyes: [
        ['M-1.8-8.2Q-0.8-2-1.6 2.6L-6.6 2.8Q-7.8-3-6.8-8.6Q-4.2-10.4-1.8-8.2Z', '#d678a3'],
        [circlePath(-4, 4.8, 2.5), TRIM],
      ],
      body: [`M-1.8-8.2Q-0.8-2-1.6 2.6M-6.6 2.8Q-7.8-3-6.8-8.6${circlePath(-4, 4.8, 2.5)}`],
      detail: ['M-7-0.6L-1.4-0.8M-6.8 1.4L-1.5 1.2'],
    },
  },
  legs: [
    [FAR_LEG, NEAR_LEG],
    [FAR_LEG, NEAR_LEG],
  ],
  rig: {
    feet: 18,
    span: [-6.2, 9.6],
    hips: [
      [4.3, 8],
      [-3.4, 8],
    ],
    shoulder: PIVOT.shoulder,
    neck: PIVOT.neck,
    gait: 'stalk',
    poseMs: POSE_MS,
    stance: -2,
    tick: [13, -30],
  },
};

/** The echo: an arc round the back of the helmet (its centre, 2.2 units wider), dashed. */
const ECHO_D = 'M-8.55-13A11.6 11.6 0 0 1-3.4-29.3';
/** The echo's weight as a share of the contour pen (the detail pen is 1.3 of 2.4; a dashed line needs a little more). */
const ECHO_PEN = 0.65;
/**
 * Where the echo hangs in each walk pose, figure units: behind him by one pose of travel, and at the height the helmet had one
 * pose ago (up after a pass, down after a contact). The last entry is a blow: it is knocked loose for the held pose.
 */
const ECHO_AT: readonly (readonly [number, number])[] = [
  [-5.5, -2.5],
  [-5.5, 2.5],
  [-5.5, -2.5],
  [-5.5, 2.5],
  [-4, -3.5],
];
const FLINCH = 4;
/** The Petlowiec's remark: a scribbled dash and a scribbled exclamation mark (about 14 units high) beside the helmet. */
const SPEECH = ['M13-22Q15.5-26 18-22.5Q20.5-19.5 23-22.5Q25.5-25.5 28-22', 'M33.6-35.5Q32-31.5 34-28Q34.8-25 33.6-22', 'M33.2-17.5h.01'] as const;

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  const k = keyframes(clamp01(t / 200), [[0, 0], [0.3, 1], [0.7, 1], [1, 0]]);
  pose.dip = 4 * k;
  pose.tilt = 10 * k;
  pose.draw = clamp01(t / 70);
  pose.erase = clamp01((t - 130) / 70);
  // the weight of the remark: he sits back for 40 ms, then leans into it
  const w = attackWeight(t, 200, 40);
  pose.lean = w.lean;
  pose.squashX = w.squashX;
  pose.squashY = w.squashY;
  return pose;
}

/** What this module remembers of one figure between frames: its echo, where the echo was last put, the fidget pose, a blow being held. */
interface Held {
  echo: SVGPathElement | null;
  at: number;
  fid: number;
  hit: boolean;
}
const held = new WeakMap<SVGGElement, Held>();
function heldOf(p: Parts): Held {
  let h = held.get(p.inner);
  if (!h) {
    h = { echo: null, at: -1, fid: -1, hit: false };
    held.set(p.inner, h);
  }
  return h;
}

function build(inner: SVGGElement, named: Partial<Record<PartName, SVGGElement>>): BuildExtras {
  // the echo lies behind the helmet, in `fig`, so it keeps its place while the head nods
  const pen = Number(inner.getAttribute('stroke-width')) || 1.6;
  const echo = el('path', { 'data-part': 'echo', d: ECHO_D, 'stroke-dasharray': '2.2 2.2', 'stroke-width': n2(pen * ECHO_PEN) });
  if (named.head) inner.insertBefore(echo, named.head);
  else inner.append(echo);
  held.set(inner, { echo, at: -1, fid: -1, hit: false });
  const speech = el('g', { 'data-part': 'speech' });
  const speechPaths: SVGPathElement[] = [];
  SPEECH.forEach((d, i) => speechPaths.push(el('path', { d, pathLength: 1, 'stroke-width': i === 2 ? 1.65 : 1.4 })));
  speech.append(...speechPaths);
  speech.style.display = 'none';
  inner.append(speech);
  return { speech, speechPaths };
}

const about = (deg: number, at: readonly [number, number]): string => `rotate(${n2(deg)} ${at[0]} ${at[1]})`;

function drive({ p, pose, side, fx }: DriveCtx): void {
  setPart(p, 'head', p.named.head, `translate(0 ${n2(pose.dip)}) ${about(pose.tilt * side, PIVOT.neck)}`);
  const speech = p.speech;
  if (speech) {
    const shown = pose.draw > 0 && pose.erase < 1;
    hide(speech, !shown);
    setPart(p, 'speech', speech, side < 0 ? 'scale(-1 1)' : '');
    if (shown) {
      // the dash first, then the mark, then its dot
      p.speechPaths.forEach((path, i) => fx.setStroke(path, Math.max(0, Math.min(1, pose.draw * 3 - i)), pose.erase));
    }
  }
}

/** The fidget: the wrist comes up under the visor and the helmet dips to it; then the same gesture again. 1 = looking at the wrist. */
const FIDGET: readonly number[] = [1, 1, 0, 1, 1, 0];
const WRIST_TF = about(-105, PIVOT.shoulder);
const LOOK_TF = about(9, PIVOT.neck);
function fidgetPose(p: Parts, k: number): number {
  heldOf(p).fid = k;
  return 0;
}

/**
 * Every frame: the fidget's arm and helmet (the rig writes the arm and the head when a pose changes, so they are set after it),
 * and the echo, moved only when the walk pose changes.
 */
function patch(e: Walker, p: Parts, timeMs: number): void {
  const h = heldOf(p);
  if (h.fid >= 0 && FIDGET[h.fid]) {
    setPart(p, 'arm', p.named.arm, WRIST_TF);
    setPart(p, 'head', p.named.head, LOOK_TF);
  }
  const at = h.hit ? FLINCH : e.moving ? Math.floor((timeMs + p.motion.seed) / POSE_MS) % 4 : -1;
  if (at === h.at || !h.echo) return;
  h.at = at;
  const o = ECHO_AT[at];
  if (o) h.echo.setAttribute('transform', `translate(${o[0]} ${o[1]})`);
  else h.echo.removeAttribute('transform');
}

/** A blow knocks the echo loose for the one held pose of the recoil. */
function flinch(p: Parts, on: boolean): void {
  heldOf(p).hit = on;
}

const f1 = (v: number): string => String(Math.round(v * 10) / 10);

/**
 * The things his skills leave on the page (S20), as strokes. Paradoks: a clock face as wide as its area, a dotted rim, twelve ticks and
 * two hands. Powtórzenie § 3: the ruled line left standing, dotted, from the zone's centre along its angle, with three crossbars.
 */
export function zoneParts(z: Zone): readonly string[] | null {
  const r = z.r;
  if (z.variant === 'paradoks') {
    let ticks = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const from = i % 3 === 0 ? 0.82 : 0.9;
      ticks += `M${f1(Math.cos(a) * r * from)} ${f1(Math.sin(a) * r * from)}L${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)}`;
    }
    return [`~${circlePath(0, 0, r)}`, ticks, `M0 0V${f1(-r * 0.52)}`, `M0 0L${f1(r * 0.34)} ${f1(r * 0.17)}`, 'M-2 0h.01'];
  }
  if (z.variant === 'zapis') {
    const a = z.angle ?? 0;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    let bars = '';
    for (const k of [0.25, 0.5, 0.75]) bars += `M${f1(dx * r * k + dy * 6)} ${f1(dy * r * k - dx * 6)}L${f1(dx * r * k - dy * 6)} ${f1(dy * r * k + dx * 6)}`;
    return [`~M0 0L${f1(dx * r)} ${f1(dy * r)}`, bars];
  }
  return null;
}

export const figure: HeroFigure = {
  def: figureDef,
  // inside the suit, 3 units right of its middle: it leaves the contour on the front side only (ART-direction 2.4)
  wash: { cx: 3.8, cy: -0.4, r: 8.6, seed: 0x4803 },
  hue: 'violet',
  attackMs: 200,
  pose,
  build,
  drive,
  fidget: { poses: FIDGET.length, pose: fidgetPose },
  flinch,
  patch,
  zoneParts,
};
