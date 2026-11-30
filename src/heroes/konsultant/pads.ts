/**
 * The pad glyphs of the ten skills, by SkillIndex (ui/pads.ts), drawn from his own figure (figure.ts): the kinked cord and its
 * two-pin plug, the headset band with the ear cup and the microphone in ink, the spectacles, the ticket pad with its binding strip
 * and number box. Contour pen plain, detail pen "'", ink "#", dotted "~".
 */
import { glyphCircle as circ } from '../figureKit';
import type { HeroPadGlyphs } from '../module';

const n = (v: number): string => String(Math.round(v * 100) / 100);

/** His kinked cord from (x, y) by (dx, dy): `k` half-waves of amplitude `amp`, as on the figure. */
function cord(x: number, y: number, dx: number, dy: number, k: number, amp: number): string {
  const sx = dx / k;
  const sy = dy / k;
  const len = Math.hypot(sx, sy) || 1;
  let d = `M${n(x)} ${n(y)}q${n(sx / 2 - (sy / len) * amp)} ${n(sy / 2 + (sx / len) * amp)} ${n(sx)} ${n(sy)}`;
  for (let i = 1; i < k; i++) d += `t${n(sx)} ${n(sy)}`;
  return d;
}

/** An ink oval (ear cup, microphone, note head). */
const oval = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${n(cx - rx)} ${n(cy)}a${rx} ${ry} 0 1 0 ${n(2 * rx)} 0a${rx} ${ry} 0 1 0 ${n(-2 * rx)} 0`;

export const pads: HeroPadGlyphs = [
  // an hourglass on hold, its sand run down, standing on the cord that ends in the plug
  [
    'M-8-16H8M-8 9H8M-7-16C-7-8-1-5.5 0-3.5C-1-1.5-7 1-7 9M7-16C7-8 1-5.5 0-3.5C1-1.5 7 1 7 9',
    '#M-4.5 8.4Q0 2 4.5 8.4Z',
    "'M0-3V3M-4-9.5H4",
    cord(-15, 14, 22, 0, 6, 2.2),
    'M7 12H11.5V16H7ZM11.5 13H14M11.5 15H14',
  ],
  // the cord leaves its plug, climbs and is turned aside as an arrow
  ['M-15.5 11H-10.5V15.5H-15.5ZM-14.2 15.5V18M-11.8 15.5V18', cord(-13, 11, 0, -13, 5, 2.2), 'M-13-2Q-13-11-3-11H11', 'M6-17L12-11L6-5', "'M-19 19H-7"],
  // his headset: band, near ear cup and microphone in ink, the spectacles under it, the cord leaving the cup
  [
    'M-11 2Q-12-15 1-15Q12-15 11 1',
    '#' + oval(-11, 5.5, 3, 4.5),
    oval(11, 4.5, 2.2, 3.6),
    'M-10 10Q-6 16.5 3 15.5',
    '#' + oval(5.2, 15.3, 2.4, 1.8),
    "'" + circ(-2, 3, 3.2) + circ(6, 3, 2.8) + 'M1.2 3H3.2',
    cord(-13.5, 9.5, -3, 8, 4, 2),
  ],
  // his pad of tickets: binding strip, three typed lines, the number box, the thickness of the pad in shade
  [
    'M-7-15.6L10-17L13 13L-8 16L-10.6-12',
    'M13 13L15.2 14.8L-5.8 17.9L-8 16',
    "'M-10-10.4L10.5-12.2M-6-5.5L7-6.7M-5.6-1.5L4-2.4M-5.2 2.5L0 2",
    'M2 5.6L8.4 5L9 10.4L2.6 11Z',
    "'M-4 17.2l1.6-1.4M1 16.5l1.6-1.4M6 15.8l1.6-1.4M11 15l1.6-1.4",
  ],
  // the cord cut: plug and kinks on one side of the bar, the rest of the line dotted
  ['M-17-3H-12V3H-17ZM-17-1.4H-19.5M-17 1.4H-19.5', cord(-12, 0, 9, 0, 3, 2.4), 'M-2 9L3-9', '~M6 0H17', "'M3.5 5l3 2M-3-6l-3-2"],
  // Zgloszenie przyjete: a ticket off the pad, thrown, and its second arc (dotted) to the next one
  ['M-14-6.4L-4-8L-3 7L-16 9L-17.4-5.9', "'M-17-2.6L-3.7-4.6M-13.5 1.5L-7 .6M-13.2 4.6L-9.6 4.1", '~M-1-7Q7-18 14-7', 'M9.6-10.6L14-7L8.6-5.4'],
  // Formularz kontaktowy: a sheet with its corner turned, three typed rules and the box ticked
  ['M-9-16H8L13-11V16H-13V-12', "'M8-16V-11H13M9.6-14.4l1.8 1.8M-8-7H6M-8-2H8M-8 3H-1", 'M2 6H8.5V12.5H2Z', 'M3.6 9L5.4 11L10.5 4.5'],
  // Muzyka w sluchawce: the ear cup on its band and cord, a stave coming out of it with two notes
  [
    'M-11-3Q-11-15 1-16',
    '#' + oval(-11, 3, 3.6, 5.6),
    cord(-11, 8.6, -3, 8, 4, 2),
    "'M-4-3H17M-4 2H17M-4 7H17",
    'M5 9.5V-10L14-8V7.5',
    '#' + oval(2.4, 9.8, 2.7, 2),
    '#' + oval(11.4, 7.8, 2.7, 2),
  ],
  // Przerwa techniczna: the swivel chair with the headset hung on its back, and the step away (dotted)
  [
    'M-8-13H-5V1H-8ZM-9 3H8V6H-9ZM0 6V11M-8 15L0 11L8 15',
    "'M-6 6l2-3M-2 6l2-3M2 6l2-3M6 6l1.6-2.4",
    'M-11-10Q-11-18-6.5-18Q-2-18-2-11',
    '#' + oval(-11.4, -8, 2, 3),
    cord(-11.6, -5, -2, 13, 5, 1.8),
    '~M11-6H18',
    'M15-10L18-6L15-2',
  ],
  // Oddzwonimy: a handset on his cord and plug, and two arcs of its ring (dotted)
  [
    'M-16 7V2Q-16-5-8-5H8Q16-5 16 2V7H10V3Q10 0 7 0H-7Q-10 0-10 3V7Z',
    "'M-4-2.5H4",
    cord(13, 7, -13, 9, 6, 2),
    'M0 14H-4.5V18H0ZM-4.5 15H-7M-4.5 17H-7',
    '~M-9-10Q0-16 9-10',
    '~M-14-15Q0-24 14-15',
  ],
];
