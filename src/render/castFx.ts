/**
 * What each skill looks like when it lands: one idea per skill, taken from office and appliance life, cut from paper in the colour of
 * the argument (render/cutPaper.ts has the scissors and the player). Pure: numbers in, held poses out, so every drawing is tested and
 * can be laid on a sheet without the game. Aimed drawings lie along x (the way the skill goes); the others stand upright round (0, 0).
 */
import type { DamageType } from '../combat/damage';
import type { GameEvents } from '../core/events';
import { ARG_SIGN } from './palette';
import {
  arcPiece,
  arcs,
  arrow,
  blades,
  bubble,
  cut,
  disc,
  moveSign,
  pen,
  polar,
  put,
  ring,
  scallops,
  shards,
  smear,
  star,
  strip,
  TAU,
  type Piece,
  type Pose,
  type Pt,
} from './cutPaper';

export interface CastArgs {
  /** The radius the skill really reaches, units (0: it has none). */
  r: number;
  /** The length of an aimed one. */
  len: number;
  type: DamageType;
}
export type Draw = (a: CastArgs) => readonly Pose[];
export type FxKind = GameEvents['skill:fx']['kind'];

const sign = (type: DamageType, x: number, y: number, k: number): Piece => ['mark', moveSign(ARG_SIGN[type], x, y, k)];
const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [-x, y]);

// ---------- things from the laundry, the office and the map room, each about its own middle ----------

const SHIRT: readonly Pt[] = [[-9, -17], [-4, -13], [4, -13], [9, -17], [24, -8], [18, 4], [12, 0], [12, 19], [-12, 19], [-12, 0], [-18, 4], [-24, -8]];
const SOCK: readonly Pt[] = [[-7, -18], [6, -18], [6, 2], [18, 9], [19, 16], [12, 20], [-3, 14], [-8, 6]];
const PANTS: readonly Pt[] = [[-12, -19], [12, -19], [16, 19], [4, 20], [0, -4], [-4, 20], [-16, 19]];
const TOWEL: readonly Pt[] = [[-11, -19], [10, -16], [13, 0], [8, 18], [-13, 16], [-9, 0]];
/** The handset of a desk telephone, 124 wide. */
const HANDSET: readonly Pt[] = [
  [-62, 4], [-60, -16], [-48, -28], [-24, -33], [24, -33], [48, -28], [60, -16], [62, 4], [60, 17], [50, 21], [31, 19], [25, 12], [25, -4], [18, -11], [-18, -11], [-25, -4], [-25, 12], [-31, 19], [-50, 21], [-60, 17],
];
/** A rubber stamp standing on its plate at y = 0. */
const STAMP: readonly Pt[] = [[-38, 0], [-38, -15], [-28, -23], [-11, -27], [-7, -42], [-16, -54], [-15, -68], [-6, -77], [7, -77], [16, -68], [17, -54], [8, -42], [12, -27], [29, -23], [38, -15], [38, 0]];
/** The capsule he arrived in, its base at y = 0. */
export const CAPSULE: readonly Pt[] = [[-30, 6], [-17, -10], [-18, -48], [-12, -68], [0, -80], [12, -68], [18, -48], [17, -10], [30, 6], [16, 2], [9, 8], [-9, 8], [-16, 2]];

/** Scissors with the crossing at (0, 0), blades up, opened by `open` radians each way. */
function scissors(open: number, x: number, y: number, a: number, k: number): { steel: string; grips: string } {
  let steel = '';
  let grips = '';
  for (const side of [-1, 1]) {
    const half: Pt[] = [[-7, 14], [-9, 0], [-5, -52], [2, -62], [9, 0], [7, 14]];
    const at = side < 0 ? half : mirror(half);
    const turned = put(at, 0, 0, side * open);
    steel += cut(put(turned, x, y, a, k));
    const grip = put(disc(17, -side * 13, 30, 10), 0, 0, side * open);
    const hole = put(disc(9, -side * 13, 30, 8).reverse(), 0, 0, side * open);
    grips += cut(put(grip, x, y, a, k)) + cut(put(hole, x, y, a, k));
  }
  return { steel, grips };
}

/** A flag on its pole, the foot at (0, 0): `h` tall, the cloth to the right, `wave` lifts its end. */
function flag(h: number, w: number, wave: number): { pole: string; cloth: string } {
  return {
    pole: cut([[-3, 0], [-3, -h - 6], [3, -h - 6], [3, 0]]),
    cloth: cut([[3, -h], [w * 0.5, -h + 5 + wave], [w, -h - 2], [w * 0.78, -h * 0.76], [w, -h * 0.52], [w * 0.5, -h * 0.46 + wave], [3, -h * 0.5]]),
  };
}

/** Pores of a pancake or craters of a moon. */
const pores = (x: number, y: number, r: number): string => bubble(x - r * 0.35, y - r * 0.3, r * 0.2) + bubble(x + r * 0.38, y + r * 0.05, r * 0.15) + bubble(x - r * 0.12, y + r * 0.45, r * 0.13);

// ---------- Pralka ----------

/** Wirowanie: the drum at 1400 turns: a wheel of torn blades flung out to the rim, turned a third of the way at every pose. */
const wirowanie: Draw = ({ r }) => {
  const step = 0.62;
  return [
    { ms: 50, under: [['arg', blades(r * 0.2, r * 0.72, 6, 0.9, 1, 0)], ['sheet', cut(disc(r * 0.4))]] },
    { ms: 60, under: [['arg', blades(r * 0.24, r, 6, 1.25, 1.05, step)], ['sheet', blades(r * 0.2, r * 0.74, 6, 1.1, 0.62, step + 0.42)]] },
    { ms: 70, under: [['arg', blades(r * 0.24, r * 1.02, 6, 1.35, 1.05, step * 2)], ['sheet', blades(r * 0.2, r * 0.8, 6, 1.2, 0.6, step * 2 + 0.42)], ['pen', arcsPen(r * 1.1, 3, 0.9, 0.3)]] },
    { ms: 70, under: [['arg', blades(r * 0.44, r * 1.02, 6, 1.3, 0.72, step * 3)], ['pen', arcsPen(r * 1.12, 3, 0.8, 1)]] },
    { ms: 70, under: [['arg', blades(r * 0.7, r * 1.04, 6, 0.95, 0.42, step * 3.7)]] },
    { ms: 50, under: [['arg', blades(r * 0.88, r * 1.06, 6, 0.6, 0.2, step * 4.2)]] },
  ];
};
/** Speed lines: `n` thin arcs round the middle. */
function arcsPen(r: number, n: number, span: number, turn: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    d += pen(Array.from({ length: 6 }, (_, k) => polar(r, a + (span * k) / 5)));
  }
  return d;
}

/** Pranie wstepne: a bank of fat round foam rolls out from under the door and stays as the ring of bubbles on her. */
const piana: Draw = ({ r }) => {
  const bank = (k: number, turn: number): string => scallops(r * k, 9, 1.16, turn, 0, 2, 0.92);
  const loose = (k: number, turn: number, n: number, b: number): string => Array.from({ length: n }, (_, i) => polar(r * k, turn + (i / n) * TAU)).map(([x, y], i) => bubble(x, y, b * (i % 2 ? 0.7 : 1))).join('');
  const shine = (k: number, turn: number): string => Array.from({ length: 9 }, (_, i) => turn + ((i + 0.5) / 9) * TAU).map((a) => pen(Array.from({ length: 4 }, (_, j) => polar(9, a - 0.9 + j * 0.6, ...polar(r * k, a))))).join('');
  return [
    { ms: 50, under: [['arg', bank(0.8, 0)], ['sheet', bank(0.56, 0.3)]] },
    { ms: 70, under: [['arg', bank(1.36, 0.2)], ['sheet', bank(1.05, 0.5)], ['pen', shine(1.02, 0.5)]], over: [['sheet', loose(0.98, 0.7, 3, 15)]] },
    { ms: 80, under: [['arg', bank(1.5, 0.35)], ['sheet', bank(1.2, 0.72)], ['pen', shine(1.18, 0.72)]] },
    { ms: 80, under: [['arg', bank(1.32, 0.45)], ['sheet', bank(1.1, 0.85) + loose(1.72, 0.4, 5, 10)]] },
    { ms: 80, under: [['sheet', loose(1.35, 0.6, 7, 12)]] },
    { ms: 60, under: [['sheet', loose(1.6, 0.7, 5, 7)]] },
  ];
};

/** The wash, thrown: a shirt, a sock, trousers and a towel at their places along a fan. `t` 0..1 is how far they have flown. */
function wash(len: number, spread: number, t: number, k: number, spin: number): string {
  const load: [readonly Pt[], number, number, number][] = [
    [SHIRT, 0.9, -0.56, 0.4],
    [SOCK, 1.02, 0.1, -0.9],
    [PANTS, 0.86, 0.84, 1.2],
    [TOWEL, 0.54, 0.24, 2],
    [SOCK, 0.52, -1, -2.2],
  ];
  return load.map(([p, out, side, turn]) => cut(put(p, ...polar(len * out * t, side * spread), turn + spin * (side < 0 ? -1 : 1), k))).join('');
}

/** Odwirowanie: she goes like a spun drum and the load of laundry is flung out behind her in a fan. */
const odwirowanie: Draw = ({ len }) => {
  const L = Math.max(60, len);
  const back = (t: number, k: number, spin: number): string => cut(put(SHIRT, L * 0.42, -34 * t, 0.5 + spin, k)) + cut(put(SOCK, L * 0.2, 36 * t, -0.8 - spin, k)) + cut(put(PANTS, L * 0.66, 40 * t, 1 + spin, k)) + cut(put(TOWEL, L * 0.1, -30 * t, 2 - spin, k));
  return [
    { ms: 50, under: [['arg', cut(smear(-34, L * 0.5, 62, 40, 4))], ['sheet', cut(disc(27))]] },
    { ms: 70, under: [['arg', cut(smear(-20, L + 14, 76, 46, 5))], ['sheet', back(0.75, 1, 0)]] },
    { ms: 70, under: [['arg', cut(smear(L * 0.18, L + 20, 66, 52, 4))], ['sheet', back(1.25, 1.12, 0.5)]] },
    { ms: 80, under: [['arg', cut(star(28, 60, 10, 0.2, 5, L, 0))], ['sheet', back(1.6, 1.1, 1)]] },
    { ms: 70, under: [['arg', shards(38, 74, 8, 0.4, 0.16, L, 0)], ['sheet', back(1.8, 0.9, 1.4)]] },
    { ms: 50, under: [['sheet', back(1.95, 0.6, 1.8)]] },
  ];
};

/** Otwarcie bebna: the round door swings open and the wet load comes out in a torn wedge. */
const beben: Draw = ({ r }) => {
  const half = (35 * Math.PI) / 180;
  /** The wedge: a torn front between two radii. */
  const wedge = (r0: number, r1: number, k = 1): Pt[] => {
    const out: Pt[] = [];
    const n = 9;
    for (let i = 0; i <= n; i++) out.push(polar(r1 * (i % 2 ? 0.86 : 1), -half * k + (2 * half * k * i) / n));
    out.push(polar(r0, half * k * 0.7), polar(r0, -half * k * 0.7));
    return out;
  };
  const rays = (r0: number, r1: number): string => [-0.72, 0, 0.72].map((s) => cut(arcPiece(r0, r1, half * s - 0.13, half * s + 0.13, 1))).join('');
  return [
    { ms: 60, under: [['arg', cut(wedge(14, r * 0.52, 0.8))], ['sheet', cut(disc(34, 22, 0))], ['ink', cut(disc(22, 24, 0))]] },
    { ms: 70, under: [['arg', cut(wedge(14, r * 0.96))], ['sheet', wash(r, half * 0.75, 0.66, 1, 0)]] },
    { ms: 80, under: [['arg', cut(wedge(r * 0.26, r * 1.05))], ['sheet', wash(r, half * 0.85, 0.9, 1.15, 0.5)]] },
    { ms: 80, under: [['arg', rays(r * 0.62, r * 1.06)], ['sheet', wash(r, half * 0.95, 1.03, 1.15, 0.9)]] },
    { ms: 80, under: [['arg', rays(r * 0.92, r * 1.08)], ['sheet', wash(r, half, 1.08, 0.95, 1.1)]] },
    { ms: 60, under: [['sheet', wash(r, half, 1.1, 0.7, 1.2)]] },
  ];
};

/** A sheet of a form, `w` by `h`, a dog's ear at the right top. */
const form = (w: number, h: number): Pt[] => [[-w / 2, -h / 2], [w / 2 - 22, -h / 2 + 2], [w / 2, -h / 2 + 24], [w / 2 - 2, h / 2], [-w / 2 + 3, h / 2 - 3]];
/** Its ruled lines. */
function ruled(w: number, h: number, from = 0): string {
  let d = '';
  for (let y = -h / 2 + 34 + from; y < h / 2 - 12; y += 19) d += `M${Math.round(-w / 2 + 15)} ${Math.round(y)}H${Math.round(w / 2 - 15 - ((y * 7) % 23))}`;
  return d;
}
/** The rosette of an official seal: a wheel with `n` teeth. */
function seal(r: number, n: number, turn = 0, depth = 0.09): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    out.push(polar(r, a - 0.3 * (TAU / n)), polar(r, a + 0.2 * (TAU / n)), polar(r * (1 - depth), a + 0.32 * (TAU / n)), polar(r * (1 - depth), a + 0.58 * (TAU / n)));
  }
  return out;
}
const sealRing = (r0: number, r1: number, n: number, turn = 0): string => cut(seal(r1, n, turn)) + cut(disc(r0, 0, 0, 12, 0, 0.01).reverse());

/** Wniosek o osobowosc: the application itself, unfolded over the whole seal of the office. */
const osobowosc: Draw = ({ r, type }) => {
  const w = r * 1.56;
  const h = r * 1.16;
  return [
    { ms: 60, under: [['arg', cut(seal(r * 0.62, 12))], ['sheet', cut(form(w * 0.34, h * 0.9))]] },
    { ms: 70, under: [['arg', cut(seal(r * 1.02, 12, 0.1))], ['sheet', cut(form(w * 0.8, h)) ], ['pen', ruled(w * 0.8, h) + `M0 ${Math.round(-h / 2)}V${Math.round(h / 2)}`]] },
    { ms: 110, under: [['arg', cut(seal(r, 12, 0.1))], ['sheet', cut(form(w, h))], ['pen', ruled(w, h, 19)], sign(type, -w / 2 + 30, -h / 2 + 30, 2.6)] },
    { ms: 90, under: [['arg', sealRing(r * 0.72, r, 12, 0.2)], ['sheet', cut(form(w * 0.9, h * 0.84))], ['pen', ruled(w * 0.9, h * 0.84, 10)]] },
    { ms: 80, under: [['arg', sealRing(r * 0.84, r, 12, 0.3)]] },
    { ms: 60, under: [['arg', arcs(r * 0.9, r, 9, 0.6, 0.3)]] },
  ];
};

// ---------- Konsultant ----------

/** Prosze czekac: a telephone handset comes down on the one who is to wait; the hold music plays round it. */
const prosze: Draw = () => {
  const wavesAt = (r: number, turn: number): string => arcs(r, r + 11, 4, 0.55, turn, 3);
  return [
    { ms: 60, under: [['arg', cut(star(20, 44, 9, 0, 3))]], over: [['arg', cut(put(HANDSET, 0, -58, -0.34))]] },
    { ms: 80, under: [['sheet', cut(star(38, 74, 11, 0.2, 4))]], over: [['arg', cut(put(HANDSET, 0, -4, 0.1, 1.08))]] },
    { ms: 80, under: [['sheet', cut(star(34, 64, 11, 0.4, 5))], ['arg', cut(put(HANDSET, 0, 26, 0.04, 1.1)) + wavesAt(76, 0.35)]] },
    { ms: 90, under: [['arg', cut(put(HANDSET, 0, 30, -0.05, 1.1)) + wavesAt(88, 0.7)]] },
    { ms: 80, under: [['arg', cut(put(HANDSET, 0, 31, 0.03, 1.02)) + wavesAt(98, 1.05)]] },
  ];
};

/** Przekierowuje: one call goes in, three arrows of the switchboard come out, and turn on each other. */
const przekierowuje: Draw = ({ r }) => {
  const spread = 0.52;
  const tree = (reach: number, w: number): string => [-spread, 0, spread].map((a) => {
    const [x, y] = polar(reach, a);
    return cut(arrow(18, a * 22, x, y, w, w * 2.7));
  }).join('');
  const heads = (reach: number, turn: readonly number[], k: number): string => [-spread, 0, spread].map((a, i) => cut(put([[-30, -11], [-6, -11], [-6, -27], [28, 0], [-6, 27], [-6, 11], [-30, 11]], ...polar(reach, a), turn[i] ?? 0, k))).join('');
  return [
    { ms: 50, under: [['arg', cut(arrow(8, 0, r * 0.52, 0, 26, 62))]] },
    { ms: 70, under: [['arg', tree(r * 0.86, 17)]] },
    { ms: 90, under: [['arg', tree(r * 1.03, 19)]] },
    { ms: 80, under: [['arg', heads(r * 0.86, [0.5, 0, -0.5], 1.1)]] },
    { ms: 90, under: [['arg', heads(r * 0.84, [1.5, 2.6, -1.5], 1.1)]] },
    { ms: 60, under: [['arg', heads(r * 0.8, [1.7, 3, -1.7], 0.75)]] },
  ];
};

/** Czy moge jeszcze w czyms pomoc: the bell on the counter, pressed once. */
const pomoc: Draw = ({ type }) => {
  const dome = (w: number, h: number): Pt[] => [...Array.from({ length: 9 }, (_, i): Pt => [-Math.cos((i / 8) * Math.PI) * w, 28 - Math.sin((i / 8) * Math.PI) * h])];
  const base = (w: number): string => cut([[-w, 30], [w, 30], [w - 5, 45], [-w + 5, 45]]);
  const ding = (r0: number, w: number, share: number): string => {
    let d = '';
    for (const a of [-2.62, -1.85, -1.29, -0.52]) d += cut(arcPiece(r0, r0 + w, a - share / 2, a + share / 2, 3));
    return d;
  };
  return [
    { ms: 50, under: [['arg', cut(dome(64, 88))], ['ink', base(76)]] },
    { ms: 70, under: [['arg', cut(dome(82, 62))], ['ink', base(88)], ['sheet', cut(arcPiece(80, 88, -2.5, -0.64, 6))]] },
    { ms: 80, under: [['arg', cut(dome(74, 86))], ['ink', base(82)], ['sheet', ding(98, 17, 0.52)], sign(type, -47, 6, 1.8)] },
    { ms: 80, under: [['arg', cut(dome(77, 80))], ['ink', base(82)], ['sheet', ding(116, 15, 0.5)], sign(type, -48, 7, 1.8)] },
    { ms: 80, under: [['arg', cut(dome(74, 84))], ['ink', base(82)], ['sheet', ding(134, 10, 0.42)], sign(type, -47, 6, 1.8)] },
    { ms: 60, under: [['arg', cut(dome(60, 60))], ['ink', base(66)]] },
  ];
};

/** Numer sprawy: the big rubber stamp comes down; the number it leaves is the stamp's own (zone `numer`). */
const numer: Draw = () => {
  const tool = (y: number, a: number, k: number): string => cut(put(STAMP, 0, y, a, k));
  const plate = (y: number, k: number): string => cut(put([[-40, 0], [40, 0], [40, 9], [-40, 9]], 0, y, 0, k));
  const frame = (k: number, a: number): string => cut(put([[-62, -40], [60, -42], [62, 40], [-60, 42]], 0, 0, a, k)) + cut(put([[-50, 30], [50, 29], [49, -30], [-51, -29]], 0, 0, a, k));
  return [
    { ms: 60, over: [['arg', tool(-56, -0.16, 1.15)], ['ink', plate(-56, 1.15)]] },
    { ms: 80, under: [['arg', frame(1.12, 0.02)], ['ink', shards(74, 104, 10, 0.3, 0.1)]], over: [['arg', tool(16, 0.02, 1.25)], ['ink', plate(16, 1.25)]] },
    { ms: 70, under: [['arg', frame(1.12, 0.02) + tool(-66, 0.14, 1.15)], ['ink', plate(-66, 1.15)]] },
    { ms: 90, under: [['arg', frame(1.1, -0.03)]] },
    { ms: 80, under: [['arg', frame(1.16, -0.08)]] },
  ];
};

/** The cord of a telephone from x0 to x1: a coil. */
const cord = (x0: number, x1: number, amp: number, turns: number, w: number): Pt[] => strip(Array.from({ length: turns * 4 + 1 }, (_, i): Pt => [x0 + ((x1 - x0) * i) / (turns * 4), Math.sin((i / 2) * Math.PI) * amp]), w);

/** Rozlaczenie: the cord of the call and the scissors. */
const rozlaczenie: Draw = ({ len }) => {
  const L = Math.max(70, len);
  const at = L * 0.56;
  const cutters = (open: number, y: number): [Piece, Piece] => {
    const s = scissors(open, at, y, 0, 2.05);
    return [['sheet', s.steel], ['arg', s.grips]];
  };
  return [
    { ms: 60, under: [['arg', cut(cord(10, L, 11, 3, 15))], ...cutters(0.56, 84)] },
    { ms: 60, under: [['arg', cut(cord(10, L, 6, 3, 16))], ...cutters(0.38, 52)] },
    { ms: 100, under: [['arg', cut(cord(6, at - 18, 18, 2, 16)) + cut(cord(at + 18, L + 8, 18, 2, 16))], ...cutters(0.02, 42), ['pen', shardPen(at, 0, 30, 58, 5)]] },
    { ms: 80, under: [['arg', cut(cord(0, at - 44, 24, 1, 16)) + cut(cord(at + 46, L + 28, 24, 1, 16))], ...cutters(0.05, 58)] },
    { ms: 80, under: [['arg', cut(cord(-4, at * 0.4, 24, 1, 12)) + cut(cord(L * 0.96, L + 40, 24, 1, 12))], ...cutters(0.26, 80)] },
  ];
};
/** A few short lines thrown off a cut at (x, y), upward. */
function shardPen(x: number, y: number, r0: number, r1: number, n: number): string {
  return Array.from({ length: n }, (_, i) => -Math.PI + ((i + 0.5) / n) * Math.PI).map((a) => pen([polar(r0, a, x, y), polar(r1, a, x, y)])).join('');
}

// ---------- Petlowiec ----------

/** Przybycie przed wyjazdem: a door is cut in the page, he comes out of it before he went in, and it shuts. */
const przybycie: Draw = () => {
  const w = 84;
  const h = 128;
  const hole = cut([[-w / 2, -h / 2 - 10], [w / 2, -h / 2 - 12], [w / 2 + 1, h / 2 - 12], [-w / 2 + 1, h / 2 - 10]]);
  /** The leaf hangs on the left edge; `open` 0 shut, 1 flat on the page. */
  const leaf = (open: number): string => {
    const x = w / 2 - w * 1.75 * open;
    const lift = Math.sin(open * Math.PI * 0.8) * 17;
    return cut([[-w / 2, -h / 2 - 10], [x, -h / 2 - 11 - lift], [x, h / 2 - 11 + lift], [-w / 2, h / 2 - 10]]);
  };
  const knob = (open: number): string => bubble(w / 2 - 12 - w * 1.5 * open, 4, 4.5);
  return [
    { ms: 50, under: [['arg', leaf(0)], ['pen', knob(0)]] },
    { ms: 60, under: [['ink', hole], ['arg', leaf(0.36)]] },
    { ms: 100, under: [['ink', hole], ['arg', leaf(0.95)], ['sheet', cut([[-w / 2 + 8, h / 2 - 14], [w / 2 - 6, h / 2 - 14], [w * 0.95, h / 2 + 22], [-w * 0.72, h / 2 + 22]])], ['pen', knob(0.95)]] },
    { ms: 80, under: [['ink', hole], ['arg', leaf(0.8)], ['pen', knob(0.8)]] },
    { ms: 70, under: [['ink', hole], ['arg', leaf(0.3)]] },
    { ms: 70, under: [['arg', leaf(0)], ['pen', knob(0)]] },
  ];
};

/** A balloon that shouts: a jagged rim and a tail. */
function shout(r: number, turn: number, seed: number, tail = true): Pt[] {
  const pts = star(r * 0.76, r, 12, turn, seed);
  if (tail) pts.splice(4, 2, polar(r * 0.7, turn + 0.95), polar(r * 1.24, 1.22), polar(r * 0.68, turn + 1.55));
  return pts;
}
/** Spor: two balloons shout at once and the row splits them down the middle. */
const spor: Draw = ({ r, type }) => {
  const talk = (k: number, dx: number): string => [-0.34, 0, 0.34].map((y, i) => pen(Array.from({ length: 7 }, (_, j): Pt => [dx + (j - 3) * r * (i === 1 ? 0.17 : 0.13) * k, y * r * k + (j % 2 ? -5 : 5)]))).join('');
  /** One half of the balloon, torn along a zigzag. */
  const halfOf = (side: number, out: number, k: number): string => {
    const rim = Array.from({ length: 8 }, (_, i) => polar(r * k * (i % 2 ? 0.78 : 1), -Math.PI / 2 + side * (0.12 + (i / 7) * (Math.PI - 0.24))));
    const rip = Array.from({ length: 6 }, (_, i): Pt => [(i % 2 ? 1 : -1) * 9, r * k * (0.75 - (i / 5) * 1.5)]);
    return cut([...rim, ...rip].map(([x, y]): Pt => [x + side * out, y]));
  };
  return [
    { ms: 50, under: [['arg', cut(shout(r * 0.6, 0, 2))]] },
    { ms: 70, under: [['arg', cut(shout(r * 1.02, 0.15, 3))], ['sheet', cut(shout(r * 0.72, 0.4, 4, false))], ['pen', talk(0.8, 0)]] },
    { ms: 80, under: [['arg', cut(shout(r, 0.4, 5))], ['sheet', cut(shout(r * 0.78, 0.1, 6, false))], ['pen', talk(0.95, 0)], sign(type, -r * 0.46, -r * 0.42, 1.7)] },
    { ms: 80, under: [['arg', halfOf(-1, 7, 1) + halfOf(1, 7, 1)]] },
    { ms: 80, under: [['arg', halfOf(-1, 20, 0.92) + halfOf(1, 20, 0.92)]] },
    { ms: 60, under: [['arg', shards(r * 0.72, r * 1.05, 9, 0.2, 0.14)]] },
  ];
};

/** Petla: a strip of paper goes the way he came, loops once and is pulled through; its head arrives with him. */
const petla: Draw = ({ len }) => {
  const L = Math.max(90, len);
  const R = Math.max(36, Math.min(66, L * 0.36));
  const N = 34;
  /** A point of the way: straight, once round above the line, straight. */
  const way = (t: number): Pt => {
    const inn = 0.3;
    const out = 0.7;
    if (t < inn) return [(t / inn) * L * 0.5, 0];
    if (t > out) return [L * 0.5 + ((t - out) / (1 - out)) * L * 0.5, 0];
    const a = Math.PI / 2 - ((t - inn) / (out - inn)) * TAU;
    return [L * 0.5 + Math.cos(a) * R, -R + Math.sin(a) * R];
  };
  const ribbon = (t0: number, t1: number, w: number): Pt[] => {
    const n = Math.max(3, Math.round(N * (t1 - t0)));
    return strip(Array.from({ length: n + 1 }, (_, i) => way(t0 + ((t1 - t0) * i) / n)), w);
  };
  /** The loop is cut in two, so that the way out lies over the way in. */
  const both = (t0: number, t1: number, w: number, head: boolean): Piece[] => {
    const mid = Math.min(t1, Math.max(t0, 0.55));
    const [ex, ey] = way(t1);
    const [bx, by] = way(Math.max(t0, t1 - 0.02));
    const a = Math.atan2(ey - by, ex - bx);
    return [['arg', t0 < mid ? cut(ribbon(t0, mid, w)) : ''], ['arg', (t1 > mid ? cut(ribbon(mid - 0.02, t1, w)) : '') + (head ? cut(put([[-12, -31], [32, 0], [-12, 31]], ex, ey, a)) : '')]];
  };
  return [
    { ms: 50, under: both(0, 0.42, 26, true) },
    { ms: 60, under: both(0, 0.72, 28, true) },
    { ms: 80, under: both(0.02, 1, 28, true) },
    { ms: 70, under: both(0.26, 1, 24, true) },
    { ms: 70, under: both(0.52, 1, 20, true) },
    { ms: 60, under: both(0.8, 1, 13, true) },
  ];
};

/** Juz to bylo: the two arrows of the rewind key, three times over: it has been before, and before that. */
const rewind = (size: number): readonly Pose[] => {
  const back = (at: number, much: number): string => {
    const x = at * size;
    const k = much * size;
    return cut([[x + 62 * k, -66 * k], [x + 62 * k, 66 * k], [x + 4, 0]]) + cut([[x, -66 * k], [x, 66 * k], [x - 62 * k, 0]]);
  };
  return [
    { ms: 50, under: [['arg', back(58, 0.8)]] },
    { ms: 70, under: [['sheet', back(44, 1.02)], ['arg', back(16, 1.06)]] },
    { ms: 80, under: [['sheet', back(24, 1.02)], ['shade', back(2, 1.04)], ['arg', back(-24, 1.06)]] },
    { ms: 80, under: [['sheet', back(-14, 1)], ['arg', back(-52, 1.02)]] },
    { ms: 70, under: [['sheet', back(-42, 0.8)], ['arg', back(-76, 0.84)]] },
    { ms: 60, under: [['arg', back(-96, 0.56)]] },
  ];
};

const juz: Draw = () => rewind(1);
const juzBig: Draw = () => rewind(2.1);

/** The page torn up round a hole: uneven triangles of paper standing out of it. */
function petals(r0: number, r1: number, n: number, turn: number): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    const w = (TAU / n) * 0.49;
    const out = r1 * (i % 3 === 1 ? 0.8 : i % 3 === 2 ? 0.92 : 1);
    d += cut([polar(r0, a - w), polar(out, a + w * (i % 2 ? 0.5 : -0.3)), polar(r0, a + w)]);
  }
  return d;
}
/** Odlozony start, the landing: the capsule goes through the page and the page stands up round it. */
const ladowanie: Draw = ({ r }) => {
  const ship = (y: number, k: number, a = 0): string => cut(put(CAPSULE, 0, y, a, k));
  const port = (y: number, k: number): string => cut(disc(8.5 * k, 0, y - 46 * k, 9)) + cut(put([[-17.5, -22], [17.5, -22], [17.5, -14], [-17.5, -14]], 0, y, 0, k));
  return [
    { ms: 60, under: [['arg', cut(star(r * 0.5, r * 0.98, 13, 0.1, 11))]], over: [['sheet', ship(6, 1.3)]] },
    { ms: 80, under: [['arg', petals(r * 0.52, r * 1.04, 10, 0.1)], ['ink', cut(disc(r * 0.54, 0, 0, 14))], ['sheet', ship(22, 1.24, 0.05)], ['arg', port(22, 1.24)]] },
    { ms: 100, under: [['arg', petals(r * 0.52, r * 1.02, 10, 0.1)], ['ink', cut(disc(r * 0.53, 0, 0, 14))], ['sheet', ship(18, 1.24, 0.08)], ['arg', port(18, 1.24)]] },
    { ms: 90, under: [['arg', petals(r * 0.5, r * 0.86, 10, 0.16)], ['ink', cut(disc(r * 0.5, 0, 0, 14))], ['sheet', ship(18, 1.24, 0.08)], ['arg', port(18, 1.24)]] },
    { ms: 80, under: [['arg', petals(r * 0.36, r * 0.6, 10, 0.2)], ['ink', cut(disc(r * 0.36, 0, 0, 12))]] },
    { ms: 60, under: [['ink', cut(disc(r * 0.18, 0, 0, 10))]] },
  ];
};

// ---------- Kartograf ----------

/** A small survey flag at (x, 0) whose pole stands across the line. */
const peg = (x: number, y: number, h: number): string => cut([[x - 2.5, y], [x - 2.5, y - h], [x + h * 0.62, y - h * 0.74], [x + 2.5, y - h * 0.48], [x + 2.5, y]]);

/** Triangulacja: a surveyor's triangle over the whole line snaps shut on it. */
const triangulacja: Draw = ({ len }) => {
  const L = Math.max(80, len);
  /** The frame of the triangle, its far side `h` high either way. */
  const frame = (h: number, w: number, to = L): string => {
    const inn = Math.max(0, h - w * 1.1);
    return cut([[6, -w * 0.5], [to, -h], [to, h], [6, w * 0.5]]) + (inn > 2 ? cut([[Math.max(28, (w / h) * to * 1.05), 0], [to - w * 0.7, inn * 0.93], [to - w * 0.7, -inn * 0.93]]) : '');
  };
  const pegs = (h: number, k: number, x: number): string => peg(x, -h, 34 * k) + peg(x, h, 34 * k) + peg(8, 0, 34 * k);
  const ticks = (from: number, to: number): string => {
    let d = '';
    for (let x = from; x < to; x += 24) d += `M${Math.round(x)} -8V${x % 72 < 24 ? 8 : 0}`;
    return d;
  };
  // the triangle stands where it can be seen whole; shut, it runs on along all of the line
  const near = Math.min(L, 230);
  const beam = (from: number, w: number): string => cut([[from, -w * 0.8], [L + 6, -w], [L + 6, w], [from + (from > 9 ? 9 : 0), w * 0.8]]);
  return [
    { ms: 60, under: [['arg', frame(96, 17, near * 0.72)], ['sheet', pegs(96, 1, near * 0.72)]] },
    { ms: 70, under: [['arg', frame(84, 21, near)], ['sheet', pegs(84, 1.25, near)]] },
    { ms: 60, under: [['arg', frame(38, 20, near)], ['sheet', pegs(38, 1.25, near)]] },
    { ms: 100, under: [['arg', beam(4, 14)], ['pen', ticks(24, L)], ['sheet', pegs(12, 1.3, near)]] },
    { ms: 80, under: [['arg', beam(L * 0.3, 11)], ['pen', ticks(Math.ceil((L * 0.3) / 24) * 24 + 24, L)], ['sheet', pegs(9, 1.1, near)]] },
    { ms: 60, under: [['arg', beam(L * 0.7, 8)]] },
  ];
};

/** Contour lines and a road on a piece of map about r across. */
const relief = (r: number, dx = 0, dy = 0): string => pen([-0.75, -0.4, -0.1, 0.25, 0.7].map((x, i): Pt => [dx + x * r, dy + r * (i % 2 ? -0.34 : -0.12)])) + pen([-0.62, -0.2, 0.2, 0.62].map((x, i): Pt => [dx + x * r, dy + r * (i % 2 ? 0.2 : 0.42)]));
/** Teren nieistniejacy: the piece of the map is cut round, lifted out, folded twice and put away. The hole stays: it is the zone. */
const teren: Draw = ({ r }) => {
  const hole: Piece = ['blank', cut(disc(r, 0, 0, 17))];
  const half = (k: number, turn: number, x: number, y: number): string => cut(put(Array.from({ length: 9 }, (_, i) => polar(r * k, Math.PI + (i / 8) * Math.PI)), x, y, turn));
  return [
    { ms: 60, under: [['arg', arcs(r * 0.98, r * 1.13, 9, 0.62, 0, 3)]], over: [['pen', arcsPen(r, 9, 0.42, 0.05)]] },
    { ms: 80, under: [['arg', arcs(r * 1.02, r * 1.14, 9, 0.62, 0.3, 3)]], over: [['arg', cut(disc(r * 0.98, -8, -16, 15))], ['pen', relief(r, -8, -16)]] },
    { ms: 70, under: [hole, ['shade', half(0.98, 0.22, -r * 0.2, -r * 0.3)], ['arg', half(0.98, 0.22 + Math.PI, -r * 0.21, -r * 0.4)]] },
    { ms: 80, under: [hole, ['arg', half(0.96, 0.5, -r * 0.5, -r * 0.72)], ['shade', half(0.6, 0.5, -r * 0.5, -r * 0.72)]] },
    { ms: 80, under: [['arg', cut(put([[0, 0], [r * 0.72, -r * 0.16], [r * 0.6, r * 0.5], [r * 0.2, r * 0.66]], -r * 1.12, -r * 1.12, 0.5))]] },
    { ms: 60, under: [['arg', cut(put([[0, 0], [r * 0.4, -r * 0.1], [r * 0.3, r * 0.3]], -r * 1.26, -r * 1.26, 0.9))]] },
  ];
};

/** Korekta: a strip of correcting tape is rolled over the way he came; the error stays crossed out where he stood. */
const korekta: Draw = ({ len }) => {
  const L = Math.max(60, len);
  const bar: readonly Pt[] = [[-62, -10], [62, -9], [61, 9], [-61, 10]];
  const cross = (k: number): string => cut(put(bar, 0, 0, 0.72, k)) + cut(put(bar, 0, 0, -0.72, k));
  const tape = (x0: number, x1: number): string => cut([[x0, -21], [x0 + 9, -10], [x0 - 3, 0], [x0 + 8, 11], [x0, 21], [x1, 20], [x1, -20]]);
  const reel = (x: number, turn: number): [Piece, Piece] => [
    ['arg', cut(disc(38, x + 4, -16, 13, turn)) + cut([[x - 10, 20], [x + 2, 6], [x + 34, 12], [x + 18, 24]])],
    ['ink', cut(disc(14, x + 4, -16, 9, turn))],
  ];
  return [
    { ms: 50, under: [['arg', cross(0.8)], ['sheet', tape(10, L * 0.35)]] },
    { ms: 60, under: [['sheet', tape(6, L * 0.75)], ...reel(L * 0.75, 0.3)] },
    { ms: 80, under: [['arg', cross(1)], ['sheet', tape(6, L)], ...reel(L, 0.9)] },
    { ms: 80, under: [['arg', cross(1.06)], ['sheet', tape(L * 0.36, L)], ...reel(L + 10, 1.4)] },
    { ms: 80, under: [['arg', cross(1)], ['sheet', tape(L * 0.7, L)]] },
    { ms: 70, under: [['arg', cross(0.9)]] },
  ];
};

/** Skala 1:1: the folding rule is shaken out to its whole length under him. */
const skala: Draw = () => {
  const N = 8;
  const seg = 38;
  /** The rule at an opening `f` (0 folded, PI/2 straight): every second length in a darker paper. */
  const rule = (f: number, k: number, y: number): { a: string; b: string } => {
    const dx = Math.sin(f) * seg * k;
    const dy = Math.cos(f) * seg * k;
    let a = '';
    let b = '';
    for (let i = 0; i < N; i++) {
      const x0 = (i - N / 2) * dx;
      const up = i % 2 === 0 ? 1 : -1;
      const piece = cut(strip([[x0 - Math.sin(f) * 5, y + (up * dy) / 2 + up * Math.cos(f) * 5], [x0 + dx + Math.sin(f) * 5, y - (up * dy) / 2 - up * Math.cos(f) * 5]], 24));
      if (i % 2) b += piece;
      else a += piece;
    }
    return { a, b };
  };
  const pose = (ms: number, f: number, k: number, y: number, extra: Piece[] = []): Pose => {
    const d = rule(f, k, y);
    return { ms, under: [['shade', d.b], ['arg', d.a], ...extra] };
  };
  const ticks = (y: number, k: number): string => {
    let d = '';
    const half = (N / 2) * seg * k;
    for (let x = -half + 9, i = 0; x < half; x += 12.6, i++) d += `M${Math.round(x)} ${y - 12}v${i % 4 === 0 ? 15 : 8}`;
    return d;
  };
  return [
    pose(60, 0.22, 1.5, 0),
    pose(60, 0.72, 1.5, 6),
    pose(60, 1.2, 1.32, 14),
    pose(110, Math.PI / 2, 1.24, 26, [['pen', ticks(26, 1.24)]]),
    pose(80, Math.PI / 2, 1.24, 26, [['pen', ticks(26, 1.24)]]),
    pose(70, 1.1, 0.8, 22),
  ];
};

/** Legenda: the map is unfolded, page by page, to the size of the area it explains. */
const legenda: Draw = ({ r, type }) => {
  const h = r * 1.7;
  /** An accordion of six panels, `w` wide in all; the folds stand up when it is narrow. */
  const map = (w: number, only: 0 | 1 | null): string => {
    let d = '';
    const dy = (1 - w / Math.max(1, 2 * r)) * 34 + 7;
    for (let i = 0; i < 6; i++) {
      if (only !== null && i % 2 !== only) continue;
      const x0 = -w / 2 + (w * i) / 6;
      const x1 = x0 + w / 6;
      const [a, b] = i % 2 ? [dy, 0] : [0, dy];
      d += cut([[x0, -h / 2 + a], [x1, -h / 2 + b], [x1, h / 2 + b], [x0, h / 2 + a]]);
    }
    return d;
  };
  const roads = (w: number): string => pen([[-0.5, 0.3], [-0.3, 0.12], [-0.12, 0.34], [0.12, 0.2], [0.3, 0.36], [0.5, 0.16]].map(([x = 0, y = 0]): Pt => [x * w, y * h])) + pen([[-0.5, -0.28], [-0.2, -0.36], [0, -0.22], [0.26, -0.38], [0.5, -0.26]].map(([x = 0, y = 0]): Pt => [x * w, y * h]));
  return [
    { ms: 60, under: [['arg', map(r * 0.5, 0)], ['shade', map(r * 0.5, 1)]] },
    { ms: 60, under: [['arg', map(r * 1.3, 0)], ['shade', map(r * 1.3, 1)]] },
    { ms: 110, under: [['arg', map(r * 2.05, 0)], ['shade', map(r * 2.05, 1)], ['pen', roads(r * 2.05)], sign(type, r * 0.72, -h * 0.34, 3)] },
    { ms: 80, under: [['arg', map(r * 1.96, 0)], ['shade', map(r * 1.96, 1)], ['pen', roads(r * 1.96)]] },
    { ms: 80, under: [['arg', arcs(r * 0.86, r * 1.02, 8, 0.7, 0.2, 3)]] },
  ];
};

// ---------- Nalesnik ----------

/** Orbita: the pancake rolls, and every place it rolled through still has it, a little thinner each time. */
const orbita: Draw = ({ len }) => {
  const L = Math.max(80, len);
  const at = (t: number, k: number): string => cut(disc(41 * k, L * t, 0, 14, t * 5));
  /** What is left of a disc that has gone on: its hind crescent, `w` thick. */
  const rind = (t: number, w: number): string =>
    cut([...Array.from({ length: 8 }, (_, i) => polar(41, Math.PI / 2 + (i / 7) * Math.PI, L * t, 0)), ...Array.from({ length: 5 }, (_, i): Pt => [L * t - Math.sin(((i + 1) / 6) * Math.PI) * (41 - w), -41 * Math.cos(((i + 1) / 6) * Math.PI)])]);
  return [
    { ms: 50, under: [['arg', cut(put(disc(41, 0, 0, 14), -8, 0, 0, 1.05))]] },
    { ms: 60, under: [['shade', at(0.05, 0.92)], ['arg', at(0.36, 1)], ['pen', pores(L * 0.36, 0, 41)]] },
    { ms: 70, under: [['shade', rind(0.06, 17) + at(0.4, 0.94)], ['arg', at(0.72, 1.04)], ['pen', pores(L * 0.72, 0, 41)]] },
    { ms: 80, under: [['shade', rind(0.12, 12) + rind(0.4, 17) + at(0.74, 0.94)], ['arg', at(1.04, 1.1)], ['pen', pores(L * 1.04, 0, 45)]] },
    { ms: 70, under: [['shade', rind(0.42, 11) + rind(0.76, 16)], ['arg', cut(star(30, 58, 11, 0.2, 8, L * 1.04, 0))]] },
    { ms: 60, under: [['shade', rind(0.8, 10)], ['arg', shards(38, 66, 9, 0.3, 0.16, L * 1.04, 0)]] },
  ];
};

/** Grawitacja wlasna: a ring of arrows all pointing at him runs in from the edge of his own gravity. */
const grawitacja: Draw = ({ r }) => {
  const pull = (at: number, size: number, turn: number): string => {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = turn + (i / 10) * TAU;
      d += cut(put([[0, 0], [size, -size * 0.62], [size * 0.74, 0], [size, size * 0.62]], ...polar(at, a), a));
    }
    return d;
  };
  return [
    { ms: 60, under: [['arg', arcs(r * 0.92, r * 1.01, 10, 0.72, 0, 2)]] },
    { ms: 60, under: [['arg', pull(r * 0.66, r * 0.34, 0.1)]] },
    { ms: 70, under: [['arg', pull(r * 0.46, r * 0.36, 0.22)], ['shade', pull(r * 0.86, r * 0.16, 0.42)]] },
    { ms: 70, under: [['arg', pull(r * 0.28, r * 0.34, 0.34)], ['shade', pull(r * 0.68, r * 0.2, 0.54)]] },
    { ms: 80, under: [['arg', cut(star(r * 0.24, r * 0.42, 12, 0.2, 9))], ['shade', pull(r * 0.44, r * 0.2, 0.62)]] },
    { ms: 70, under: [['arg', shards(r * 0.28, r * 0.44, 10, 0.3, 0.14)]] },
  ];
};

/** Wniosek o status: the flag goes in and the ground round it is official. */
const wniosek: Draw = ({ r, type }) => {
  const big = flag(r * 1.06, r * 0.92, 0);
  const low = flag(r * 0.98, r * 0.96, 7);
  const lift = (d: string, y: number): string => shiftY(d, y);
  return [
    { ms: 60, under: [['arg', cut(disc(r * 0.34, 0, 6, 12))]], over: [['ink', lift(big.pole, -30)], ['arg', lift(big.cloth, -30)]] },
    { ms: 80, under: [['arg', cut(star(r * 0.68, r, 16, 0, 12))]], over: [['ink', lift(low.pole, 12)], ['arg', lift(low.cloth, 12)], sign(type, r * 0.4, -r * 0.62 + 12, 2.6)] },
    { ms: 90, under: [['arg', sealRing(r * 0.66, r * 1.02, 12) + big.cloth], ['ink', big.pole]] },
    { ms: 80, under: [['arg', sealRing(r * 0.82, r * 1.02, 12, 0.1)]] },
    { ms: 70, under: [['arg', arcs(r * 0.92, r * 1.02, 12, 0.6, 0.1, 2)]] },
  ];
};
/** Move an absolute M/L path down by `y`. */
function shiftY(d: string, y: number): string {
  return d.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, c: string, px: string, py: string) => `${c}${px} ${Math.round((Number(py) + y) * 10) / 10}`);
}

/** Plywy: a wave with leaning crests runs out from the rim to where it reaches. */
const plywy: Draw = ({ r }) => {
  const wave = (out: number, thick: number, turn: number, n = 12): string => {
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU;
      const s = TAU / n;
      pts.push(polar(out - thick * 0.42, a), polar(out - thick * 0.14, a + s * 0.42), polar(out, a + s * 0.86), polar(out - thick * 0.2, a + s * 0.78));
    }
    return cut(pts) + cut(disc(Math.max(4, out - thick), 0, 0, 12, turn, 0.02).reverse());
  };
  return [
    { ms: 70, under: [['arg', wave(r * 0.42, r * 0.24, 0)]] },
    { ms: 80, under: [['arg', wave(r * 0.66, r * 0.3, 0.12)], ['sheet', wave(r * 0.42, r * 0.08, 0.3, 10)]] },
    { ms: 80, under: [['arg', wave(r * 0.86, r * 0.32, 0.24)], ['sheet', wave(r * 0.6, r * 0.09, 0.4, 11)]] },
    { ms: 90, under: [['arg', wave(r * 1.02, r * 0.28, 0.36)], ['sheet', wave(r * 0.8, r * 0.08, 0.5)]] },
    { ms: 70, under: [['arg', wave(r * 1.04, r * 0.15, 0.42)]] },
    { ms: 50, under: [['arg', arcs(r * 0.98, r * 1.03, 13, 0.5, 0.5, 2)]] },
  ];
};

/** Ksiezyc: a moon is let go and the page shows at once which way round it will go. */
const ksiezyc: Draw = ({ len }) => {
  const R = Math.max(60, len);
  const orbit = (a0: number, a1: number, w: number): string => cut(arcPiece(R - w / 2, R + w / 2, a0, a1, Math.max(4, Math.round((a1 - a0) * 3))));
  const moon = (r: number, x: number, y: number): [Piece, Piece] => [['arg', cut(disc(r, x, y, 13))], ['pen', pores(x, y, r)]];
  return [
    { ms: 60, under: [...moon(78, 16, 0)] },
    { ms: 70, under: [['shade', cut(smear(-30, R * 0.7, 96, 80, 4))], ...moon(56, R * 0.74, 0)] },
    { ms: 80, under: [['shade', orbit(0, 1.9, 34)], ...moon(44, ...polar(R, 0.2))] },
    { ms: 80, under: [['shade', orbit(0.2, 4, 28)], ...moon(34, ...polar(R, 0.5))] },
    { ms: 80, under: [['shade', orbit(0.5, 6.2, 18)], ...moon(22, ...polar(R, 0.7))] },
    { ms: 60, under: [['shade', arcs(R - 4, R + 4, 9, 0.55, 0.4, 2)]] },
  ];
};

// ---------- the plain gestures, for every other thing a skill does ----------

const ringOut: Draw = ({ r }) => [
  { ms: 50, under: [['arg', ring(r * 0.3, r * 0.62)]] },
  { ms: 70, under: [['arg', ring(r * 0.66, r)]] },
  { ms: 80, under: [['arg', ring(r * 0.8, r * 1.02, 16, 0.2)]] },
  { ms: 80, under: [['arg', arcs(r * 0.88, r * 1.02, 8, 0.66, 0.3)]] },
];
/** Something read aloud: pieces of a ring that go out to where it is heard. */
const readOut: Draw = ({ r }) => [
  { ms: 60, under: [['arg', arcs(r * 0.5, r * 0.62, 6, 0.6, 0)]] },
  { ms: 70, under: [['arg', arcs(r * 0.7, r * 0.83, 6, 0.62, 0.2)]] },
  { ms: 80, under: [['arg', arcs(r * 0.88, r, 6, 0.64, 0.4)]] },
  { ms: 60, under: [['arg', arcs(r * 0.94, r, 6, 0.4, 0.55)]] },
];
const slip: Draw = ({ len }) => [
  { ms: 50, under: [['arg', cut(smear(6, len * 0.62, 24, 20, 3))]] },
  { ms: 70, under: [['arg', cut(arrow(8, 0, len, 0, 17, 44))]] },
  { ms: 70, under: [['arg', cut(arrow(len * 0.4, 0, len, 0, 15, 42))]] },
  { ms: 60, under: [['arg', cut(put([[-22, -16], [4, 0], [-22, 16]], len, 0))]] },
];
const wedge: Draw = ({ r }) => [
  { ms: 60, under: [['arg', cut([[8, -8], ...arcPiece(r * 0.5, r * 0.56, -0.7, 0.7, 5).slice(0, 6), [8, 8]])]] },
  { ms: 80, under: [['arg', cut([[8, -8], ...arcPiece(r * 0.5, r, -0.7, 0.7, 6).slice(0, 7), [8, 8]])]] },
  { ms: 80, under: [['arg', cut(arcPiece(r * 0.6, r, -0.7, 0.7, 6))]] },
  { ms: 70, under: [['arg', cut(arcPiece(r * 0.88, r, -0.7, 0.7, 6))]] },
];
/** Fat drops that run off whoever got wet; `at` are the wet, relative to the first. */
export function drops(at: readonly { x: number; y: number; r: number }[]): readonly Pose[] {
  const drop = (x: number, y: number, k: number): string => cut(put([[0, -13], [7, 1], [5, 9], [-5, 9], [-7, 1]], x, y, 0, k));
  const all = (y: number, k: number): string => at.map((e) => drop(e.x - e.r - 8, e.y + y - 6, k) + drop(e.x + e.r + 10, e.y + y - 14, k * 0.85) + drop(e.x + e.r * 0.7, e.y + y + 10, k * 0.7)).join('');
  return [
    { ms: 90, under: [['sheet', all(-14, 1.3)]] },
    { ms: 100, under: [['sheet', all(2, 1.3)]] },
    { ms: 110, under: [['sheet', all(18, 1.1)]] },
  ];
}
const steam: Draw = ({ r }) => {
  const curls = (y: number, k: number): string => [-0.6, 0.04, 0.64].map((x, i) => cut(strip(Array.from({ length: 5 }, (_, j): Pt => [x * r + Math.sin(j * 1.6 + i) * 8 * k, y + (i % 2) * 16 - j * 16 * k]), (t) => 17 * k * Math.sin(Math.PI * (0.12 + t * 0.8))))).join('');
  return [
    { ms: 80, under: [['arg', ring(r * 0.84, r)], ['sheet', curls(18, 0.8)]] },
    { ms: 100, under: [['arg', ring(r * 0.88, r, 16, 0.2)], ['sheet', curls(4, 1.15)]] },
    { ms: 110, under: [['arg', arcs(r * 0.9, r, 9, 0.66, 0.1)], ['sheet', curls(-12, 1.2)]] },
    { ms: 80, under: [['sheet', curls(-28, 0.8)]] },
  ];
};
const puddle: Draw = ({ r }) => [
  { ms: 70, under: [['arg', scallops(r * 0.55, 8, 1.04)]] },
  { ms: 90, under: [['arg', scallops(r * 0.86, 9, 1.04, 0.2)], ['pen', arcsPen(r * 0.4, 2, 2.1, 0)]] },
  { ms: 420, under: [['arg', scallops(r * 0.9, 9, 1.04, 0.3)], ['pen', arcsPen(r * 0.5, 2, 2.1, 0.8) + arcsPen(r * 0.24, 2, 2, 1.6)]] },
  { ms: 420, under: [['arg', scallops(r * 0.9, 9, 1.04, 0.32)], ['pen', arcsPen(r * 0.5, 2, 2.1, 2.3) + arcsPen(r * 0.24, 2, 2, 3.1)]] },
];
const swap: Draw = ({ len }) => {
  const bow = (dir: number, t: number): string => {
    const pts = Array.from({ length: 8 }, (_, i): Pt => [len * (i / 7) * t, Math.sin((i / 7) * t * Math.PI) * -22]);
    const [ex = 0, ey = 0] = pts[7] ?? [0, 0];
    const [bx = 0, by = 0] = pts[6] ?? [0, 0];
    const all = cut(strip(pts, 14)) + cut(put([[-6, -19], [21, 0], [-6, 19]], ex, ey, Math.atan2(ey - by, ex - bx)));
    return dir > 0 ? all : all.replace(/([ML])(-?[\d.]+) (-?[\d.]+)/g, (_, c: string, x: string, y: string) => `${c}${Math.round((len - Number(x)) * 10) / 10} ${-Number(y)}`);
  };
  return [
    { ms: 60, under: [['arg', bow(1, 0.5)], ['sheet', bow(-1, 0.5)]] },
    { ms: 110, under: [['arg', bow(1, 0.96)], ['sheet', bow(-1, 0.96)]] },
    { ms: 90, under: [['arg', bow(1, 0.98)], ['sheet', bow(-1, 0.98)]] },
    { ms: 60, under: [['arg', shards(18, 34, 6, 0, 0.3, len, 0)], ['sheet', shards(18, 34, 6, 0, 0.3)]] },
  ];
};

/** What a `skill:fx` looks like when the skill that asked for it has no drawing of its own. */
export const KIND_DRAW: Readonly<Record<FxKind, Draw>> = {
  swirl: wirowanie,
  foam: piana,
  cone: wedge,
  ring: ringOut,
  line: slip,
  blink: slip,
  dash: slip,
  drum: beben,
  wet: ({ r }) => drops([{ x: 0, y: 0, r }]),
  section: readOut,
  cut: rozlaczenie,
  tide: plywy,
  capsule: ladowanie,
  steam,
  puddle,
  swap,
};

/** How a drawing lies on the page: at the hero, at each target or place the cast chose, along the aim, from one point to another. */
export type Lie = 'hero' | 'place' | 'aim';
export interface SkillDraw {
  draw: Draw;
  lie: Lie;
  /** It keeps to the hero while it plays. */
  follow?: true;
  /** The one kind of `skill:fx` it is drawn for (null: none, it waits for the end of the cast); left out, any. */
  on?: FxKind | null;
}

/** Every pad skill of the original kits, by `SkillDef.id`. */
export const SKILL_DRAW: Readonly<Record<string, SkillDraw>> = {
  wirowanie: { draw: wirowanie, lie: 'hero', follow: true },
  pranieWstepne: { draw: piana, lie: 'hero', follow: true },
  odwirowanie: { draw: odwirowanie, lie: 'aim' },
  beben: { draw: beben, lie: 'aim' },
  osobowosc: { draw: osobowosc, lie: 'hero', follow: true },
  prosze: { draw: prosze, lie: 'place' },
  przekierowuje: { draw: przekierowuje, lie: 'aim' },
  pomoc: { draw: pomoc, lie: 'hero', follow: true },
  numer: { draw: numer, lie: 'place' },
  rozlaczenie: { draw: rozlaczenie, lie: 'aim' },
  przybycie: { draw: przybycie, lie: 'place' },
  spor: { draw: spor, lie: 'hero' },
  petla: { draw: petla, lie: 'aim' },
  juzBylo: { draw: juz, lie: 'hero', follow: true },
  triangulacja: { draw: triangulacja, lie: 'aim' },
  teren: { draw: teren, lie: 'place' },
  korekta: { draw: korekta, lie: 'aim' },
  skala: { draw: skala, lie: 'hero', follow: true },
  legenda: { draw: legenda, lie: 'place' },
  orbita: { draw: orbita, lie: 'aim' },
  grawitacja: { draw: grawitacja, lie: 'hero', follow: true },
  wniosek: { draw: wniosek, lie: 'place' },
  plywy: { draw: plywy, lie: 'hero', follow: true },
  ksiezyc: { draw: ksiezyc, lie: 'aim' },
};

// ---------- the ultimates: the biggest things on the page ----------

/** Pelny cykl: the whole drum, with the wash in it, at 1400 turns. */
const pelnyCykl: Draw = ({ r }) => {
  const load = (at: number, turn: number, k: number): string => [SHIRT, PANTS, SOCK, SHIRT, TOWEL, PANTS].map((p, i) => cut(put(p, ...polar(at, turn + (i / 6) * TAU), turn + i, k))).join('');
  return [
    { ms: 70, under: [['shade', ring(r * 0.42, r * 0.56, 16)], ['arg', blades(r * 0.1, r * 0.44, 6, 1, 1, 0)]] },
    { ms: 80, under: [['shade', ring(r * 0.88, r, 20)], ['arg', blades(r * 0.12, r * 0.9, 6, 1.3, 1.05, 0.6)], ['sheet', load(r * 0.62, 0.2, 1.3)]] },
    { ms: 80, under: [['shade', ring(r * 0.88, r, 20, 0.2)], ['arg', blades(r * 0.12, r * 0.9, 6, 1.3, 1.05, 1.3)], ['sheet', load(r * 0.68, 0.9, 1.4)]] },
    { ms: 80, under: [['shade', ring(r * 0.88, r, 20, 0.1)], ['arg', blades(r * 0.2, r * 0.9, 6, 1.3, 0.9, 2)], ['sheet', load(r * 0.74, 1.6, 1.4)]] },
    { ms: 80, under: [['shade', ring(r * 0.88, r, 20)], ['arg', blades(r * 0.44, r * 0.9, 6, 1.2, 0.6, 2.6)], ['sheet', load(r * 0.8, 2.2, 1.2)]] },
    { ms: 60, under: [['arg', blades(r * 0.7, r * 0.96, 6, 0.9, 0.36, 3)], ['sheet', load(r * 0.86, 2.6, 0.8)]] },
  ];
};

/** Uznanie osobowosci: an identity card, with a photograph. */
const dowod: Draw = ({ r }) => {
  const w = r * 1.7;
  const h = r * 1.1;
  const card = (k: number, a: number): string => cut(put([[-w / 2, -h / 2], [w / 2, -h / 2 + 2], [w / 2 - 2, h / 2], [-w / 2 + 2, h / 2 - 2]], 0, 0, a, k));
  const photo = (k: number, a: number): string => cut(put([[-w * 0.45, -h * 0.28], [-w * 0.2, -h * 0.28], [-w * 0.2, h * 0.3], [-w * 0.45, h * 0.3]], 0, 0, a, k));
  const head = (k: number, a: number): string => cut(put(disc(h * 0.12, -w * 0.325, -h * 0.05, 9), 0, 0, a, k)) + cut(put([[-w * 0.42, h * 0.28], [-w * 0.39, h * 0.14], [-w * 0.26, h * 0.14], [-w * 0.23, h * 0.28]], 0, 0, a, k));
  const lines = (k: number): string => [-0.24, -0.06, 0.12, 0.3].map((y, i) => `M${Math.round(w * 0.2 * k)} ${Math.round(y * h * k)}H${Math.round(w * (0.45 - i * 0.03) * k)}`).join('');
  return [
    { ms: 70, under: [['arg', cut(star(r * 0.4, r * 0.7, 14, 0, 51))], ['sheet', card(0.4, -0.3)]] },
    { ms: 80, under: [['arg', cut(seal(r, 13))], ['sheet', card(0.96, 0.08)], ['arg', photo(0.96, 0.08)], ['ink', head(0.96, 0.08)]] },
    { ms: 130, under: [['arg', cut(seal(r, 13, 0.1))], ['sheet', card(1, 0)], ['arg', photo(1, 0)], ['ink', head(1, 0)], ['pen', lines(1)]] },
    { ms: 100, under: [['arg', cut(seal(r, 13, 0.2))], ['sheet', card(1, -0.03)], ['arg', photo(1, -0.03)], ['ink', head(1, -0.03)]] },
    { ms: 80, under: [['arg', sealRing(r * 0.8, r, 12, 0.3)]] },
  ];
};

/** Reklamacja: the forms go out to everybody. */
const reklamacja: Draw = ({ type }) => {
  const sheets = (at: number, k: number, turn: number): string => Array.from({ length: 7 }, (_, i) => cut(put(form(74, 96), ...polar(at, turn + (i / 7) * TAU), (i % 2 ? 0.3 : -0.25) + turn, k))).join('');
  return [
    { ms: 70, under: [['arg', cut(star(70, 120, 14, 0, 52))], ['sheet', cut(form(96, 124))]] },
    { ms: 80, under: [['arg', cut(star(96, 176, 16, 0.1, 53))], ['sheet', sheets(96, 1.05, 0.1)], sign(type, 0, -110, 3)] },
    { ms: 90, under: [['arg', shards(110, 196, 14, 0.1, 0.12)], ['sheet', sheets(158, 1.1, 0.24)]] },
    { ms: 80, under: [['sheet', sheets(214, 1, 0.36)]] },
    { ms: 70, under: [['sheet', sheets(256, 0.8, 0.44)]] },
  ];
};

/** Przekazanie do dzialu: arrows of the switchboard, one to every department. */
const przekazanie: Draw = () => {
  const out = (from: number, to: number, w: number, n: number, turn: number): string => Array.from({ length: n }, (_, i) => turn + (i / n) * TAU).map((a) => cut(arrow(...polar(from, a), ...polar(to, a), w, w * 2.6))).join('');
  return [
    { ms: 60, under: [['arg', out(14, 96, 26, 4, 0.3)]] },
    { ms: 80, under: [['arg', out(20, 170, 26, 8, 0.3)], ['sheet', cut(disc(44, 0, 0, 12))]] },
    { ms: 90, under: [['arg', out(24, 222, 27, 8, 0.3)], ['sheet', cut(disc(46, 0, 0, 12, 0.3))]] },
    { ms: 90, under: [['arg', out(120, 232, 25, 8, 0.32)]] },
    { ms: 80, under: [['arg', out(186, 240, 18, 8, 0.34)]] },
  ];
};

/** Ankieta: the questionnaire on the ground, five stars to be ticked. */
const ankieta: Draw = ({ r, type }) => {
  const stars = (n: number): string => Array.from({ length: n }, (_, i) => cut(star(r * 0.075, r * 0.17, 5, -Math.PI / 2, 60, (i - 2) * r * 0.32, r * 0.36))).join('');
  const w = r * 1.86;
  const h = r * 1.5;
  return [
    { ms: 60, under: [['arg', cut(disc(r * 0.6, 0, 0, 14))], ['sheet', cut(form(w * 0.3, h))]] },
    { ms: 80, under: [['arg', cut(disc(r, 0, 0, 17))], ['sheet', cut(form(w * 0.9, h * 0.96))], ['arg', stars(2)]] },
    { ms: 100, under: [['arg', cut(disc(r, 0, 0, 17, 0.1))], ['sheet', cut(form(w * 0.92, h))], ['arg', stars(5)], sign(type, -w * 0.36, -h * 0.34, 3)] },
    { ms: 100, under: [['arg', cut(disc(r, 0, 0, 17, 0.1))], ['sheet', cut(form(w * 0.92, h))], ['arg', stars(5)]] },
    { ms: 80, under: [['arg', ring(r * 0.86, r, 17)]] },
  ];
};

/** Skreslenie z mapy: 200 by 140 of the map is crossed out by the ruler. */
const skreslenie: Draw = () => {
  const sheet = cut([[-100, -70], [101, -72], [99, 70], [-98, 71]]);
  const bar = (dir: number, t: number, w: number): string => cut(strip([[-108, -78 * dir], [-108 + 216 * t, (-78 + 156 * t) * dir]], w));
  return [
    { ms: 60, under: [['blank', sheet], ['arg', bar(1, 0.55, 22)]] },
    { ms: 70, under: [['blank', sheet], ['arg', bar(1, 1, 28)]], over: [['arg', bar(1, 1, 28)]] },
    { ms: 70, under: [['blank', sheet], ['arg', bar(1, 1, 28)], ['arg', bar(-1, 1, 28)]], over: [['arg', bar(-1, 1, 28)]] },
    { ms: 130, under: [['blank', sheet], ['arg', bar(1, 1, 28)], ['arg', bar(-1, 1, 28)]] },
    { ms: 90, under: [['arg', bar(1, 1, 16)], ['arg', bar(-1, 1, 16)]] },
  ];
};

/** Pomiar kontrolny: three rules laid from one point, and what stands on it is measured three times. */
const pomiarKontrolny: Draw = ({ r }) => {
  const rules = (to: number, w: number, turn: number): string => [0, 1, 2].map((i) => cut(strip([[0, 0], polar(to, turn + (i / 3) * TAU)], w))).join('');
  const ticks = (to: number, w: number, turn: number): string => {
    let d = '';
    for (let i = 0; i < 3; i++) for (let x = 34; x < to - 6; x += 24) d += pen(put([[x, -w / 2], [x, x % 48 < 24 ? 0 : -w / 5]], 0, 0, turn + (i / 3) * TAU));
    return d;
  };
  return [
    { ms: 60, under: [['arg', rules(r * 0.5, 22, -Math.PI / 2)]] },
    { ms: 80, under: [['arg', rules(r, 30, -Math.PI / 2)], ['sheet', cut(star(26, 54, 9, 0, 61))]] },
    { ms: 130, under: [['arg', rules(r, 28, -Math.PI / 2)], ['pen', ticks(r, 28, -Math.PI / 2)], ['sheet', cut(disc(22, 0, 0, 11))]] },
    { ms: 90, under: [['arg', rules(r, 18, -Math.PI / 2)], ['sheet', cut(disc(16, 0, 0, 11))]] },
    { ms: 70, under: [['arg', shards(r * 0.7, r, 3, -Math.PI / 2, 0.05)]] },
  ];
};

/** Pelnia: three moons at once. */
const pelnia: Draw = ({ r }) => {
  const moons = (at: number, size: number, turn: number): [Piece, Piece] => {
    const spots = [0, 1, 2].map((i) => polar(at, turn + (i / 3) * TAU));
    return [['arg', spots.map(([x, y]) => cut(disc(size, x, y, 13))).join('')], ['pen', spots.map(([x, y]) => pores(x, y, size)).join('')]];
  };
  const trail = (at: number, w: number, turn: number, long: number): string => [0, 1, 2].map((i) => turn + (i / 3) * TAU).map((a) => cut(arcPiece(at - w / 2, at + w / 2, a - long, a, 5))).join('');
  return [
    { ms: 60, under: [...moons(r * 0.24, r * 0.36, 0.4)] },
    { ms: 80, under: [['shade', trail(r * 0.5, r * 0.3, 0.8, 1)], ...moons(r * 0.5, r * 0.32, 0.8)] },
    { ms: 90, under: [['shade', trail(r * 0.72, r * 0.2, 1.4, 1.5)], ...moons(r * 0.72, r * 0.27, 1.4)] },
    { ms: 90, under: [['shade', trail(r * 0.88, r * 0.12, 2, 1.7)], ...moons(r * 0.88, r * 0.2, 2)] },
    { ms: 80, under: [['shade', trail(r * 0.98, r * 0.06, 2.5, 1.8)]] },
  ];
};

/** Any other: the seal of the last resort comes down on the page. */
const lastResort: Draw = ({ r, type }) => [
  { ms: 70, under: [['arg', cut(seal(r * 0.55, 13))]] },
  { ms: 80, under: [['arg', cut(seal(r, 13, 0.1))], ['sheet', cut(disc(r * 0.78, 0, 0, 18))], sign(type, 0, -r * 0.52, 4)] },
  { ms: 120, under: [['arg', cut(seal(r, 13, 0.14))], ['sheet', cut(disc(r * 0.78, 0, 0, 18))], sign(type, 0, -r * 0.52, 4)] },
  { ms: 90, under: [['arg', sealRing(r * 0.8, r, 12, 0.2)]] },
];

/** The opening of every ultimate, by `UltimateDef.id`; its area then stays marked by render/ultFx.ts. */
export const ULT_DRAW: Readonly<Record<string, SkillDraw>> = {
  pelnyCykl: { draw: pelnyCykl, lie: 'hero', follow: true },
  uznanieOsobowosci: { draw: dowod, lie: 'hero', follow: true },
  reklamacja: { draw: reklamacja, lie: 'hero', on: null },
  przekazanie: { draw: przekazanie, lie: 'hero', on: null },
  koniecKolejki: { draw: grawitacja, lie: 'hero', on: null },
  ankieta: { draw: ankieta, lie: 'place' },
  zebranie: { draw: spor, lie: 'place' },
  cofniecie: { draw: juzBig, lie: 'hero', on: null },
  przedwczesny: { draw: ladowanie, lie: 'place' },
  mapaOstateczna: { draw: ({ type }) => legenda({ r: 206, len: 0, type }), lie: 'hero', on: null },
  skreslenie: { draw: skreslenie, lie: 'place', on: null },
  pomiarKontrolny: { draw: pomiarKontrolny, lie: 'place', on: null },
  decyzjaKomisji: { draw: wniosek, lie: 'hero' },
  zderzenie: { draw: orbita, lie: 'aim', on: 'dash' },
  pelnia: { draw: pelnia, lie: 'hero', follow: true },
};
export const ANY_ULT: SkillDraw = { draw: lastResort, lie: 'hero' };

// ---------- the blow ----------

/** The burst where a blow lands: a torn star over the struck for two poses, then its pieces on the ground. `at` are the struck, relative. */
export function burst(at: readonly { x: number; y: number; r: number }[], type: DamageType, big: boolean): readonly Pose[] {
  const all = (fn: (x: number, y: number, r: number, i: number) => string): string => at.map((e, i) => fn(e.x, e.y, e.r, i)).join('');
  if (big)
    return [
      { ms: 60, under: [['arg', all((x, y, r) => cut(star(r + 26, r + 62, 12, 0, 21, x, y)))]], over: [['sheet', all((x, y, r) => cut(star(r * 0.8 + 6, r + 24, 9, 0.2, 22, x, y)))]] },
      { ms: 80, under: [['arg', all((x, y, r) => cut(star(r + 34, r + 82, 13, 0.16, 23, x, y)))]], over: [['sheet', all((x, y, r) => cut(star(r + 8, r + 34, 10, 0.4, 24, x, y)))], ['mark', all((x, y) => moveSign(ARG_SIGN[type], x, y, 2.6))]] },
      { ms: 80, under: [['arg', all((x, y, r) => cut(star(r + 38, r + 78, 13, 0.24, 25, x, y)))]] },
      { ms: 80, under: [['arg', all((x, y, r) => shards(r + 40, r + 82, 11, 0.3, 0.16, x, y))]] },
      { ms: 60, under: [['arg', all((x, y, r) => shards(r + 60, r + 86, 11, 0.36, 0.08, x, y))]] },
    ];
  return [
    { ms: 60, over: [['arg', all((x, y, r, i) => cut(star(r * 0.8, r + 14, 9, i, 31 + i, x, y)))]] },
    { ms: 80, over: [['arg', all((x, y, r, i) => cut(star(r * 0.9 + 4, r + 28, 9, i + 0.3, 41 + i, x, y)))], ['mark', all((x, y) => moveSign(ARG_SIGN[type], x, y, 1.7))]] },
    { ms: 80, under: [['arg', all((x, y, r, i) => shards(r + 14, r + 34, 7, i, 0.24, x, y))]] },
  ];
}

/** The blows of an ultimate that keeps on striking: stars that stay behind the figures, so that what they say can be read all the while. */
export function burstBehind(at: readonly { x: number; y: number; r: number }[]): readonly Pose[] {
  const all = (fn: (x: number, y: number, r: number, i: number) => string): string => at.map((e, i) => fn(e.x, e.y, e.r, i)).join('');
  return [
    { ms: 70, under: [['arg', all((x, y, r, i) => cut(star(r + 8, r + 30, 9, i, 31 + i, x, y)))]] },
    { ms: 80, under: [['arg', all((x, y, r, i) => shards(r + 14, r + 34, 7, i, 0.24, x, y))]] },
  ];
}

/** The answer goes from the hero to the one it answers: a long paper dart, `len` away. */
export const answerDart: Draw = ({ len }) => [
  { ms: 50, under: [['arg', cut(smear(0, len * 0.7, 40, 26, 3, 0.2))]] },
  { ms: 70, under: [['arg', cut(smear(4, len, 34, 34, 4, 0.1))]] },
  { ms: 70, under: [['arg', cut(smear(len * 0.45, len, 26, 30, 3, 0.1))]] },
  { ms: 60, under: [['arg', cut(smear(len * 0.74, len, 14, 20, 2, 0.1))]] },
];
/** The answer is heard round the room (tok instancji): a ring of paper goes out to where it reaches. */
export const heardRound: Draw = ({ r }) => [
  { ms: 60, under: [['sheet', arcs(r * 0.34, r * 0.46, 8, 0.7, 0)]] },
  { ms: 70, under: [['sheet', arcs(r * 0.62, r * 0.74, 8, 0.7, 0.2)]] },
  { ms: 80, under: [['sheet', arcs(r * 0.88, r, 8, 0.7, 0.4)]] },
  { ms: 70, under: [['sheet', arcs(r * 0.95, r, 8, 0.5, 0.5)]] },
];
export { seal, sealRing };
