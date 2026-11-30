/**
 * The pad glyphs of the ten skills, by SkillIndex (ui/pads.ts), drawn from her own figure (figure.ts): the porthole ring open at the
 * upper left, the sock in the drum in solid ink, the cabinet with its lint tuft, the programme dial, the hose with its end bar, the
 * application sheet. Contour pen plain, detail pen "'", ink "#", dotted "~".
 */
import { glyphCircle as circ } from '../figureKit';
import type { HeroPadGlyphs } from '../module';

const n = (v: number): string => String(Math.round(v * 100) / 100);

/** The porthole ring about (cx, cy), open at the upper left like the one on her front. */
const ring = (cx: number, cy: number, r: number): string =>
  `M${n(cx - 0.642 * r)} ${n(cy - 0.766 * r)}A${r} ${r} 0 1 1 ${n(cx - 0.848 * r)} ${n(cy - 0.53 * r)}`;

/** The sock (cuff, then leg and foot), centred on (cx, cy), `k` times the one in her drum. */
function sock(cx: number, cy: number, k: number): string {
  const p = (x: number, y: number): string => `${n(cx + k * x)} ${n(cy + k * y)}`;
  return (
    `M${p(-2.8, -4.5)}L${p(0.6, -5)}L${p(0.8, -3.6)}L${p(-2.6, -3.1)}Z` +
    `M${p(-2.5, -2.1)}L${p(0.8, -2.6)}L${p(0.9, 0.3)}Q${p(1.5, 1.9)} ${p(2.9, 2.6)}L${p(2.1, 5)}Q${p(-1.8, 4.9)} ${p(-2.3, 1.5)}Z`
  );
}

export const pads: HeroPadGlyphs = [
  // Wirowanie: the porthole with the sock in it, the glare and the shade line, two arrows turning it
  [ring(0, 0, 11), '#' + sock(4, 0, 1.3), "'M8 3A8.5 8.5 0 0 1-3 8M-6-5Q-4-8-1-8.4", 'M-17-8A19 19 0 0 1-6-17M-8-19L-6-17L-9-14', 'M17 8A19 19 0 0 1 6 17M8 19L6 17L9 14'],
  // Piana: suds heaped over the porthole, a glare on the two big ones
  [ring(-6, 7, 8), '#' + sock(-3, 7, 0.85), circ(6, -2, 5.5), circ(-4, -9, 4.2), circ(12, 8, 3.4), circ(5, -13, 2.4), circ(14, -9, 1.6), "'M2.6-3.6Q3.6-6 6-6.4M-6.4-10Q-5.6-11.8-3.8-12"],
  // Odwirowanie: the whole cabinet thrown forward, tuft and feet and all, three strokes of speed behind it
  [
    'M-3.4-9.4H10L13.4-8V10.2M14.2 9.6H-2L-5.4 8.2V-8M2 9.6V13H5M9 9.6V13H12',
    "'M-2-8V9.6M-2-8H13.4M-2-5.5H13.4M1-9.4V-11.5M-1-11.3Q1-13.8 3-11.5M-12 15H16",
    "'M10.9-2l2.3-2.3M10.9 2l2.3-2.3M10.9 6l2.3-2.3",
    ring(5.1, 2.7, 4.7),
    '#' + sock(6.6, 2.7, 0.55),
    'M-19-4H-9M-17 1H-9M-19 6H-9',
  ],
  // the door swung open on its hinge and the wet sock flying out of the drum
  ['M-13-7A3 9 0 1 0-13 11A3 9 0 1 0-13-7', ring(1, 2, 9), "'M-10 2H-8M7.4 5.4A7 7 0 0 1-2 8.3", '#' + sock(12, -12, 1), 'M4-9L6-14', 'M11-2L16-4'],
  // a section sign typed on her application sheet, the corner turned, the lower corner in shade
  [
    'M-8-16H7L12-11V16H-12V-12',
    "'M7-16V-11H12M5 16L12 9M8.5 16L12 12.5",
    'M4.8-6.2C3-10.4-5.4-9.8-4.8-5.6C-4.2-2 4.2-2.6 4.2 1',
    'M-4.8 8.2C-3 12.4 5.4 11.8 4.8 7.6C4.2 4-4.2 4.6-4.2 1',
    'M-4.2 1C-4.2-.8 4.2-.8 4.2 1',
  ],
  // S19. Plukanie: the porthole half full, the sock riding above the water line
  [ring(0, 0, 13), 'M-12 3Q-9 0-6 3T0 3T6 3T12 3', "'M-9 7H9M-6 10.5H6", '#' + sock(1, -5.6, 0.95)],
  // Program 90: her programme dial turned a quarter, the drawer beside it, steam over it
  [
    circ(-5, 5, 9),
    'M-5 5H2',
    '#' + circ(-5, 5, 1.2),
    "'M-5-6.5V-8.2M6.5 5H8.2M-5 16.5V18M-16.5 5H-18M1.5 8.5A7 7 0 0 1-8 11.3M12 2.5H16",
    'M10 0H18V5H10Z',
    'M-8-10Q-5-13-8-16Q-11-18-8-20',
    'M1-10Q4-13 1-16Q-2-18 1-20',
  ],
  // Tryb oszczedny: the porthole pencilled in, one sock, and the arrow down
  ['~' + ring(0, -1, 14), '#' + sock(0, -6, 0.9), 'M0 2V11M-4 7L0 11L4 7'],
  // Zmiana programu: the dial and two arrows chasing round it
  [circ(0, 0, 5), 'M0 0L2.6-2.6', "'M0-6.8V-8.2M6.8 0H8.2M0 6.8V8.2M-6.8 0H-8.2", 'M-11 0A11 11 0 0 1 9-7', 'M9-7L10-13M9-7L3-6', 'M11 0A11 11 0 0 1-9 7', 'M-9 7L-10 13M-9 7L-3 6'],
  // Odpompowanie: her hose with its clamp and end bar, a drop, the puddle and its ripple
  ['M-17-15Q-17-3-8-3Q-1-3-1 3M-4 3.5H2', "'M-18.6-9h3.2M-6 13A6 1.8 0 1 0 6 13", 'M-1 6q-2 3 0 4q2-1 0-4', 'M-16 13A16 4.5 0 1 0 16 13A16 4.5 0 1 0-16 13'],
];
