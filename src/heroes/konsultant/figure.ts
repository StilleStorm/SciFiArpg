/**
 * The Konsultant's drawing and his motion (ART-2, on the rig of ART-1): a helpline consultant who left the queue, polite, tired, still
 * on the call. A large head under the headset arc, stooped 3 units forward of the jacket; spectacles for eyes; the boom ends in an ink
 * microphone in front of the chin. The ticket pad is held out in front, the kinked cord drags behind to its plug. He walks in short
 * quick steps with the cord swinging one pose late, presses the ear cup and nods twice for a fidget, and lashes the cord in the attack.
 */
import { n2 } from '../../render/svg';
import { easeOut } from '../../render/tween';
import type { Summon, Zone } from '../../entities/types';
import { circlePath, hide, setPart, SKIN, type DriveCtx, type FigureDef, type HeroFigure, type Parts, type Walker } from '../figureKit';
import { attackWeight, clamp01, keyframes, LASH_BACK_MS, LASH_OUT_MS, neutralPose, smooth, THROW_DEG, type HeroPose } from '../poseKit';

/** Where each part turns, in figure units: the near arm at its shoulder, the head at the neck, the cord where it leaves the headset. */
const PIVOT = { shoulder: [-6.4, -11], neck: [1.5, -14.6], cord: [-1.6, -18.2] } as const;
const JACKET = '#9f78cc';
/** One walk pose of his short quick steps, ms. */
const POSE_MS = 85;
/** The hand the ticket leaves and the cord is lashed from, figure units. */
const HAND = [13.6, -5] as const;

/** A kinked telephone cord continued from the current point by (dx, dy): `n` half-waves, one path command each. */
function kinks(dx: number, dy: number, n: number, amp: number): string {
  const sx = dx / n;
  const sy = dy / n;
  const len = Math.hypot(sx, sy) || 1;
  let d = `q${n2(sx / 2 - (sy / len) * amp)} ${n2(sy / 2 + (sx / len) * amp)} ${n2(sx)} ${n2(sy)}`;
  for (let i = 1; i < n; i++) d += `t${n2(sx)} ${n2(sy)}`;
  return d;
}

/** A trouser leg with its shoe, toe forward, as one line open at the hip: `x` the back edge, `w` wide, `y` the sole. */
const leg = (x: number, w: number, y: number): string =>
  `M${x} 4V${n2(y - 3.5)}L${n2(x - 0.4)} ${y}H${n2(x + w + 3.4)}Q${n2(x + w + 3.2)} ${n2(y - 2.8)} ${n2(x + w - 0.2)} ${n2(y - 3.3)}L${n2(x + w + 0.2)} 4M${x} ${n2(y - 3.5)}H${n2(x + w - 0.2)}`;
const FAR_LEG = leg(1.6, 3.8, 18.5);
const NEAR_LEG = leg(-5.8, 4.4, 19.9);

/**
 * Three heads tall, in three-quarter view toward +x, light from the upper left. The jacket is one trapezoid: inside it only the tie
 * (solid ink), the badge on its lanyard, the collar, the front edge and two buttons. The far forearm holds the pad out in front.
 */
export const figureDef: FigureDef = {
  // 50 units from the crown to the soles: 74 on the page (ART-direction 2.5), the headset arc above that
  scale: 1.27,
  paper: ['M-3.6-14.6Q-8.4-14.6-9.4-9L-9.2 5.2H8.8L7.6-9Q7.2-13.6 3.6-14.2ZM7-8L13.2-6.6L13.8-2.6L7.8-1.8Z'],
  // the company's violet, a pale shirt under it, the badge
  dyes: [
    ['M-3.6-14.6Q-8.4-14.6-9.4-9L-9.2 5.2H8.8L7.6-9Q7.2-13.6 3.6-14.2ZM7-8L13.2-6.6L13.8-2.6L7.8-1.8Z', JACKET],
    ['M0.4-14L3.8-3.4L6-6L5.6-13.8Z', '#fbf4e1'],
    ['M-2.8-8.6h4.2v4.6h-4.2Z', '#fbf4e1'],
  ],
  legDye: ['#54456e', '#6a5889'],
  body: [
    // the jacket, open on the lit side below the stooped shoulder, the back hem overshot; then the far sleeve
    'M-3.6-14.6Q-8.2-14.6-9.3-9.4M-9.5-6.6L-9.2 6.3M-10.4 5.2H8.8L7.6-9Q7.2-13.6 3.6-14.2M7.6-7.8L13.2-6.6M13.8-2.6L8-1.9',
  ],
  detail: [
    // collar, front edge, the lanyard and its badge with one typed line
    'M0.4-14L3-12.2L5.6-13.8M3.8-3.4L4 5.2M1.4-13.6L-0.6-8.6M-2.8-8.6h4.2v4.6h-4.2ZM-1.8-6.2h2.2',
  ],
  // the front panel turns away from the light
  hatch: ['M3.9-3.2L7.9-1.9L8.8 5.2H4Z'],
  ink: ['M2.5-12.3L3.9-12.5L4.9-5.6L3.8-3.6L2.6-5.4Z'],
  dots: ['M2.1-0.6h.01M2.2 2.6h.01'],
  circles: [],
  parts: {
    // the cord: it drops from the ear cup straight to the back of the shoulder (arched out behind the head it read as a pack
    // on his back), hangs kinked off the back to the ground, and ends in the plug with its two pins
    cable: {
      body: [`M-1.6-18.2L-10.8-11.2${kinks(-5.2, 25.2, 8, 3)}Q-16.4 18.6-19.8 18.4M-19.8 16.4v4h-3.6v-4ZM-23.4 17.5h-2.2M-23.4 19.3h-2.2`],
    },
    // the pad of tickets in the far hand: binding strip, two typed lines, the number box; the thumb on its edge
    ticket: {
      paper: ['M12.6-12.8L19.4-14L20.6-3.8L13.8-2.6Z'],
      dyes: [['M12.6-12.8L19.4-14L19.7-11.6L13-10.4Z', '#7cc4b4']],
      body: ['M14.4-13.1L19.4-14L20.7-2.8M21.7-4L13.8-2.6L12.75-11.2'],
      detail: ['M13-10.4L19.7-11.6M14.6-8.4L18.6-9.1M14.9-6.4L17.4-6.8M17.7-6.1l1.8-.3.3 1.9-1.8.3Z'],
      dots: ['M14.3-4.4h.01'],
    },
    // the head: skull with nose and chin, open at the upper left where the band leaves it; the near ear cup and the microphone in ink
    head: {
      paper: ['M-2.6-27.6Q0.5-30.6 4-30.4Q9.4-30 10.6-25L12.6-21.4L10.8-20.4Q11.2-17.4 9.6-15.6Q6-13.6 2-14.4Q-3.8-15.8-4.6-21Q-5-23.6-4.2-25.4Z'],
      dyes: [
        ['M-2.6-27.6Q0.5-30.6 4-30.4Q9.4-30 10.6-25L12.6-21.4L10.8-20.4Q11.2-17.4 9.6-15.6Q6-13.6 2-14.4Q-3.8-15.8-4.6-21Q-5-23.6-4.2-25.4Z', SKIN],
        ['M-2.6-27.6Q0.5-30.6 4-30.4Q9.4-30 10.6-25.6Q5-28.6 1.8-25.4Q0-22-1-17Q-4-18-4.6-21Q-5-23.6-4.2-25.4Z', '#8a5a3c'],
        [`${circlePath(6, -23.2, 2.2)}${circlePath(10.4, -23.4, 1.9)}`, '#fbf4e1'],
      ],
      body: [
        'M-2.6-27.6Q0.5-30.6 4-30.4Q9.4-30 10.6-25L12.6-21.4L10.8-20.4Q11.2-17.4 9.6-15.6Q6-13.6 2-14.4Q-3.8-15.8-4.6-21Q-5-23.6-4.2-25.4' +
          'M-0.6-24.8Q-1.8-33.2 4.6-33Q8-32.8 9-28.4',
      ],
      detail: [
        // spectacles and their temple, the tired brow, the smile the script asks for, the boom along the jaw
        `${circlePath(6, -23.2, 2.2)}${circlePath(10.4, -23.4, 1.9)}M3.8-23.4L1.8-23M3.4-26.3Q6-27.9 9-27.6M8-17.6Q9.2-17 10.4-17.5M0.4-18.4Q3-13.4 11.4-15.4`,
      ],
      ink: ['M-2.9-21.6a2.5 3.5 0 1 0 5 0a2.5 3.5 0 1 0-5 0M11-15.6a1.5 1.2 0 1 0 3 0a1.5 1.2 0 1 0-3 0'],
      dots: ['M7.1-23h.01M11.3-23.2h.01'],
    },
    // the near arm hangs behind, tired; it throws in the attack and comes up to the ear cup in the fidget
    arm: {
      paper: [`M-3.6-10.4Q-3.6-3.6-5.4 1.8L-10.2 1.2Q-11.8-5.4-9.6-11Q-8.4-12.8-6.6-12.6Z${circlePath(-7.8, 3.6, 2)}`],
      dyes: [
        ['M-3.6-10.4Q-3.6-3.6-5.4 1.8L-10.2 1.2Q-11.8-5.4-9.6-11Q-8.4-12.8-6.6-12.6Z', '#8159b0'],
        [circlePath(-7.8, 3.6, 2), SKIN],
      ],
      body: ['M-3.6-10.4Q-3.6-3.6-5.4 1.8L-10.2 1.2Q-11.8-5.4-9.6-11Q-8.4-12.8-6.6-12.6'],
      detail: [`M-10.6-0.8L-5.1-0.2${circlePath(-7.8, 3.6, 2)}`],
    },
  },
  legs: [
    [FAR_LEG, NEAR_LEG],
    [FAR_LEG, NEAR_LEG],
  ],
  rig: {
    feet: 20,
    span: [-6, 8.8],
    hips: [
      [3.6, 5],
      [-3.4, 5],
    ],
    shoulder: PIVOT.shoulder,
    neck: PIVOT.neck,
    gait: 'stalk',
    poseMs: POSE_MS,
    stance: 2,
    tick: [14, -31],
  },
};

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  const p = clamp01(t / 160);
  pose.arm = keyframes(p, [[0, 0], [0.15, 30], [0.4, -THROW_DEG], [1, 0]]);
  // the ticket leaves the hand and comes back once the cable has snapped home
  pose.ticketOut = t >= 24 && t < LASH_OUT_MS + LASH_BACK_MS - 5;
  pose.lash = t <= 0 ? 0 : t < LASH_OUT_MS ? easeOut(t / LASH_OUT_MS) : t < LASH_OUT_MS + LASH_BACK_MS ? 1 - smooth((t - LASH_OUT_MS) / LASH_BACK_MS) : 0;
  pose.card = t >= LASH_OUT_MS && t < LASH_OUT_MS + LASH_BACK_MS - 10;
  // the weight of the throw: he sits back for 40 ms, then leans into the lash
  const w = attackWeight(t, 230, 40);
  pose.lean = w.lean;
  pose.squashX = w.squashX;
  pose.squashY = w.squashY;
  return pose;
}

/** What this module remembers of one figure between frames: the fidget pose, the walk pose of the cord, the cord being out as the lash. */
interface Held {
  fid: number;
  walk: number;
  lashed: boolean;
}
const held = new WeakMap<Parts, Held>();
function heldOf(p: Parts): Held {
  let h = held.get(p);
  if (!h) {
    h = { fid: -1, walk: -1, lashed: false };
    held.set(p, h);
  }
  return h;
}

const about = (deg: number, at: readonly [number, number]): string => `rotate(${n2(deg)} ${at[0]} ${at[1]})`;

function drive({ e, p, pose, a, t, side, fx }: DriveCtx): void {
  // the hanging arm swings back and is flung forward: twice the pose's angle, as it turns about the shoulder at full length
  setPart(p, 'arm', p.named.arm, about(pose.arm * 2 * side, PIVOT.shoulder));
  const ticket = p.named.ticket;
  if (ticket) hide(ticket, pose.ticketOut);
  if (p.rims.ticket) hide(p.rims.ticket, pose.ticketOut);
  // the dragging cord is the lash while it is out
  const h = heldOf(p);
  const out = pose.lash > 0;
  const cable = p.named.cable;
  if (cable && out !== h.lashed) {
    h.lashed = out;
    hide(cable, out);
  }
  // the hand in the figure's frame, mirrored with the way it faces
  const hand = { x: (e.x ?? a.x) + (e.facing ?? 1) * HAND[0] * p.scale, y: (e.y ?? a.y) + HAND[1] * p.scale };
  fx.driveLash(a, pose, t, hand);
}

/** The fidget: the hand comes up to the ear cup and stays; he nods twice. 1 = the head is down. */
const FIDGET: readonly number[] = [0, 1, 0, 1, 0, 0];
const EAR_TF = about(-156, PIVOT.shoulder);
const NOD_TF = about(10, PIVOT.neck);
function fidgetPose(p: Parts, k: number): number {
  heldOf(p).fid = k;
  return 0;
}

/** The cord's swing in each walk pose, degrees about where it leaves the headset: +-12 one pose behind the legs, trailing by 5. */
const SWING: readonly number[] = [5, 17, 5, -7];

/**
 * Every frame: the fidget's arm and nod (the rig writes the arm and the head when a pose changes, so they are set after it), the
 * cord put back if an attack ended while it was out, and the cord's swing, written when the walk pose changes.
 */
function patch(e: Walker, p: Parts, timeMs: number): void {
  const h = heldOf(p);
  if (h.fid >= 0) {
    setPart(p, 'arm', p.named.arm, EAR_TF);
    if (FIDGET[h.fid]) setPart(p, 'head', p.named.head, NOD_TF);
  }
  if (h.lashed && !p.posed) {
    h.lashed = false;
    if (p.named.cable) hide(p.named.cable, false);
  }
  const walk = e.moving ? Math.floor((timeMs + p.motion.seed) / POSE_MS) % 4 : -1;
  if (walk === h.walk) return;
  h.walk = walk;
  setPart(p, 'cable', p.named.cable, walk < 0 ? '' : about(SWING[walk] ?? 0, PIVOT.cord));
}

/** A blow knocks the head back for the one held pose of the recoil. */
function flinch(p: Parts, on: boolean): void {
  setPart(p, 'head', p.named.head, on ? about(-9, PIVOT.neck) : '');
}

const f1 = (v: number): string => String(Math.round(v * 10) / 10);

/**
 * The things his skills leave on the page (S19), as strokes. A Formularz kontaktowy: the dotted rim of its area and a ruled form in the
 * middle (a heading rule, three lines, a checkbox). Muzyka w sluchawce: the dotted rim and three arcs of a stave round him, with two notes.
 * A recording on the floor (passive 9): a speech bubble with its tail.
 */
export function zoneParts(z: Zone): readonly string[] | null {
  const r = z.r;
  if (z.variant === 'formularz') {
    const w = r * 0.62;
    const h = r * 0.5;
    return [
      `~${circlePath(0, 0, r)}`,
      `M${f1(-w)} ${f1(-h)}H${f1(w)}V${f1(h)}H${f1(-w)}Z`,
      `M${f1(-w)} ${f1(-h * 0.45)}H${f1(w)}`,
      `M${f1(-w * 0.8)} ${f1(h * 0.05)}H${f1(w * 0.8)}M${f1(-w * 0.8)} ${f1(h * 0.42)}H${f1(w * 0.3)}`,
      `M${f1(w * 0.45)} ${f1(h * 0.28)}h${f1(w * 0.3)}v${f1(h * 0.3)}h${f1(-w * 0.3)}Z`,
    ];
  }
  if (z.variant === 'stave') {
    const arc = (k: number, from: number, to: number): string => {
      const rr = r * k;
      const a0 = (from * Math.PI) / 180;
      const a1 = (to * Math.PI) / 180;
      return `M${f1(Math.cos(a0) * rr)} ${f1(Math.sin(a0) * rr)}A${f1(rr)} ${f1(rr)} 0 0 1 ${f1(Math.cos(a1) * rr)} ${f1(Math.sin(a1) * rr)}`;
    };
    const note = (a: number, k: number): string => {
      const x = Math.cos((a * Math.PI) / 180) * r * k;
      const y = Math.sin((a * Math.PI) / 180) * r * k;
      return `M${f1(x - 3)} ${f1(y)}a3 2.2 0 1 0 6 0a3 2.2 0 1 0-6 0M${f1(x + 3)} ${f1(y)}V${f1(y - 11)}`;
    };
    return [`~${circlePath(0, 0, r)}`, arc(0.6, -150, 60), arc(0.68, -150, 60), arc(0.76, -150, 60), note(-70, 0.68), note(20, 0.68)];
  }
  if (z.variant === 'nagranie') return ['M-15-10H15V5H5L-1 12V5H-15Z', 'M-10-5H10M-10 0H4'];
  return null;
}

/** A chair (Przerwa techniczna) and a desk phone (Oddzwonimy), drawn about as high as the hero. */
export function summonParts(e: Summon): readonly string[] | null {
  if (e.variant === 'chair') return ['M-11-30V-1H11', 'M-11-1V17M11-1V17', 'M-11-17H9', 'M-14-1H14', '~M-16 20H16'];
  if (e.variant === 'phone') {
    return [
      'M-21 6V-1.5Q-21-12-9-12H9Q21-12 21-1.5V6H12V0Q12-4.5 7.5-4.5H-7.5Q-12-4.5-12 0V6Z',
      'M-24 9H24V18H-24Z',
      'M-9 9V18M9 9V18',
      '~M-15-19Q0-28 15-19',
      '~M-22-27Q0-40 22-27', // the bell, drawn from the first moment: it is going to ring
    ];
  }
  return null;
}

export const figure: HeroFigure = {
  def: figureDef,
  // inside the jacket, 3 units down-right of its middle: it leaves the contour on the front side only (ART-direction 2.4)
  wash: { cx: 3.2, cy: -2, r: 8.4, seed: 0x4802 },
  hue: 'brick',
  attackMs: 230,
  pose,
  drive,
  fidget: { poses: FIDGET.length, pose: fidgetPose },
  flinch,
  patch,
  zoneParts,
  summonParts,
};
