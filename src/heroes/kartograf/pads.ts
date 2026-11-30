/**
 * The pad glyphs of the ten skills, by SkillIndex (ui/pads.ts), drawn from his own figure (figure.ts): the range pole with its
 * pennant, marks and spike, the theodolite on it with its lens forward and its eyepiece toward him, the wide hat with its band,
 * the satchel with its flap. Contour pen plain, detail pen "'", ink "#", dotted "~".
 */
import { glyphCircle as circ } from '../figureKit';
import type { HeroPadGlyphs } from '../module';

const n = (v: number): string => String(Math.round(v * 100) / 100);

/** His range pole standing at x from `top` to the spike at `foot`, with the pennant flying forward from the top, `k` times the figure's. */
const pole = (x: number, top: number, foot: number, k = 1): string =>
  `M${n(x)} ${n(top)}V${n(foot)}M${n(x)} ${n(top + 0.4 * k)}l${n(9.9 * k)} ${n(1.2 * k)}l${n(-3.6 * k)} ${n(1.8 * k)}l${n(3.2 * k)} ${n(2.2 * k)}l${n(-9.5 * k)} ${n(0.8 * k)}`;

/** The marks on the pole, every `step` from `from`, `count` of them. */
function marks(x: number, from: number, step: number, count: number): string {
  let d = '';
  for (let i = 0; i < count; i++) d += `M${n(x - 1.6)} ${n(from + i * step)}h3.2`;
  return d;
}

/** His theodolite about (cx, cy), the lens toward +x and the eyepiece toward him, `k` times the figure's. */
const theodolite = (cx: number, cy: number, k = 1): string =>
  `M${n(cx - 4.7 * k)} ${n(cy - 2.6 * k)}h${n(8.2 * k)}v${n(6.3 * k)}M${n(cx + 4.6 * k)} ${n(cy + 2.6 * k)}h${n(-8.1 * k)}v${n(-5.2 * k)}` +
  `M${n(cx + 3.5 * k)} ${n(cy - 1.4 * k)}h${n(3.2 * k)}v${n(2.8 * k)}h${n(-3.2 * k)}M${n(cx - 3.5 * k)} ${n(cy)}h${n(-1.6 * k)}`;

/** His hat about (cx, cy): the brim as a closed leaf, the crown open at the lit side, `k` times the figure's. */
function hat(cx: number, cy: number, k = 1): string {
  const p = (x: number, y: number): string => `${n(cx + k * x)} ${n(cy + k * y)}`;
  return (
    `M${p(-12.4, 1.4)}Q${p(1, -3.8)} ${p(13.6, 0.1)}Q${p(7.6, 2.2)} ${p(1, 1.8)}Q${p(-6, 2.4)} ${p(-12.4, 1.4)}Z` +
    `M${p(-5.8, -1)}L${p(-5.3, -4)}M${p(-4.4, -7)}Q${p(-2.4, -8.6)} ${p(0.4, -7.2)}Q${p(3.4, -8.6)} ${p(5.6, -6.4)}L${p(6.6, -0.8)}`
  );
}
/** The band of that hat. */
const band = (cx: number, cy: number, k = 1): string => `M${n(cx - 5.5 * k)} ${n(cy - 3 * k)}Q${n(cx + 0.6 * k)} ${n(cy - 4.4 * k)} ${n(cx + 6.3 * k)} ${n(cy - 2.8 * k)}`;

export const pads: HeroPadGlyphs = [
  // Triangulacja: the pole with its pennant and the theodolite on it, the line of sight leaving the lens through two marks
  [
    pole(-9, -18, 17, 0.8),
    theodolite(-9, -1.6, 1.1),
    '#' + circ(-2.4, -1.6, 0.7),
    "'" + marks(-9, 5.6, 4.4, 3) + 'M-14 17H-4',
    'M2-1.6H18',
    "'M8-4.6V1.4M14-4.6V1.4",
    'M14.6-5L18-1.6L14.6 1.8',
  ],
  // Teren nieistniejacy: an area staked out with his pole, its edge dotted, ground that is not there hatched thin
  [
    '~M-17 7A17 8.4 0 1 0 17 7A17 8.4 0 1 0-17 7',
    pole(-2, -19, 7, 0.9),
    "'" + marks(-2, -8, 4.4, 3),
    "'M-11 5.6l3-3M-8 10.4l3-3M4 10.6l3-3M8 6.4l3-3M2 4.4l2-2",
    '#' + circ(-2, 7, 0.9),
  ],
  // Korekta: the pole pulled up and planted again a step on, the error left standing where it was (dotted) and struck through
  [
    pole(7, -18, 14, 0.8),
    "'" + marks(7, -6, 5, 3) + 'M2 14H13',
    '~M-10-12V14',
    'M-15 3L-5-3',
    "'M-15 14H-5",
    'M-7-17Q-1-22 4-16.6M1.6-19.8L4.2-16.4L.4-15.6',
  ],
  // Skala 1:1: the pole laid flat as the rule, its marks and pennant, and 1:1 written over it
  [
    'M-18 5H18M-18 9H18M-18 5V9M18 5V9',
    "'M-12 5V9M-6 5V9M0 5V9M6 5V9M12 5V9",
    '#M-12 5H-6V9H-12ZM0 5H6V9H0Z',
    'M-9.6-13.4L-7.4-15V-5',
    'M5.4-13.4L7.6-15V-5',
    '#' + circ(-0.6, -12, 0.8) + circ(-0.6, -7.4, 0.8),
    "'M-13 13.4H13M-13 12V14.8M13 12V14.8",
  ],
  // Legenda: the frame of the legend, its three signs (his pennant, his hat, a spot height) each with its ruled explanation
  [
    'M-13-14H13V13H-13ZM-15-11.6V15H10.6',
    'M-10-11.6V-5.4M-10-11.4l5.4.8l-2 1.1l1.8 1.3l-5.2.5',
    hat(-6.6, 1.6, 0.34),
    '#' + circ(-7, 8, 1.2),
    "'" + circ(-7, 8, 2.7),
    "'M0-8.6H10M0 .4H10M0 8H6",
  ],
  // S20. Pomiar: the eyepiece view of the theodolite, cross hairs on a mark of the pole
  [
    circ(0, 0, 14),
    "'M0-14V14M-14 0H14M-9.6-6Q-8.6-9.4-5.4-10.4",
    pole(5, -10, 10, 0.5),
    "'" + marks(5, -3, 3.6, 3),
  ],
  // Przekroj: five lines of sight fanned from the theodolite on its pole
  [
    theodolite(0, 10, 0.9),
    'M0 15V19',
    'M-5.6 6.4L-17-5',
    'M-2.6 5L-9-13.6',
    'M0 5V-17',
    'M2.6 5L9-13.6',
    'M5.6 6.4L17-5',
  ],
  // Granica: a double ruled border between two of his poles, and a crosser stopped (dotted) in front of it
  [
    pole(3, -19, 17, 0.6),
    'M-3-13V17',
    "'M-3-8H3M-3-1H3M-3 6H3M-3 13H3",
    '#M-3-8H3V-1H-3ZM-3 6H3V13H-3Z',
    '~M-18 2H-10',
    'M-12.6-2L-8.6 2L-12.6 6',
  ],
  // Punkt odniesienia: the pole planted as a benchmark, pennant up, its triangle on the ground and the radius (dotted)
  [
    pole(0, -19, 10, 0.8),
    'M0-3L9 10H-9Z',
    '#' + circ(0, 5.6, 1.2),
    "'M-15 13H15M-12 16l2-3M-6 16l2-3M0 16l2-3M6 16l2-3",
    '~M-17 6A17 17 0 0 1-7-10M17 6A17 17 0 0 0 11-8',
  ],
  // Roza wiatrow: a four-point compass rose, its lit halves left paper, north under his hat
  [
    'M0-9L3.4-3.4L15 2L3.4 5.4L0 18L-3.4 5.4L-15 2L-3.4-3.4Z',
    '#M0-9V2H-15L-3.4-3.4ZM0 18V2H15L3.4 5.4Z',
    hat(0, -12, 0.62),
    "'" + band(0, -12, 0.62),
  ],
];
