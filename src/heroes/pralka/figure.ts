/** The Pralka's drawing and her auto-attack animation: the lurch, the turning drum, the swinging door, the whip of ink. */
import { n2 } from '../../render/svg';
import { circlePath, setPart, type DriveCtx, type FigureDef, type HeroFigure } from '../figureKit';
import { clamp01, keyframes, LURCH, neutralPose, smooth, WHIP_AT_MS, WHIP_DRAW_MS, WHIP_ERASE_MS, WHIP_HOLD_MS, type HeroPose } from '../poseKit';

/** a washing machine with opinions, a hose and a pending application */
export const figureDef: FigureDef = {
  scale: 1.4,
  body: [
    'M-17-21H17V12H-17Z', // cabinet
    'M-17-13H17', // control panel
    'M3-18.5H13V-15.5H3Z', // detergent slot
    'M-14-9L-8-7.5M14-9L8-7.5', // brows
    'M-5 9.5Q0 7.5 5 9.5', // mouth
    'M0-21V-25M-3-25Q0-28.5 3-25', // lint tuft
    'M-17-6Q-25-5-26 3', // left arm
    'M17-6Q25-8 27-1', // right arm
    'M24-1L33-3L34 9L25 11Z', // application form
    'M-17 6Q-24 9-22 15Q-20 19-15 17', // hose
  ],
  detail: [
    'M26 2.5L32 1.5M26.5 5.5L32.5 4.5M27 8.2L30 7.7', // typed lines
    'M28.6-2.4L29.4-4.2L31-4.4', // the paper clip
    'M-15-19h.01M15-19h.01M-15 10h.01M15 10h.01M7-17h.01M10-17h.01', // rivets and dials
    'M-11-20.2V-19.4M-13.2-17H-14M-11-13.8V-14.6M-8.8-17H-8M-12.6-18.6l.5.5M-9.4-18.6l-.5.5', // ticks of the programme dial
    'M-11-17L-12.1-18.3', // its pointer
    'M-17-10.5H-11.5M-14.2-10.5V12', // panel seam down the side
    'M-15.6-8h.01M-15.6-4h.01M-15.6 0h.01M-15.6 4h.01M-15.6 8h.01', // rivets along the seam
    `M-21.2 6.1L-18.6 9.1M-22.2 7.1L-19.6 10.1${circlePath(-18.1, 9.9, 0.6)}`, // hose clamp, its screw
    'M4-17h8', // the drawer's grip
    'M-12 12V14M12 12V14', // adjustable feet
    'M-17 12H17', // the plinth
  ],
  hatch: ['M10-12H17V12H10Z', 'M-17 12H17V14H-17Z'],
  circles: [
    [-11, -17, 2.2],
    [-5, -17, 1.5],
    [-26, 4, 1.6],
    [27, -1, 1.4],
  ],
  parts: {
    // the drum turns in the attack (a sock and a button make the turning visible); the door swings on its hinge
    drum: {
      hatchCircles: [[0, -2, 6]],
      // a striped sock plastered to the drum, heel and toe, and a button
      detail: ['M-4.6-5.8L-1-6.8L-0.2-1.8Q0.6 0.9 3.8 1.5L3.4 4.4Q-2 4.6-3.6 0.8Z', 'M-4.2-4.2L-0.7-5M-3.9-2.2L-0.3-3', 'M4.6-3.4h.01'],
    },
    // porthole, glare on the glass, the hinge and the latch
    door: { circles: [[0, -2, 8.5]], detail: [circlePath(0, -2, 6.8), 'M-3.5-4.5Q-1-6.5 2-5.5', 'M-9.4-5h1.6v2h-1.6ZM-9.4 1h1.6v2h-1.6Z', 'M8.2-3.2h1.6v2.4h-1.6Z'] },
  },
  legs: [
    ['M-8 14L-9 17.5L-12 18.5', 'M8 14L9 17L12 17'],
    ['M-8 14L-6 17L-9 18.5', 'M8 14L11 17.5L14 18.5'],
  ],
};

/** Where each part turns, in figure units. */
const PIVOT = { drum: [0, -2], door: [-8.5, -2] } as const;

export function pose(t: number): HeroPose {
  const pose = neutralPose();
  // 320 ms: the body surges 16 and holds, the drum turns one full revolution, the door swings open to a sliver and back
  const p = clamp01(t / 320);
  pose.lurch = LURCH * keyframes(p, [[0, 0], [0.28, 1], [0.55, 1], [1, 0]]);
  pose.drum = 360 * smooth(p);
  pose.door = 1 - 0.95 * keyframes(p, [[0, 0], [0.3, 1], [0.65, 1], [1, 0]]);
  // the whip: laid down as the body surges, fully drawn for 180 ms, then rubbed out from its root
  pose.draw = clamp01((t - WHIP_AT_MS) / WHIP_DRAW_MS);
  pose.erase = clamp01((t - WHIP_AT_MS - WHIP_DRAW_MS - WHIP_HOLD_MS) / WHIP_ERASE_MS);
  return pose;
}

function drive({ p, pose, side }: DriveCtx): void {
  setPart(p, 'drum', p.named.drum, `rotate(${n2(pose.drum * side)} ${PIVOT.drum[0]} ${PIVOT.drum[1]})`);
  setPart(p, 'door', p.named.door, `translate(${PIVOT.door[0]} ${PIVOT.door[1]}) scale(${n2(pose.door)} 1) translate(${-PIVOT.door[0]} ${-PIVOT.door[1]})`);
}

export const figure: HeroFigure = {
  def: figureDef,
  wash: { cx: 0, cy: -4, r: 21, seed: 0x4801 },
  hue: 'indigo',
  attackMs: 320,
  foam: true,
  stroke: 'whip',
  pose,
  drive,
};
