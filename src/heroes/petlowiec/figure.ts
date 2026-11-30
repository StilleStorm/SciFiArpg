/** The Petlowiec's drawing and his auto-attack animation: the helmet dips and the remark is scribbled beside it. */
import { el, n2 } from '../../render/svg';
import type { Zone } from '../../entities/types';
import { circlePath, hide, limbPath, setPart, type BuildExtras, type DriveCtx, type FigureDef, type HeroFigure } from '../figureKit';
import { clamp01, keyframes, neutralPose, type HeroPose } from '../poseKit';

/** A suit leg: thick, ribbed at the knee, in a heavy boot (toe forward). */
const leg = (hx: number, kx: number, ax: number, toe: number): string => limbPath([hx, 4], [kx, 10.5], [ax, 16], 2.1, [toe, 2.6], false);
/** Three ribs across the knee. */
const ribs = (hx: number, kx: number, ax: number): string => {
  let d = '';
  for (const k of [-1.4, 0, 1.4]) {
    const t = k < 0 ? 1 + k / 6.5 : k / 5.5;
    const x = k < 0 ? hx + (kx - hx) * t : kx + (ax - kx) * t;
    const y = 10.5 + k;
    d += `M${n2(x - 2.1)} ${n2(y)}H${n2(x + 2.1)}`;
  }
  return d;
};
/** A sleeve: shoulder, elbow, wrist; the glove is a circle in the list. */
const sleeve = (sx: number, sy: number, ex: number, ey: number, wx: number, wy: number): string => limbPath([sx, sy], [ex, ey], [wx, wy], 1.7, undefined, false);
/** Three ribs across an elbow at (x, y). */
const elbow = (x: number, y: number): string => `M${n2(x - 1.9)} ${n2(y - 1.6)}l3.6 .8M${n2(x - 2)} ${n2(y)}l4 0M${n2(x - 1.9)} ${n2(y + 1.6)}l3.6-.8`;

/** a cosmonaut who arrived before departing: a second helmet, dotted, a little behind the first */
export const figureDef: FigureDef = {
  scale: 1.3,
  body: [
    'M-6.4-13.6Q0-11 6.4-13.6M-7.2-11.8Q0-9 7.2-11.8', // the ribbed collar ring
    'M-7.4-11.6Q-10.6-11.4-10.6-8.4L-10 4H10L10.6-8.4Q10.6-11.4 7.4-11.6', // suit
    'M-5-8.6H5V-2H-5Z', // chest panel
    'M-10 1H10', // belt
    'M-10.6-10.6H-16.4V1.4H-10.6', // backpack
    'M-16.4-1Q-18.6 5-12.6 4.6Q-8 4-5-3', // hose from the pack to the panel
    sleeve(-10, -9.6, -14.6, -4.4, -15, 2.2),
    sleeve(10, -9.6, 14.6, -4.6, 16, 0.8),
  ],
  detail: [
    'M-5.2-13.1L-5.8-11.2M-2.6-12.5L-2.9-10.4M0-12.3V-10.1M2.6-12.5L2.9-10.4M5.2-13.1L5.8-11.2', // ribs of the ring
    `${circlePath(-2.8, -6.4, 1.3)}${circlePath(0, -6.4, 1.3)}${circlePath(2.8, -6.4, 1.3)}`, // three dials
    'M-2.8-6.4l.6-.9M0-6.4l-.8-.6M2.8-6.4l.9.4', // their needles
    'M-3.8-3.6h2M1.6-3.6h2.2', // two switches
    'M-1.6 0.1h3.2v2h-3.2Z', // buckle
    'M-16.4-7H-10.6M-16.4-3.6H-10.6', // straps of the pack
    'M-15-9.4h.01M-12-9.4h.01', // its rivets
    'M-17.6 1.2l1.6.6M-17.2 3.4l1.8-.4M-15.6 4.8l1.2-1.4M-13.4 5.4l.4-1.6M-11.2 4.8l-.2-1.6M-9.2 3.4l-.8-1.2', // ribs of the hose
    elbow(-14.6, -4.4),
    elbow(14.6, -4.6),
    'M-10-1L-9.6 4M10-1L9.6 4', // seams at the hips
    'M-4 9h.01M4 9h.01',
  ],
  hatch: ['M-3.6-8H3.6V-2.6H-3.6Z', 'M4.6-11.4H7.4Q10.6-11.4 10.6-8.4L10 4H5Z', 'M-16.4-10.6H-13.4V1.4H-16.4Z'],
  circles: [
    [-15.2, 4.2, 2], // gloves
    [16, 2.8, 2],
  ],
  echo: [[4.5, -24, 9.5]],
  parts: {
    // the helmet dips in the remark
    head: {
      body: ['M-6.5-24Q0-29 6.5-24L6-19Q0-15.5-6-19Z', 'M6-30L9-36'], // visor, antenna
      detail: ['M-8.5-22h.01M8.5-22h.01M0-31.5h.01M-6.4-28.6h.01M6.4-28.6h.01', 'M-3.6-25.4Q-1.4-26.6 1-26.2', 'M-9.2-19.2Q0-13.4 9.2-19.2'], // rivets, a glint, the neck seal
      hatch: ['M-6-23.5Q0-27.5 6-23.5L5.6-19.8Q0-17 -5.6-19.8Z'],
      circles: [[0, -22, 9.5], [9.5, -37, 1.3]],
    },
  },
  legs: [
    [leg(-4.6, -5, -6.6, 3.6), leg(4.6, 5.6, 7.6, 3.8)],
    [leg(-4.6, -2.8, -3.8, 3.6), leg(4.6, 8, 9.6, 3.6)],
  ],
  legDetail: [
    [ribs(-4.6, -5, -6.6), ribs(4.6, 5.6, 7.6)],
    [ribs(-4.6, -2.8, -3.8), ribs(4.6, 8, 9.6)],
  ],
};

/** Where the helmet turns, in figure units. */
const PIVOT = { head: [0, -13] } as const;
/** The Petlowiec's remark: a scribbled dash and a scribbled exclamation mark (about 14 units high) beside the helmet. */
const SPEECH = ['M13-22Q15.5-26 18-22.5Q20.5-19.5 23-22.5Q25.5-25.5 28-22', 'M33.6-35.5Q32-31.5 34-28Q34.8-25 33.6-22', 'M33.2-17.5h.01'] as const;

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  const k = keyframes(clamp01(t / 200), [[0, 0], [0.3, 1], [0.7, 1], [1, 0]]);
  pose.dip = 4 * k;
  pose.tilt = 10 * k;
  pose.draw = clamp01(t / 70);
  pose.erase = clamp01((t - 130) / 70);
  return pose;
}

function build(inner: SVGGElement): BuildExtras {
  const speech = el('g', { 'data-part': 'speech' });
  const speechPaths: SVGPathElement[] = [];
  SPEECH.forEach((d, i) => speechPaths.push(el('path', { d, pathLength: 1, 'stroke-width': i === 2 ? 2.6 : 1.4 })));
  speech.append(...speechPaths);
  speech.style.display = 'none';
  inner.append(speech);
  return { speech, speechPaths };
}

function drive({ p, pose, side, fx }: DriveCtx): void {
  setPart(p, 'head', p.named.head, `translate(0 ${n2(pose.dip)}) rotate(${n2(pose.tilt * side)} ${PIVOT.head[0]} ${PIVOT.head[1]})`);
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
  wash: { cx: 0, cy: -10, r: 21, seed: 0x4803 },
  hue: 'violet',
  attackMs: 200,
  pose,
  build,
  drive,
  zoneParts,
};
