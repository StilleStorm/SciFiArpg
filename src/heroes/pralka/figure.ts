/**
 * The Pralka's drawing and her motion, the reference hero of the rig (ART-1): a square cabinet in three-quarter view, sure of her
 * case, tilted 3 degrees forward. The porthole is her eye and the sock in the drum its pupil; the application form is held out in
 * front as evidence, the hose trails behind. She waddles (no knees), rolls the eye for a fidget, and a blow knocks the door ajar.
 */
import { n2 } from '../../render/svg';
import { circlePath, setPart, type DriveCtx, type FigureDef, type HeroFigure, type Parts } from '../figureKit';
import { attackWeight, clamp01, keyframes, LURCH, neutralPose, smooth, WHIP_AT_MS, WHIP_DRAW_MS, WHIP_ERASE_MS, WHIP_HOLD_MS, type HeroPose } from '../poseKit';

/** Where each part turns, in figure units: the drum about the middle of the porthole, the door on its hinge. */
const PIVOT = { drum: [2, -0.5], door: [-6.5, -0.5] } as const;

/**
 * A washing machine with opinions, a hose and a pending application. The front is x -11..17, the lit side panel recedes 6 units
 * up-left behind it; light from the upper left, so the only hatch is the 5-unit strip down the right edge and the kick plate.
 */
export const figureDef: FigureDef = {
  scale: 1.4,
  paper: ['M-17-22.5H11L17-20V12H-11L-17 9.5Z'],
  // mint enamel, the side in shade, a cream control panel, a plum kick plate
  dyes: [
    ['M-17-22.5H11L17-20V12H-11L-17 9.5Z', '#3f9c8c'],
    ['M-11-20H17V12H-11Z', '#7fd0bd'],
    ['M-17-22.5H11L17-20H-11Z', '#b5e6d8'],
    ['M-11-20H17V-15.4H-11Z', '#fbf4e1'],
    ['M-11 9H17V12H-11Z', '#7b4b84'],
    [circlePath(2, -0.5, 10.6), '#fbf4e1'],
  ],
  legDye: ['#5d3a66', '#7b4b84'],
  body: [
    // the cabinet in one line, open at the lit upper-left corner, two corners overshot; then the lint tuft and the hose behind
    'M-14.4-22.5H12.3M11-22.5L17-20V13.3M18.3 12H-11L-17 9.5V-20.4' +
      'M-6-22.5V-25.4M-9.2-25.2Q-6-29-2.8-25.6' +
      'M-17 2Q-24.6 2.4-24.6 9.6Q-24.6 16.4-30.4 16.4M-30.6 14.2V18.6',
    // the brow over the eye, set for an argument
    'M-5.6-13L9.8-10.7',
  ],
  detail: [
    // the edges of the front, the control panel, the kick plate; the drawer and its grip; the programme dial and its pointer; the hose clamp
    'M-11-20V13.2M-12.3-20H17M-11-15.4H17M-11 9H17' +
      'M6-19H14.4V-16.8H6ZM8.4-17.9h3.6' +
      `${circlePath(-5.6, -17.7, 1.7)}M-5.6-17.7l1-1.1` +
      'M-19.4 0.4v3.4',
  ],
  hatch: ['M12.2-15.4H17V9H12.2ZM-11 9H17V12H-11Z'],
  // rivets down the side panel, two lamps on the control panel
  dots: ['M-14-17h.01M-14-6h.01M-14 4.6h.01M-0.6-17.7h.01M2.2-17.7h.01'],
  circles: [],
  parts: {
    // the glass, and behind it the sock plastered to the drum: cuff and foot in solid ink, toward the side she faces. It is the pupil.
    drum: {
      in: 'torso',
      paper: [circlePath(2, -0.5, 8.3)],
      // the water stands in the lower half of the glass
      dyes: [
        [circlePath(2, -0.5, 8.3), '#e6f6f2'],
        ['M-6.1 1.6Q-2 -0.4 2 1.6Q6 3.4 10 1.6A8.3 8.3 0 0 1-6.1 1.6Z', '#a9dcd6'],
      ],
      ink: ['M4.6-5.4L8-5.9L8.2-4.5L4.8-4ZM4.9-3L8.2-3.5L8.3-0.6Q8.9 1 10.3 1.7L9.5 4.1Q5.6 4 5.1 0.6Z'],
      dots: ['M-2.6 3.2h.01'],
    },
    // the porthole ring, open at the upper left; a shade line inside its lower right, the glare, the hinge and the latch
    door: {
      in: 'torso',
      body: ['M-3.46-7.01A8.5 8.5 0 1 1-5.21-5'],
      detail: ['M7.9 2.2A6.5 6.5 0 0 1-2.2 4.5M-2.6-4Q-0.8-6.2 1.8-6.4M-8.2-2.4h1.7v3.8h-1.7ZM10.5-1.6h1.7v2.2h-1.7'],
    },
    // the near arm and the application: a sheet with a turned corner, three typed lines and the box for the stamp
    arm: {
      dyes: [['M31.6-18.3L33.8-16.4L31.9-16.1Z', '#c9a6d0']],
      paper: ['M23-17L31.6-18.3L33.8-16.4L35-4.4L24.6-2.9Z'],
      body: ['M17-3.6Q21.4-2.2 24.2-6.4M25.6-17.4L31.6-18.3L33.8-16.4L35-4.4L24.6-2.9L23.2-15'],
      detail: ['M31.6-18.3L31.9-16.1L33.8-16.4M26-13.4L31.8-14.2M26.3-10.8L32.1-11.6M26.6-8.2L29.6-8.6M30.6-7.6l2.5-.4.3 2.5-2.5.4Z'],
      dots: ['M24.4-6.4h.01'],
    },
  },
  // stout legs without knees, each one line with its boot: the far one stands 3 units inward and 1.5 up
  legs: [
    ['M-6.2 10.6V13.6L-6.9 16.5H2.6Q2.6 13.6-2.2 13.4V10.6', 'M6.2 11.4V15L5.4 18H16Q16 14.9 10.8 14.7V11.4'],
    ['M-6.2 10.6V13.6L-6.9 16.5H2.6Q2.6 13.6-2.2 13.4V10.6', 'M6.2 11.4V15L5.4 18H16Q16 14.9 10.8 14.7V11.4'],
  ],
  rig: {
    feet: 18,
    span: [-6.5, 15.5],
    hips: [
      [-4, 11],
      [8.6, 12],
    ],
    shoulder: [17, -3.6],
    gait: 'waddle',
    stance: 3,
    tick: [19, -25],
  },
};

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  // 320 ms: she sits back for 60 (squashed), surges 16 and holds, the drum turns one full revolution, the door swings open to a
  // sliver and back; then the follow-through and a settling lean back past upright
  const p = clamp01(t / 320);
  pose.lurch = LURCH * keyframes(p, [[0, 0], [0.15, -0.22], [0.3, 1], [0.55, 1], [1, 0]]);
  pose.drum = 360 * smooth(p);
  pose.door = 1 - 0.95 * keyframes(p, [[0, 0], [0.3, 1], [0.65, 1], [1, 0]]);
  const w = attackWeight(t, 320, WHIP_AT_MS);
  pose.lean = w.lean;
  pose.squashX = w.squashX;
  pose.squashY = w.squashY;
  // the whip: laid down as the body surges, fully drawn for 180 ms, then rubbed out from its root
  pose.draw = clamp01((t - WHIP_AT_MS) / WHIP_DRAW_MS);
  pose.erase = clamp01((t - WHIP_AT_MS - WHIP_DRAW_MS - WHIP_HOLD_MS) / WHIP_ERASE_MS);
  return pose;
}

const drumTf = (deg: number): string => (deg === 0 ? '' : `rotate(${n2(deg)} ${PIVOT.drum[0]} ${PIVOT.drum[1]})`);
const doorTf = (open: number): string => (open === 1 ? '' : `translate(${PIVOT.door[0]} ${PIVOT.door[1]}) scale(${n2(open)} 1) translate(${-PIVOT.door[0]} ${-PIVOT.door[1]})`);

function drive({ p, pose, side }: DriveCtx): void {
  setPart(p, 'drum', p.named.drum, drumTf(pose.drum * side));
  setPart(p, 'door', p.named.door, doorTf(pose.door));
}

/** The fidget: the drum makes a quarter turn (the eye rolls down), the cabinet shudders, the eye comes back. */
const FIDGET: readonly (readonly [number, number])[] = [
  [30, 0.7],
  [60, -0.7],
  [90, 0.5],
  [90, -0.3],
  [90, 0],
  [45, 0],
];
function fidgetPose(p: Parts, k: number): number {
  const f = FIDGET[k];
  setPart(p, 'drum', p.named.drum, drumTf(f ? f[0] : 0));
  return f ? f[1] : 0;
}

/** A blow knocks the door ajar for the one held pose of the recoil. */
function flinch(p: Parts, on: boolean): void {
  setPart(p, 'door', p.named.door, doorTf(on ? 0.62 : 1));
}

export const figure: HeroFigure = {
  def: figureDef,
  // inside the cabinet, 4 units down-right of its middle: it leaves the contour on the right side only (ART-direction 2.4)
  wash: { cx: 4, cy: -2, r: 14, seed: 0x4801 },
  hue: 'indigo',
  attackMs: 320,
  foam: true,
  stroke: 'whip',
  pose,
  drive,
  fidget: { poses: FIDGET.length, pose: fidgetPose },
  flinch,
};
