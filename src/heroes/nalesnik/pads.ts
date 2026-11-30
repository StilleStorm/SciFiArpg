/**
 * The pad glyphs of the ten skills, by SkillIndex (ui/pads.ts), drawn from his own figure (figure.ts): the disc lying in three-quarter
 * view with one edge folded over (the flap in ink), its craters open at the lit side and its face; the same disc standing on its
 * edge to roll; the flag on its mound; the pebble on its dotted orbit. Contour pen plain, detail pen "'", ink "#", dotted "~".
 */
import { glyphCircle as circ } from '../figureKit';
import type { HeroPadGlyphs } from '../module';

const n = (v: number): string => String(Math.round(v * 100) / 100);

/** The lying disc about (cx, cy), `k` times the figure's: round the rim, open at the lit upper left, straight along the fold. */
function disc(cx: number, cy: number, k: number): string {
  const p = (x: number, y: number): string => `${n(cx + k * x)} ${n(cy + k * y)}`;
  const a = `A${n(23 * k)} ${n(12.6 * k)} 0 0 1 `;
  return `M${p(-19.29, -6.86)}${a}${p(21.61, -4.31)}L${p(11.5, 10.91)}${a}${p(-20.85, -5.33)}`;
}
/** Its folded flap, in shade. */
function flap(cx: number, cy: number, k: number): string {
  const p = (x: number, y: number): string => `${n(cx + k * x)} ${n(cy + k * y)}`;
  return `M${p(21.61, -4.31)}Q${p(8.4, -1.2)} ${p(11.5, 10.91)}Z`;
}
/** A crater: an ellipse open at the lit upper left. */
const crater = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${n(cx - rx * 0.62)} ${n(cy - ry * 0.78)}A${n(rx)} ${n(ry)} 0 1 1 ${n(cx - rx * 0.93)} ${n(cy - ry * 0.36)}`;
/** The three craters of the lying disc. */
const craters = (cx: number, cy: number, k: number): string =>
  crater(cx - 13.8 * k, cy - 2.2 * k, 4.2 * k, 2.3 * k) + crater(cx + 12.6 * k, cy - 8 * k, 2.8 * k, 1.5 * k) + crater(cx - 6.4 * k, cy + 7 * k, 3.6 * k, 2 * k);
/** Its face: the two eyes (ink at this size), the brow held high, the small satisfied mouth. */
const eyes = (cx: number, cy: number, k: number): string => circ(Number(n(cx - 2.6 * k)), Number(n(cy - 1.5 * k)), Number(n(1.5 * k))) + circ(Number(n(cx + 6.1 * k)), Number(n(cy - 2 * k)), Number(n(1.3 * k)));
function face(cx: number, cy: number, k: number): string {
  const p = (x: number, y: number): string => `${n(cx + k * x)} ${n(cy + k * y)}`;
  return `M${p(-6, -6.2)}Q${p(-2.9, -8)} ${p(0.1, -6.4)}M${p(0.2, 4)}H${n(cx + 3.9 * k)}L${p(5.5, 2.7)}`;
}

/** The disc standing on its edge about (cx, cy), half height `r`: the narrow face, open at the lit side, and the edge beside it. */
function wheel(cx: number, cy: number, r: number): string {
  const w = n(r * 0.35);
  const p = (x: number, y: number): string => `${n(cx + r * x)} ${n(cy + r * y)}`;
  return `M${p(-0.242, -0.719)}A${w} ${n(r)} 0 0 1 ${p(0, -1)}H${n(cx + r * 0.13)}A${w} ${n(r)} 0 0 1 ${p(0.13, 1)}H${n(cx)}A${w} ${n(r)} 0 0 1 ${p(-0.274, -0.616)}`;
}
/** That edge, in shade. */
function edge(cx: number, cy: number, r: number): string {
  const w = n(r * 0.35);
  const p = (x: number, y: number): string => `${n(cx + r * x)} ${n(cy + r * y)}`;
  return `M${p(0, -1)}H${n(cx + r * 0.13)}A${w} ${n(r)} 0 0 1 ${p(0.13, 1)}H${n(cx)}A${w} ${n(r)} 0 0 0 ${p(0, -1)}Z`;
}

/** His flag from the mound at (x, y): the pole `h` high, the pennant flying forward. */
const flagPole = (x: number, y: number, h: number): string => `M${n(x)} ${n(y)}V${n(y - h)}M${n(x - 2.4)} ${n(y + 0.5)}q2.4-1.7 4.8 0`;
const pennant = (x: number, y: number, h: number): string => `M${n(x)} ${n(y - h + 0.3)}l${n(h * 0.42)} ${n(h * 0.115)}L${n(x)} ${n(y - h * 0.77)}Z`;

/** His pebble about (cx, cy), `k` times the figure's. */
function pebble(cx: number, cy: number, k = 1): string {
  const p = (x: number, y: number): string => `${n(cx + k * x)} ${n(cy + k * y)}`;
  return `M${p(-2.4, 0.2)}Q${p(-2.2, -2.2)} ${p(0.2, -2.3)}Q${p(2.6, -2)} ${p(2.4, 0.4)}Q${p(2, 2.4)} ${p(-0.2, 2.3)}Q${p(-2.4, 2.2)} ${p(-2.4, 0.2)}Z`;
}

export const pads: HeroPadGlyphs = [
  // Orbita: the disc up on its edge and rolling, its craters, the lines of its speed, the pebble caught behind it
  [
    wheel(6, -1, 15),
    '#' + edge(6, -1, 15),
    "'" + crater(3.4, -8, 1.5, 2.4) + crater(4.2, 1.6, 1.8, 3) + crater(3, 9.4, 1.2, 2) + 'M-12 14.6H16',
    '~M-17-8H-4',
    '~M-13 0H-3',
    '~M-17 8H-4',
    '#' + pebble(-17, 0, 0.8),
  ],
  // Grawitacja wlasna: the disc lying with its face on, and three pebbles falling onto it
  [
    disc(0, 6, 0.66),
    '#' + flap(0, 6, 0.66),
    "'" + craters(0, 6, 0.66),
    '#' + eyes(0, 6, 0.66),
    face(0, 6, 0.66),
    '#' + pebble(-13, -13, 0.8) + pebble(1, -17.6, 0.7) + pebble(14, -11, 0.8),
    '~M-11.6-10.6L-8.4-6M1-14.6V-7M12.4-8.6L10-5',
  ],
  // Wniosek o status: his flag planted on its mound, the pennant up, and the radius where he is a planet (dotted)
  [
    "'" + flagPole(-3, 11, 28),
    pennant(-3, 11, 28),
    'M-13 14.6Q-3 9 8 14.6',
    "'M-9 17l2-2.6M-3 17l2-2.6M3 17l2-2.6",
    '~M-18 6A18.6 18.6 0 0 1-9-11M18 6A18.6 18.6 0 0 0 12-9',
  ],
  // Plywy: the disc small in the middle, the tide ring round it (dotted), two waves going out and a pebble coming in
  [
    disc(0, 0, 0.36),
    '#' + flap(0, 0, 0.36),
    '#' + eyes(0, 0, 0.42),
    '~M-12 0A12 7.4 0 1 0 12 0A12 7.4 0 1 0-12 0',
    'M-13-11Q-9-15-5-12.4T3-12.4T12-12',
    'M-13 12Q-9 8-5 10.6T3 10.6T12 11',
    '#' + pebble(-16.6, 2.6, 0.7) + pebble(17, -2, 0.7),
  ],
  // Ksiezyc: the disc with its flag and the pebble out on its dotted orbit
  [
    '~M-18 3A18 10.6 0 1 0 18 3A18 10.6 0 1 0-18 3',
    disc(0, 3, 0.5),
    '#' + flap(0, 3, 0.5),
    "'" + craters(0, 3, 0.5),
    '#' + eyes(0, 3, 0.5),
    "'" + flagPole(1.6, -2.4, 14),
    pennant(1.6, -2.4, 14),
    '#' + pebble(-15.6, -2.3, 1.2),
  ],
  // S21. Krawedz: the disc standing on its edge on a ground rule, the short roll toward it (dotted) and the touch
  [
    wheel(2, 0, 13.6),
    '#' + edge(2, 0, 13.6),
    'M-15 13.6H17',
    "'M-12 17l2-3.4M-5 17l2-3.4M2 17l2-3.4M9 17l2-3.4",
    '~M-17-3H-7',
    '~M-17 5H-9',
    "'M10-10l4.4-3.4M11.6-2H17M10 6l4 2.6",
  ],
  // Pierscien: the disc inside a band of debris (two dotted ellipses) with his pebbles in it
  [
    disc(0, 0, 0.3),
    '#' + flap(0, 0, 0.3),
    '#' + eyes(0, 0, 0.36),
    '~M-18 0A18 8 0 1 0 18 0A18 8 0 1 0-18 0',
    '~M-12 0A12 5 0 1 0 12 0A12 5 0 1 0-12 0',
    '#' + pebble(-14.6, -4, 0.8) + pebble(15, 3.6, 0.9) + pebble(3, -7.6, 0.6) + pebble(-6, 6.6, 0.6),
  ],
  // Zaokraglenie: the flat disc below and the round planet it becomes above, face and crater kept, an arrow between
  [
    disc(0, 13, 0.5),
    '#' + flap(0, 13, 0.5),
    'M-4.52-15.11A7.6 7.6 0 1 1-6.11-13.52',
    "'" + crater(-3.6, -6.4, 1.8, 1.4) + 'M5.6-7.6A6 6 0 0 1 .4-3',
    '#' + circ(-1.4, -11.4, 0.9) + circ(3.2, -11.6, 0.8),
    'M0 5.4V1M-2.6 3L0 .4L2.6 3',
  ],
  // Upadek na powierzchnie: the arc of the hop (dotted), the disc landed flat on a rule and the slap at its two ends
  [
    '~M-17-4Q-8-19 3-3',
    disc(3, 8, 0.56),
    '#' + flap(3, 8, 0.56),
    "'" + craters(3, 8, 0.56),
    '#' + eyes(3, 8, 0.56),
    "'M-15 16.6H19M-11.6 12l-3.4 2M17.6 12.6l3 1.6M-12 7.6l-3.6-.6",
  ],
  // Zmiana orbity: the pebble leaving its old orbit (dotted) for a new one round the disc, with an arrow
  [
    disc(3, 5, 0.34),
    '#' + flap(3, 5, 0.34),
    '#' + eyes(3, 5, 0.4),
    '#' + pebble(-15, 11, 1.1),
    '~M-15 7Q-18-10 8-11',
    'M4-16L11-11L5-6',
    "'M-11 13.6Q0 18 12 13",
  ],
];
