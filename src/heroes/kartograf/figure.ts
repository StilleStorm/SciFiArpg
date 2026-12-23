/**
 * The Kartograf's drawing and his motion, on the rig of ART-1: a surveyor in profile under a wide hat, exact and certain, the range
 * pole with its flag and theodolite held out in front. Long strides, the pole planted at each contact, the coat's skirt swinging one
 * pose late; the shot stabs the pole into the ground before it kicks back; for a fidget he dips his head to the eyepiece.
 */
import { el, n2 } from '../../render/svg';
import type { Summon, Zone } from '../../entities/types';
import { circlePath, dyed, limbPath, setPart, SKIN, type BuildExtras, type DriveCtx, type FigureDef, type HeroFigure, type PartName, type Parts, type Walker } from '../figureKit';
import { attackWeight, clamp01, KICK, neutralPose, type HeroPose } from '../poseKit';

/** Pivots, figure units: the neck the head nods about, the waist the skirt of the coat swings from. */
const NECK = [1.6, -15] as const;
const WAIST = [0, -1] as const;
/** One walk pose, ms: long strides. */
const STRIDE_MS = 120;
/** The anticipation of the shot: the pole stabs 2 units into the ground for this long. */
const STAB_MS = 40;
const STAB = 2;
/** Detail pen over contour pen (render/heroFigures.ts: 1.3 and 2.4), for what `build` draws itself. */
const DETAIL_RATIO = 1.3 / 2.4;

/** A thin leg in a puttee below the coat, with a boot (toe forward) and the line of its top. */
const leg = (hx: number, kx: number, ax: number, ay: number, half: number, toe: number): string =>
  `${limbPath([hx, 4], [kx, (4 + ay) / 2 + 0.6], [ax, ay], half, [toe, 1.7], false)}M${n2(ax - half - 0.3)} ${n2(ay - 3)}h${n2(2 * half + 0.6)}`;

const COAT = '#4f9468';
const LEATHER = '#a8714a';
const SLEEVE = limbPath([5.6, -12.4], [11.4, -6], [18.2, -8.8], 1.9, undefined, false);
const FIST = circlePath(19.5, -9.2, 1.7);
const BRIM = 'M-12.4-23.6Q1-28.8 13.6-24.9Q7.6-22.8 1-23.2Q-6-22.6-12.4-23.6Z';

/**
 * A surveyor of planets that only the navigation app confirms. He faces right in three-quarter view: the far arm rests on the
 * satchel behind, the near one holds the pole. Light from the upper left: the only hatch is the strip along the hem.
 */
export const figureDef: FigureDef = {
  scale: 1.25,
  // the upper coat with the far arm and the satchel on the back hip; the skirt (its edge only, `build` draws it)
  paper: ['M-9.2-1.4Q-10.6 2.6-13.4 6L-12.2 7.4Q-2 9.4 9.6 8.2L10.2 7Q9.6 3 8-1.4Z', 'M-3.4-16L-6.6-14.6Q-10.6-9-9.6-3L-13.2-1.6V6.4H-6.4V0L8-0.4L8.3-9Q8.1-13.6 5.6-15.2L3.2-16.2Z'],
  // a bottle-green coat, a leather satchel
  dyes: [
    ['M-3.4-16L-6.6-14.6Q-10.6-9-9.6-3L-6.4 0L8-0.4L8.3-9Q8.1-13.6 5.6-15.2L3.2-16.2Z', COAT],
    ['M-13.2-1.6H-6.4V6.4H-13.2Z', LEATHER],
    ['M-6.6-1.7L8.1-1.9L8-0.4L-6.4 0Z', LEATHER],
  ],
  legDye: ['#b79b6d', '#d9c08e'],
  body: [
    // the back with the far arm, open at the lit shoulder; the chest; the satchel, two corners overshot
    'M-6.2-14.9Q-10.6-9-9.6-2.6M3.2-16.2L5.6-15.2Q8.1-13.6 8.3-9L8-0.6' + 'M-14.4-1.6H-9.4M-13.2-1.6V7.5M-13.2 6.4H-6.4V1.2',
  ],
  detail: [
    // turned-up collar; the satchel strap; the far sleeve; the front edge; the belt and its buckle; the satchel's flap
    'M-3.4-16L-1-12.6L1.6-15.6M3.2-16.2L3.6-12.6L1.6-15.6' +
      'M4.2-15.4L-5.8-4.8M-5.4-12.4Q-7.4-7-6.6-2.8M1-12.2L1.7-3' +
      'M-6.6-1.7L8.1-1.9M3.2-3.4h2.5v3.1h-2.5Z' +
      'M-13.2 1.6Q-9.8 4-6.4 1.4',
  ],
  hatch: [],
  dots: ['M4.6-10.4h.01M4.8-6.6h.01M-9.8 3.7h.01'],
  circles: [],
  parts: {
    // the range pole behind the fist: flag, theodolite at eye level with its lens forward and its eyepiece toward him, marks, spike
    instrument: {
      paper: ['M16.3-22.2H23.3V-21H26.5V-18.2H23.3V-17H16.3ZM19.5-36.6L29.4-35.4L25.8-33.6L29-31.4L19.5-30.6Z'],
      dyes: [
        ['M19.5-36.6L29.4-35.4L25.8-33.6L29-31.4L19.5-30.6Z', '#d8679f'],
        ['M16.3-22.2H23.3V-21H26.5V-18.2H23.3V-17H16.3Z', '#8fcfc0'],
      ],
      body: [
        'M19.5-37V-22.2M19.5-17V19.4' +
          'M19.5-36.6L29.4-35.4L25.8-33.6L29-31.4L19.5-30.6' +
          'M15.1-22.2H23.3V-15.9M24.4-17H16.3V-22.2M23.3-21H26.5V-18.2H23.3M16.3-19.6H14.7',
      ],
      detail: ['M18.2-13.6h2.6M18.2-3h2.6M18.2 4h2.6M18.2 11h2.6M17.8-19.6h3.8'],
      dots: ['M24.9-19.6h.01'],
    },
    // the near arm, bent, and the fist on the pole
    arm: {
      paper: [SLEEVE + FIST],
      dyes: [
        [SLEEVE, '#5fa87a'],
        [FIST, SKIN],
      ],
      body: [SLEEVE + FIST],
      detail: ['M15.2-9.6L16.2-5.9'],
    },
    // the head in profile: the hat (crown open at the lit side), the nose that has been everywhere, the two strokes of the moustache
    head: {
      paper: [`M-2.4-14Q-4.8-17.4-4.4-21.2L-4.2-24.6H5.4L5.6-22.8L10.6-20.9L6.5-19.8L6.2-16.2Q5.8-14.4 3.4-14.4L3-13.4Z${BRIM}M-5.8-26L-4.8-31.6Q-2.4-33.6 0.4-32.2Q3.4-33.6 5.6-31.4L6.6-25.8Z`],
      dyes: [
        ['M-2.4-14Q-4.8-17.4-4.4-21.2L-4.2-24.6H5.4L5.6-22.8L10.6-20.9L6.5-19.8L6.2-16.2Q5.8-14.4 3.4-14.4L3-13.4Z', SKIN],
        [`${BRIM}M-5.8-26L-4.8-31.6Q-2.4-33.6 0.4-32.2Q3.4-33.6 5.6-31.4L6.6-25.8Z`, LEATHER],
        ['M-5.5-28Q0.6-29.4 6.3-27.8L6.6-25.8L-5.8-26Z', '#d8679f'],
        [circlePath(3.4, -20.2, 1.9), '#fbf4e1'],
      ],
      body: [
        `${BRIM}M-5.8-26L-5.3-29M-4.4-32Q-2.4-33.6 0.4-32.2Q3.4-33.6 5.6-31.4L6.6-25.8` +
          'M-2.6-14.8Q-4.8-17.4-4.4-21.2L-4.3-23M5.5-23.2L5.6-22.8L10.6-20.9L6.6-19.9' +
          'M6.2-15.4Q5.6-14 3.2-14.2',
      ],
      // the hat band, the eye under a level brow; the moustache in the thin pen, drooping, a strip of paper clear under the
      // nose (in the contour pen the two closed into a beak at play size)
      detail: [`M-5.5-28Q0.6-29.4 6.3-27.8${circlePath(3.4, -20.2, 1.9)}M1.4-22L5.6-21.6M6.8-17Q8.9-16.6 9-13.9M5.7-17Q4.4-15.4 2.4-15.8`],
      dots: ['M4.4-20h.01'],
    },
  },
  legs: [
    [leg(-2, -2.2, -2.6, 15.5, 1.4, 3.8), leg(3.4, 4.6, 5, 16.8, 1.5, 4.2)],
    [leg(-2, -2.2, -2.6, 15.5, 1.4, 3.8), leg(3.4, 4.6, 5, 16.8, 1.5, 4.2)],
  ],
  rig: {
    feet: 18.5,
    span: [-5, 18.5],
    hips: [
      [-2, 4],
      [3.4, 4],
    ],
    shoulder: [5.6, -12.4],
    neck: NECK,
    gait: 'stalk',
    poseMs: STRIDE_MS,
    stance: 2,
    tick: [-24, -24],
  },
};

/** What `build` adds and `patch` moves: the skirt of the coat and the nod of the head inside the rig's `head`. */
interface Own {
  hem: SVGGElement;
  nod: SVGGElement;
  hemDeg: number;
  nodDeg: number;
  sighting: boolean;
}
const own = new WeakMap<SVGGElement, Own>();

/**
 * The skirt of the coat as its own group under the upper coat (it swings from the waist), hatched along the hem only; the head's
 * strokes wrapped in a group that nods inside the rig's `head`; the pole put into the arm that carries it, behind the fist.
 */
function build(inner: SVGGElement, named: Partial<Record<PartName, SVGGElement>>): BuildExtras {
  const detailW = n2((Number(inner.getAttribute('stroke-width')) || 1.7) * DETAIL_RATIO);
  const hem = el('g', { 'data-hem': 1 }, [
    el('path', { d: 'M-9.2-1.4Q-10.6 2.6-13.4 6L-12.2 7.4Q-2 9.4 9.6 8.2L10.2 7Q9.6 3 8-1.4Z', ...dyed(COAT) }),
    el('path', { d: 'M-12.1 4.3Q-2 6.6 9.9 5.4L10.2 7L9.6 8.2Q-2 9.4-12.2 7.4L-13.4 6Z', fill: 'url(#hatch)', stroke: 'none' }),
    el('path', { d: 'M-9.4-0.6Q-10.6 2.6-13.4 6L-12.2 7.4Q-2 9.4 9.6 8.2L10.2 7Q9.6 3 8.1-0.8' }),
    el('path', { d: 'M-12.1 4.3Q-2 6.6 9.9 5.4M1.8-0.6L2.6 6', 'stroke-width': detailW }),
  ]);
  named.torso?.insertBefore(hem, named.torso.querySelector('.dye'));
  const nod = el('g', { 'data-nod': 1 });
  const head = named.head;
  if (head) {
    nod.append(...Array.from(head.childNodes));
    head.append(nod);
  }
  if (named.arm && named.instrument) named.arm.prepend(named.instrument);
  own.set(inner, { hem, nod, hemDeg: 0, nodDeg: 0, sighting: false });
  return {};
}

/** The head tilted `deg` toward the theodolite about the neck (and a little forward), in one write when it changes. */
function nodTo(p: Parts, deg: number): void {
  const st = own.get(p.inner);
  if (!st || st.nodDeg === deg) return;
  st.nodDeg = deg;
  if (deg === 0) st.nod.removeAttribute('transform');
  else st.nod.setAttribute('transform', `translate(${n2(deg * 0.14)} ${n2(Math.abs(deg) * 0.04)}) rotate(${deg} ${NECK[0]} ${NECK[1]})`);
}

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  // the instrument kicks back 6 units; the ruled line is not part of the pose (drawLaser, in render/attackFx.ts)
  pose.kick = t < 25 ? (KICK * t) / 25 : KICK * (1 - clamp01((t - 25) / 115)) ** 2;
  // a measurement, not a blow: he braces (squash) and leans half as far as the others
  const w = attackWeight(t, 380, STAB_MS);
  pose.lean = w.lean / 2;
  pose.squashX = w.squashX;
  pose.squashY = w.squashY;
  return pose;
}

function drive({ p, pose, a, t, lux, fx }: DriveCtx): void {
  // the pole stabs down before the line is struck, then is pushed back by the measurement; he sights along it until it is rubbed out
  setPart(p, 'instrument', p.named.instrument, `translate(${n2(-lux * pose.kick)} ${n2(-a.uy * pose.kick + (t < STAB_MS ? STAB : 0))})`);
  const st = own.get(p.inner);
  if (st) st.sighting = true;
  nodTo(p, t < 240 ? 7 : 0);
  fx.driveLaser(a, t);
}

/** The fidget: he dips his head to the eyepiece, reads, and straightens. */
const DIP: readonly number[] = [5, 11, 11, 11, 11, 11, 5];
function fidgetPose(p: Parts, k: number): number {
  nodTo(p, DIP[k] ?? 0);
  return 0;
}

/** A blow throws the head back for the one held pose of the recoil. */
function flinch(p: Parts, on: boolean): void {
  nodTo(p, on ? -10 : 0);
}

/** The skirt of the coat, one pose behind the legs (contact A, pass A, contact B, pass B), degrees about the waist. */
const HEM_SWING: readonly number[] = [-3, 6, 3, -6];
/**
 * The pole in the swinging arm: put down on the ground ahead at one contact and behind at the other (the arm's turn alone would
 * lift it 4 units and sink it 2), carried 2.5 units up at the passes. In the arm's own frame.
 */
const POLE_STEP: readonly string[] = ['translate(-1 4.2)', 'translate(0 -2.5)', 'translate(-0.6 -2.3)', 'translate(0 -2.5)'];

/** Every frame: the skirt swings and the pole is planted as he strides; both are written only when the walk pose changes. */
function patch(e: Walker, p: Parts, timeMs: number): void {
  const st = own.get(p.inner);
  if (!st) return;
  if (!p.posed && st.sighting) {
    st.sighting = false;
    if (!p.motion.fidgeting) nodTo(p, 0);
  }
  const i = e.moving && !p.posed ? Math.floor((timeMs + p.motion.seed) / STRIDE_MS) % 4 : -1;
  if (!p.posed) setPart(p, 'instrument', p.named.instrument, POLE_STEP[i] ?? '');
  const deg = HEM_SWING[i] ?? 0;
  if (deg === st.hemDeg) return;
  st.hemDeg = deg;
  if (deg === 0) st.hem.removeAttribute('transform');
  else st.hem.setAttribute('transform', `rotate(${deg} ${WAIST[0]} ${WAIST[1]})`);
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
  // inside the coat; with the stain's own seeded drift it sits down-right of the middle and leaves the contour at the chest only (ART-direction 2.4)
  wash: { cx: 6.6, cy: -1, r: 8.6, seed: 0x4804 },
  hue: 'green',
  attackMs: 380,
  pose,
  build,
  drive,
  fidget: { poses: DIP.length, pose: fidgetPose },
  flinch,
  patch,
  zoneParts,
  summonParts,
};
