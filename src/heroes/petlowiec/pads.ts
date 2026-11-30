/**
 * The pad glyphs of the ten skills, by SkillIndex (ui/pads.ts), drawn from his own figure (figure.ts): the helmet open at the upper
 * left with its aerial and knob, the flat visor with two eyes in ink, the dashed echo round the back of the helmet, the chest panel
 * with its two half dials, the scribbled remark. Contour pen plain, detail pen "'", ink "#", dotted "~".
 */
import { glyphCircle as circ } from '../figureKit';
import type { HeroPadGlyphs } from '../module';

const n = (v: number): string => String(Math.round(v * 100) / 100);

/** His helmet about (cx, cy), open at the upper left, with the aerial and its knob; `s` -1 turns him to face left. */
function helmet(cx: number, cy: number, r: number, s = 1): string {
  const p = (x: number, y: number): string => `${n(cx + s * x * r)} ${n(cy + y * r)}`;
  return (
    `M${p(-0.595, -0.804)}A${r} ${r} 0 1 ${s > 0 ? 1 : 0} ${p(-0.804, -0.595)}` +
    `M${p(-0.255, -0.968)}L${p(-0.5, -1.72)}` +
    circ(Number(n(cx - s * 0.56 * r)), Number(n(cy - 1.9 * r)), Number(n(Math.max(0.9, 0.15 * r))))
  );
}

/** The flat visor of that helmet, open at the front where it meets the rim. */
function visor(cx: number, cy: number, r: number, s = 1): string {
  const p = (x: number, y: number): string => `${n(cx + s * x * r)} ${n(cy + y * r)}`;
  return `M${p(0.926, -0.383)}H${n(cx - s * 0.01 * r)}Q${p(-0.245, -0.383)} ${p(-0.245, -0.15)}V${n(cy + 0.19 * r)}Q${p(-0.245, 0.426)} ${p(-0.01, 0.426)}H${n(cx + s * 0.905 * r)}`;
}

/** The two eyes in the visor, the far one smaller. */
const eyes = (cx: number, cy: number, r: number, s = 1): string =>
  circ(Number(n(cx + s * 0.234 * r)), Number(n(cy + 0.03 * r)), Number(n(0.17 * r))) + circ(Number(n(cx + s * 0.7 * r)), Number(n(cy + 0.01 * r)), Number(n(0.13 * r)));

/** His echo: an arc round the back of the helmet, `k` helmet radii out (1.23 on the figure). */
const echo = (cx: number, cy: number, r: number, k = 1.23): string =>
  `M${n(cx - 0.87 * k * r)} ${n(cy + 0.5 * k * r)}A${n(k * r)} ${n(k * r)} 0 0 1 ${n(cx - 0.42 * k * r)} ${n(cy - 0.908 * k * r)}`;

/** His scribbled remark: the dash from (x, y), `w` wide. */
const dash = (x: number, y: number, w: number): string => `M${n(x)} ${n(y)}q${n(w / 4)} ${n(-w / 3)} ${n(w / 2)} 0t${n(w / 2)} 0`;
/** And its exclamation mark, `h` high, with the dot under it. */
const bang = (x: number, y: number, h: number): string => `M${n(x)} ${n(y)}q${n(-h / 8)} ${n(h / 2)} ${n(h / 12)} ${n(h)}M${n(x)} ${n(y + h * 1.45)}h.01`;

export const pads: HeroPadGlyphs = [
  // Przybycie: him in his helmet and suit, the chest panel with its dials, and two echoes of the helmet arriving behind him
  [
    helmet(4, -3, 8),
    "'" + visor(4, -3, 8),
    '#' + eyes(4, -3, 8),
    'M-2.6 5.4Q-5.6 9.6-5.4 15.6M11.6 4.8Q14 9 13 14.4',
    "'M-1.4 3.6Q4.4 6 10.2 3.2M1 8.4H9V13.6H1ZM1.6 12a1.5 1.5 0 0 1 3 0M5.4 12a1.5 1.5 0 0 1 3 0",
    '~' + echo(4, -3, 8),
    '~' + echo(4, -3, 8, 1.75),
  ],
  // Spor: two of him face to face, each with his own remark in a bubble
  [
    helmet(-10, 8, 6),
    "'" + visor(-10, 8, 6),
    '#' + eyes(-10, 8, 6),
    helmet(10, 8, 6, -1),
    "'" + visor(10, 8, 6, -1),
    '#' + eyes(10, 8, 6, -1),
    'M-16-18H-2V-9H-5L-6.6-5.4V-9H-16Z',
    'M16-18H2V-9H5L6.6-5.4V-9H16Z',
    "'" + dash(-13, -13.2, 8),
    bang(9, -16.4, 3),
  ],
  // Petla: the loop with its arrow, him in one eye of it and his echo in the other
  [
    'M-17 0C-17-14-3-14 0 0C3 14 17 14 17 0C17-14 3-14 0 0C-3 14-17 14-17 0',
    'M13.4 3.6L17-.8L19.8 3.8',
    helmet(-9.4, 1, 4.2),
    '#' + eyes(-9.6, 1, 4.6),
    '~' + circ(9.4, 0, 4.2),
  ],
  // Juz to bylo: the same remark said twice out of one helmet
  [
    helmet(0, 10, 6.4),
    "'" + visor(0, 10, 6.4),
    '#' + eyes(0, 10, 6.4),
    'M-18-17H-3V-7H-6L-7.6-3V-7H-18Z',
    'M18-17H3V-7H6L7.6-3V-7H18Z',
    "'" + dash(-16, -11.6, 7) + dash(5, -11.6, 7),
    bang(-6, -15, 3.2) + bang(15, -15, 3.2),
  ],
  // Odlozony start: the capsule he came in, his visor for a window and his aerial on top, a dotted fall line and the ground
  [
    'M-6.4-12Q0-19.4 6.4-12V-1Q0 4.6-6.4-1Z',
    'M-1.4-16.6L-3-20.4' + circ(-3.3, -21.4, 0.9),
    "'M6.4-10.4H0Q-2-10.4-2-8.6V-7Q-2-5.2 0-5.2H6.4M-6.4-2.6Q0 .6 6.4-2.6",
    '#' + circ(1.6, -7.8, 1) + circ(4.6, -7.9, 0.8),
    '~M0 7V14',
    'M-13 16.4H13',
    "'M-9 19l2-2.2M-3 19l2-2.2M3 19l2-2.2M9 19l2-2.2M-10.6-6l-2.4-3M10.6-6l2.4-3",
  ],
  // S20. Uwaga: him, and the remark sent off along a ruled line
  [
    helmet(-10, 7, 6.4),
    "'" + visor(-10, 7, 6.4),
    '#' + eyes(-10, 7, 6.4),
    dash(-3, -9.6, 12),
    bang(14, -15.4, 5.4),
    "'M-4-4.4H16",
    'M0 7H17M13 3.4L17 7L13 10.6',
  ],
  // Powtorzenie: the line he rules, and the same line left standing behind his echo, dotted, with its three crossbars
  [
    helmet(-10, -5, 5.6),
    "'" + visor(-10, -5, 5.6),
    '#' + eyes(-10, -5, 5.6),
    '~' + echo(-10, -5, 5.6, 1.36),
    'M-3-5H15M11-8.6L15-5L11-1.4',
    '~M-15 9H15',
    "'M-8 6V12M0 6V12M8 6V12",
  ],
  // Paradoks: his helmet as a clock face, twelve ticks and two hands, the dotted rim of its area beyond
  [
    helmet(0, 2, 10),
    "'M0-6.4V-5M8.4 2H7M0 10.4V9M-8.4 2H-7M4.2-5.3l-.5.9M7.3-2.2l-.9.5M7.3 6.2l-.9-.5M4.2 9.3l-.5-.9M-4.2 9.3l.5-.9M-7.3 6.2l.9-.5M-7.3-2.2l.9.5",
    'M0 2V-4.4M0 2L4.6 4.4',
    '#' + circ(0, 2, 1),
    '~M-11.6-9.4A16.6 16.6 0 1 0 6-14',
  ],
  // Opoznienie: his chest panel, one needle still where the other was (dotted), and the hourglass not yet run
  [
    'M-15-2H15V14H-15Z',
    'M-12.6 10a5.4 5.4 0 0 1 10.8 0M1.8 10a5.4 5.4 0 0 1 10.8 0M-12.6 10H12.6',
    'M-7.2 10l3-3.6M7.2 10l3-3.6',
    '~M7.2 10l-3-3.6',
    'M-4.4-18H4.4M-4.4-6H4.4M-3.6-18C-3.6-14-.6-13.4 0-12C.6-13.4 3.6-14 3.6-18M-3.6-6C-3.6-10-.6-10.6 0-12C.6-10.6 3.6-10 3.6-6',
    '#M-3-16.6Q0-11.6 3-16.6Z',
    "'M-15 1H15M17 2.6V16H-12.6",
  ],
  // Zamiana miejsc: him and his copy (dotted), each arrow pointing at the other's place
  [
    helmet(-8, -5, 5.6),
    "'" + visor(-8, -5, 5.6),
    '#' + eyes(-8, -5, 5.6),
    '~' + circ(8, 8, 5.6),
    "'M6.6 2.6L5.2-1.6" + circ(4.9, -2.6, 0.9),
    'M1-9H13M10-12L13-9L10-6',
    'M-1 12H-13M-10 9L-13 12L-10 15',
  ],
];
