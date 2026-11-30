/** The Kartograf's drawing and his auto-attack animation: the range pole kicks back as the ruled line is struck. */
import { n2 } from '../../render/svg';
import type { Summon, Zone } from '../../entities/types';
import { circlePath, limbPath, setPart, type DriveCtx, type FigureDef, type HeroFigure } from '../figureKit';
import { clamp01, KICK, neutralPose, type HeroPose } from '../poseKit';

/** A thin leg in a puttee, below the coat: knee, ankle, and a laced boot (toe forward). */
const leg = (hx: number, kx: number, ax: number, toe: number): string => limbPath([hx, 7], [kx, 13.5], [ax, 19.4], 1.2, [toe, 2.2]);
/** The wraps of the puttee on the shin, from knee to ankle. */
const wraps = (kx: number, ax: number): string => {
  let d = '';
  for (let i = 1; i <= 3; i++) {
    const k = i / 4.2;
    const x = kx + (ax - kx) * k;
    const y = 13.5 + 5.9 * k;
    d += `M${n2(x - 1.3)} ${n2(y + 0.5)}L${n2(x + 1.3)} ${n2(y - 0.5)}`;
  }
  return d;
};
/** A spiral, the end of a rolled map, about (cx, cy). */
const spiral = (cx: number, cy: number): string =>
  `M${n2(cx + 0.4)} ${n2(cy)}a0.4 0.4 0 1 0-0.8 0a0.9 0.9 0 1 0 1.8 0a1.4 1.4 0 1 0-2.8 0a1.9 1.9 0 1 0 3.8 0`;

/** a surveyor of planets that only the navigation app confirms; carries the range pole and the map */
export const figureDef: FigureDef = {
  scale: 1.25,
  body: [
    'M-13-26.6Q0-30.2 13-26.6Q11-25.4 0-25.6Q-11-25.4-13-26.6Z', // brim
    'M-6.2-27.2L-5.2-35Q0-36.4 5.2-35L6.2-27.2', // crown
    circlePath(0, -21.4, 4.6), // head
    'M4.2-22.6L6.8-19.8L4.4-19.2', // the nose that has been everywhere
    'M2-22.6h.01', // eye
    'M-6-15.6Q-7.6-15.2-8-12L-10.8 9H10.8L8-12Q7.6-15.2 6-15.6Z', // the long coat
    'M-6-15.6L-3.4-12L-1.6-16.6M6-15.6L3.4-12L1.6-16.6', // turned-up collar
    'M-1.6-4H1.6V-0.6H-1.6Z', // buckle
    'M-13.4 0.6H-6.6V8.6H-13.4Z', // satchel
    'M-20.6-10.6L-6.4-6.8M-21.2-7.4L-7-3.6', // the rolled map, under the arm
    'M-6.4-14.6Q-10-11.4-10.8-7L-8.6-4', // the arm that holds it
  ],
  detail: [
    'M-5.6-29.4H5.6M-5.4-28H5.4', // hat band
    'M-4.6-22a1.2 1.6 0 0 0 0 3', // ear
    'M1-18.6Q3-18 4.8-18.9', // moustache
    'M-1.1-16.8V-15.4M1.1-16.8V-15.4', // neck
    'M0-12V9', // front edge of the coat
    'M1.4-10h.01M1.4-7h.01M1.4 2h.01M1.4 5h.01', // buttons
    'M-9.4-3.8H-1.6M1.6-3.8H9.4M-9.5-0.8H-1.6M1.6-0.8H9.5', // the belt
    'M0.4-2.3H1.6', // its tongue
    'M5.6-15.2L-11.6 0.6M4.4-15.6L-12.6 0.6', // the satchel strap
    'M-13.4 0.6Q-10 4.6-6.6 0.6M-10.6 3.2h1.2v1.6h-1.2Z', // the flap and its buckle
    'M3.6 3.4H8.4L8.6 4.8', // pocket
    spiral(-20.9, -9),
    'M-7-3.6Q-5.4-4.6-6.4-6.8', // the near end of the roll
    'M-16.4-8.6l2 .6M-13.4-7.4l1.6.4M-15.2-6.6l.01 0', // marks on the map
    'M-10.8-6L-8.4-6.6', // cuff
    'M-10.8 9L-10.2 5.6M10.8 9L10.2 5.6', // hem slits
  ],
  hatch: [
    'M-10.5 6.6H10.5L10.8 9H-10.8Z', // coat hem
    'M3-15.2L6-15.6Q7.6-15.2 8-12L10.8 9H6.4Z', // shaded side
    'M-5.6-29.4H5.6L5.4-28H-5.4Z', // hat band
    'M-13.4 5.6H-6.6V8.6H-13.4Z', // the satchel's shadow
  ],
  circles: [[-8.4, -3.6, 1.2]], // the fist on the map
  parts: {
    // arm, range pole with its theodolite, flag and marks: pushed back by the measurement
    instrument: {
      body: [
        'M6.4-14.6Q10-12.4 11.6-9.4L14-8.4', // arm
        'M15-39V21', // range pole
        'M15-39L24.6-36L15-33Z', // flag
        'M11.8-24.4H18.2V-19.6H11.8Z', // the theodolite on its clamp
        circlePath(19.8, -22, 1.5), // its lens
        circlePath(15, -8, 1.3), // the hand on the pole
      ],
      detail: [
        'M13.8-30H16.2M13.8-14H16.2M13.8-4H16.2M13.8 6H16.2M13.8 16H16.2', // marks
        'M12.8-23H17.2M12.8-21H15', // the scale on its side
        'M14-19.6V-18H16V-19.6M14.4-18L13 -16.4M15.6-18L17-16.4', // tripod knuckle
        'M14.2 21L15 23.4L15.8 21', // the spike
        'M12.6-9.6L14.4-10.4', // cuff
      ],
      hatch: ['M15-38.4L22.6-36L15-33.6Z', 'M14.2-29.4H15.8V-26.6H14.2ZM14.2-13.4H15.8V-10.6H14.2ZM14.2 0.6H15.8V3.4H14.2ZM14.2 10.6H15.8V13.4H14.2Z'],
    },
  },
  legs: [
    [leg(-3.2, -3.8, -4.6, 3.6), leg(3.2, 4.4, 6.6, 3.8)],
    [leg(-3.2, -1.4, -2.6, 3.6), leg(3.2, 6.6, 8.4, 3.6)],
  ],
  legDetail: [
    [wraps(-3.8, -4.6), wraps(4.4, 6.6)],
    [wraps(-1.4, -2.6), wraps(6.6, 8.4)],
  ],
};

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  // the instrument kicks back 6 units; the ruled line is not part of the pose (drawLaser, in render/attackFx.ts)
  pose.kick = t < 25 ? (KICK * t) / 25 : KICK * (1 - clamp01((t - 25) / 115)) ** 2;
  return pose;
}

function drive({ p, pose, a, t, lux, fx }: DriveCtx): void {
  setPart(p, 'instrument', p.named.instrument, `translate(${n2(-lux * pose.kick)} ${n2(-a.uy * pose.kick)})`);
  fx.driveLaser(a, t);
}

const f1 = (v: number): string => String(Math.round(v * 10) / 10);

/**
 * The things his skills leave on the page (S20), as strokes in the zone's own frame. A survey line (Przekroj, Pomiar kontrolny): a
 * ruled line from the centre along the zone's angle with a tick every 20 units. A border (Granica): two parallel rules across the
 * angle with a cross every 30 units and posts at both ends. The rose (Roza wiatrow): a dotted rim and a four-point star. The strike
 * (Skreslenie z mapy): the ruled rectangle, struck through by its two diagonals.
 */
export function zoneParts(z: Zone): readonly string[] | null {
  const a = z.angle ?? 0;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  if (z.variant === 'przekroj') {
    const ticks: string[] = [];
    for (let d = 20; d < z.r; d += 20) {
      ticks.push(`M${f1(ux * d + uy * 4)} ${f1(uy * d - ux * 4)}L${f1(ux * d - uy * 4)} ${f1(uy * d + ux * 4)}`);
    }
    return [`M0 0L${f1(ux * z.r)} ${f1(uy * z.r)}`, ticks.join('')];
  }
  if (z.variant === 'granica') {
    const r = z.r;
    const off = 3;
    const rule = (k: number): string => `M${f1(-ux * r - uy * k)} ${f1(-uy * r + ux * k)}L${f1(ux * r - uy * k)} ${f1(uy * r + ux * k)}`;
    const posts: string[] = [];
    for (const end of [-1, 1]) posts.push(`M${f1(ux * r * end - uy * 9)} ${f1(uy * r * end + ux * 9)}L${f1(ux * r * end + uy * 9)} ${f1(uy * r * end - ux * 9)}`);
    const crosses: string[] = [];
    for (let d = -r + 18; d < r - 8; d += 30) crosses.push(`M${f1(ux * d - uy * off)} ${f1(uy * d + ux * off)}L${f1(ux * d + uy * off)} ${f1(uy * d - ux * off)}`);
    return [rule(off), rule(-off), posts.join(''), crosses.join('')];
  }
  if (z.variant === 'roza') {
    const r = z.r;
    const s = r * 0.55;
    const w = s * 0.2;
    return [`~${circlePath(0, 0, r)}`, `M0 ${f1(-s)}L${f1(w)} ${f1(-w)}L${f1(s)} 0L${f1(w)} ${f1(w)}L0 ${f1(s)}L${f1(-w)} ${f1(w)}L${f1(-s)} 0L${f1(-w)} ${f1(-w)}Z`, `M-4 ${f1(-s - 7)}V${f1(-s - 19)}L4 ${f1(-s - 7)}V${f1(-s - 19)}`, circlePath(0, 0, w * 0.7)];
  }
  if (z.variant === 'skreslenie') {
    const w = z.r * 0.8;
    const h = z.r * 0.56;
    return [`M${f1(-w)} ${f1(-h)}H${f1(w)}V${f1(h)}H${f1(-w)}Z`, `M${f1(-w)} ${f1(-h)}L${f1(w)} ${f1(h)}M${f1(w)} ${f1(-h)}L${f1(-w)} ${f1(h)}`, `~M${f1(-w + 10)} ${f1(-h + 10)}H${f1(w - 10)}V${f1(h - 10)}H${f1(-w + 10)}Z`];
  }
  return null;
}

/** A benchmark (Punkt odniesienia): a small triangle on its pole over a ground rule, and the radius within which his lines pierce (dotted). */
export function summonParts(e: Summon): readonly string[] | null {
  if (e.variant !== 'benchmark') return null;
  return ['M0-22L17 6H-17Z', 'M0-22V-38', 'M-22 12H22', 'M0 0h.01', `~${circlePath(0, 0, 60)}`];
}

export const figure: HeroFigure = {
  def: figureDef,
  wash: { cx: -1, cy: -7, r: 20, seed: 0x4804 },
  hue: 'green',
  attackMs: 380,
  pose,
  drive,
  zoneParts,
  summonParts,
};
