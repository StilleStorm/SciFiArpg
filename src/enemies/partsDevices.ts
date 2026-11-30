/** Urzadzenia: smart devices drawn as Mroz contraptions. Bodies, legs, arms, heads, decorations. */
import {
  boxLit,
  circ,
  dot,
  ell,
  mergeArt,
  pl,
  poly,
  rectPath,
  type ArmPart,
  type Art,
  type BodyPart,
  type DecoPart,
  type HeadPart,
  type LegPart,
} from './partsBase';

const FAM = 'urzadzenia' as const;
const r1 = (n: number): number => Math.round(n * 10) / 10;

// ---------- small assembled details (rivets, pipes, dials, vents, patches) ----------

/** A row of rivets: dots of the detail pen every `step` units from x0 to x1 at y (a rivet is a dot, never a ring: ART 2.2). */
export function rivets(x0: number, x1: number, y: number, step = 3): Art {
  let thin = '';
  for (let x = x0; x <= x1 + 0.01; x += step) thin += dot(r1(x), y);
  return { thin };
}
/** A column of rivets at x from y0 to y1. */
export function rivetsV(x: number, y0: number, y1: number, step = 3): Art {
  let thin = '';
  for (let y = y0; y <= y1 + 0.01; y += step) thin += dot(x, r1(y));
  return { thin };
}
/** A pipe elbow leaving the body's edge at (x, y) toward `dir` (+1 right, -1 left), turning up, with a flange at each joint. */
export function pipe(x: number, y: number, dir: 1 | -1): Art {
  const a = x + dir * 5;
  const b = x + dir * 8;
  return {
    line: `M${x} ${y}L${a} ${y}Q${b} ${y} ${b} ${y - 3}L${b} ${y - 9}` + `M${x} ${y + 2.2}L${a} ${y + 2.2}Q${b + dir * 2.2} ${y + 2.2} ${b + dir * 2.2} ${y - 3}L${b + dir * 2.2} ${y - 9}`,
    thin: pl(x + dir * 2.5, y - 1.2, x + dir * 2.5, y + 3.4) + pl(b - dir * 1.2, y - 9, b + dir * 3.4, y - 9) + pl(b - dir * 1.2, y - 10.4, b + dir * 3.4, y - 10.4),
  };
}
/** A round dial: the ring and its needle (the ticks were under a pixel on the phone). */
export function dial(cx: number, cy: number, r = 3.2): Art {
  return { thin: circ(cx, cy, r) + pl(cx, cy, cx + r * 0.55, cy - r * 0.6) };
}
/** A vent of `n` short horizontal slits stacked down from (x0, y0). */
export function vent(x0: number, y0: number, w: number, n: number): Art {
  let thin = '';
  for (let i = 0; i < n; i++) thin += pl(x0, r1(y0 + i * 2.4), x0 + w, r1(y0 + i * 2.4 - 0.2));
  return { thin };
}
/** A patch plate riveted at two opposite corners. */
export function patch(x0: number, y0: number, x1: number, y1: number): Art {
  return { thin: poly(x0, y0, x1, y0 - 0.2, x1 + 0.2, y1, x0, y1 + 0.2) + dot(x0 + 1.4, y0 + 1.4) + dot(x1 - 1.4, y1 - 1.4) };
}

/** Three seeded variants of a body's small parts. */
const variantOf = (v: number, options: readonly Art[][]): Art => mergeArt(...(options[v % options.length] ?? []));

// ---------- bodies ----------
// Six trunks, six outlines. Each: a paper silhouette, one hatched strip on the lower right (light from the upper left),
// a contour with the pen lifted once on the lit corner, and one instrument for a face, set toward +x (where it looks).

/** Tall and narrow: two doors, two handles, a small display. */
const fridge: BodyPart = {
  id: 'fridge',
  family: FAM,
  tier: 0,
  w: 30,
  h: 40,
  neck: { x: 0, y: -40 },
  anchors: { topL: { x: -10, y: -40 }, topR: { x: 10, y: -40 }, back: { x: -15, y: -21 }, front: { x: -3, y: -15 }, side: { x: 15, y: -21 } },
  variants: 3,
  rise: 0,
  headChance: 0.85,
  draw: (v) => ({
    art: mergeArt(
      {
        paper: rectPath(-15, -40, 15, 0),
        hatch: rectPath(9, -26, 14.6, -0.8),
        line: boxLit(-15, -40, 15, 0) + pl(-15, -27, 15, -27.3) + pl(10.5, -37, 10.5, -31) + pl(6.5, -23.5, 6.5, -13),
        thin: 'M-10-31L-10-36.5L2-36.7L2-31Z' + dot(-1, -33.6) + pl(-12, -4, 6, -4.2),
      },
      variantOf(v, [[rivets(-11, 1, -22.6, 6)], [vent(-11, -22, 8, 3)], [dial(-7, -17, 3.4)]]),
    ),
    hips: [-9, 9],
  }),
};

/** A low disc: a dome with a carrying handle, a bumper line, one lens. */
const VAC = 'L16-26Q22-26 22-20L22-4Q22 0 19 0L-19 0Q-22 0-22-4L-22-20';
const vacuum: BodyPart = {
  id: 'vacuum',
  family: FAM,
  tier: 0,
  w: 44,
  h: 31,
  neck: { x: 7, y: -30 },
  anchors: { topL: { x: -13, y: -30 }, topR: { x: 14, y: -26 }, back: { x: -22, y: -14 }, front: { x: -8, y: -16 }, side: { x: 22, y: -14 } },
  variants: 3,
  rise: 3,
  headChance: 0.85,
  draw: (v) => ({
    art: mergeArt(
      {
        paper: `M-16-26${VAC}Q-22-26-16-26Z`,
        hatch: 'M2-8.6L22-11L22-4L19.6-0.4L2 0Z',
        line: `M-18-25.7${VAC}Q-22-23.4-20.8-24.6` + 'M-12-26Q0-34 12-26' + circ(9, -18, 4.6) + dot(10.8, -18),
        thin: 'M-22-11Q0-7 22-11',
      },
      variantOf(v, [[rivets(-18, -6, -22, 6)], [vent(-18, -21.5, 8, 3)], [dial(-11, -18, 3.2)]]),
    ),
    hips: [-14, 14],
  }),
};

/** A cylinder: the top ellipse, one cone, a tweeter. */
const speaker: BodyPart = {
  id: 'speaker',
  family: FAM,
  tier: 0,
  w: 26,
  h: 38,
  neck: { x: 0, y: -37 },
  anchors: { topL: { x: -8, y: -35 }, topR: { x: 8, y: -35 }, back: { x: -13, y: -18 }, front: { x: -3, y: -16 }, side: { x: 13, y: -18 } },
  variants: 3,
  rise: 0,
  headChance: 0.7,
  ranged: { range: 190, cooldown: 2.6, speed: 130, damageMul: 0.7, type: 'egzystencjalny' },
  draw: (v) => ({
    art: mergeArt(
      {
        paper: 'M-13-33A13 4 0 0 1 13-33L13-3Q0 4-13-3Z',
        hatch: 'M6.5-29.4L13-30.6L13-3Q10-1.2 6.5-0.4Z',
        line: 'M-13-30.4L-13-3Q0 4 13-3L13-33' + ell(0, -33, 13, 4) + circ(-2, -13, 6.4) + dot(-2, -13) + dot(-2, -24.5),
      },
      variantOf(v, [[rivetsV(-10.4, -25, -5, 10)], [vent(-9, -5.4, 8, 2)], [{ thin: ell(0, -33, 7, 1.8) }]]),
    ),
    hips: [-8, 8],
  }),
};

/** Flat, with three aerials of three lengths and a row of lamps. */
const router: BodyPart = {
  id: 'router',
  family: FAM,
  tier: 0,
  w: 38,
  h: 22,
  neck: { x: 0, y: -22 },
  anchors: { topL: { x: -9, y: -22 }, topR: { x: 9, y: -22 }, back: { x: -19, y: -11 }, front: { x: -9, y: -7 }, side: { x: 19, y: -11 } },
  variants: 3,
  rise: 18,
  headChance: 0.9,
  ranged: { range: 200, cooldown: 2.4, speed: 140, damageMul: 0.7, type: 'regulaminowy' },
  draw: (v) => ({
    art: mergeArt(
      {
        paper: rectPath(-19, -22, 19, 0),
        hatch: rectPath(3, -7, 18.6, -0.8),
        line: boxLit(-19, -22, 19, 0) + pl(-15, -22, -19, -39) + pl(15, -22, 18.5, -36) + pl(-5, -22, -5.5, -31) + dot(4, -14) + dot(9, -14) + dot(14, -14),
        thin: pl(-16, -8, 18, -8.2),
      },
      variantOf(v, [[rivets(-15, -3, -17.5, 6)], [vent(-15, -18, 8, 3)], [dial(-10, -14.5, 3)]]),
    ),
    hips: [-12, 12],
  }),
};

/** Wide, with a sheet standing in the feeder and a paper tongue hanging out of the front. */
const printer: BodyPart = {
  id: 'printer',
  family: FAM,
  tier: 0,
  w: 40,
  h: 28,
  neck: { x: -9, y: -28 },
  anchors: { topL: { x: -16, y: -28 }, topR: { x: 0, y: -28 }, back: { x: -20, y: -12 }, front: { x: 6, y: -14 }, side: { x: 20, y: -14 } },
  variants: 3,
  rise: 14,
  headChance: 0.9,
  ranged: { range: 210, cooldown: 2.2, speed: 150, damageMul: 0.8, type: 'mechaniczny' },
  // no loose small parts here: the variant sets how far the tongue hangs out
  draw: (v) => {
    const t = [29, 33, 26][v % 3] ?? 29;
    return {
      art: {
        paper: poly(-20, -28, 5, -28, 9, -42, 21, -39, 17, -28, 20, -28, 20, 0, -20, 0),
        hatch: rectPath(4, -6.6, 19.4, -0.8),
        line: boxLit(-20, -22, 20, 0) + 'M-18-22L-17.6-28L18-28.3L18.4-22' + 'M5-28L9-42L21-39L17-28' + `M20-11L${t + 2}-9Q${t + 4}-4 ${t}-1L20-3`,
        thin: pl(11, -36, 18.5, -34.2) + dot(-12, -15) + dot(-7, -15),
      },
      hips: [-13, 13],
    };
  },
};

/** A column of six lockers under a screen: one is shaded, one door stands ajar past the edge. Which ones, by the variant. */
function paczkomatArt(v: number): Art {
  const openRow = v % 3;
  const shadedRow = (v + 1) % 3;
  const yo = -30 + openRow * 10;
  const ys = -30 + shadedRow * 10;
  let knobs = '';
  for (let r = 0; r < 3; r++) if (r !== shadedRow) knobs += dot(-2.6, -25 + r * 10);
  return {
    paper: rectPath(-14, -42, 14, 0),
    hatch: rectPath(shadedRow === openRow ? 0 : 0.8, ys + 0.8, 13.2, ys + (shadedRow === 2 ? 9.2 : 9.4)),
    line: boxLit(-14, -42, 14, 0) + `M14 ${yo}L20 ${r1(yo - 1.8)}L20 ${r1(yo + 7.6)}L14 ${yo + 10}`,
    thin: 'M-9-33L-9-39L9-39.2L9-33Z' + pl(-14, -30, 14, -30.2) + pl(-14, -20, 14, -20.2) + pl(-14, -10, 14, -10.2) + pl(0, -30, 0, 0) + knobs,
  };
}

const paczkomat: BodyPart = {
  id: 'paczkomat',
  family: FAM,
  tier: 0,
  w: 28,
  h: 42,
  neck: { x: 0, y: -42 },
  anchors: { topL: { x: -9, y: -42 }, topR: { x: 9, y: -42 }, back: { x: -14, y: -21 }, front: { x: 3, y: -16 }, side: { x: 14, y: -21 } },
  variants: 3,
  rise: 0,
  headChance: 0.6,
  ranged: { range: 230, cooldown: 3.2, speed: 105, damageMul: 1.2, type: 'mechaniczny' },
  draw: (v) => ({ art: paczkomatArt(v), hips: [-8, 8] }),
};

export const DEVICE_BODIES: readonly BodyPart[] = [fridge, vacuum, speaker, router, printer, paczkomat];

// ---------- legs ----------

/** Long jointed stilts: hip, a knee with a pin, an ankle, a foot of two claw strokes. One element per leg. */
const stilts: LegPart = {
  id: 'stilts',
  gait: 'stalk',
  lenMin: 26,
  lenMax: 44,
  draw(hips, len, phase) {
    return hips.map((hx, i) => {
      const k = (i + phase) % 2 === 0 ? 3.4 : -3.4;
      const kx = r1(hx + k);
      const ky = r1(len * 0.45);
      const ax = r1(hx + k * 0.2);
      const ay = r1(len - 3.2);
      return `M${hx} 0L${kx} ${ky}L${ax} ${ay}L${r1(ax + 3.6)} ${r1(len)}M${ax} ${ay}L${r1(ax - 1.8)} ${r1(len)}` + circ(kx, ky, 1.5);
    });
  },
};

/** A wheel on a strut: the strut runs down to the axle, the wheel carries two spokes. */
const wheels: LegPart = {
  id: 'wheels',
  gait: 'roll',
  lenMin: 22,
  lenMax: 30,
  draw(hips, len, phase) {
    const rw = 6.5;
    const cy = len - rw;
    const d = phase === 0 ? rw : rw * 0.71;
    return hips.map((hx) => {
      const spokes = phase === 0 ? pl(hx - d, cy, hx + d, cy) + pl(hx, cy - d, hx, cy + d) : pl(hx - d, cy - d, hx + d, cy + d) + pl(hx - d, cy + d, hx + d, cy - d);
      return pl(hx, 0, hx, cy - rw) + circ(hx, cy, rw) + spokes;
    });
  },
};

/** A tread loop raised on two braced struts of at least 18 units. Two elements: the loop, the struts. */
const treads: LegPart = {
  id: 'treads',
  gait: 'crawl',
  lenMin: 27,
  lenMax: 36,
  pivots: (hips) => {
    const mid = (Math.min(...hips) + Math.max(...hips)) / 2;
    return [mid, mid];
  },
  draw(hips, len, phase) {
    const x0 = Math.min(...hips) - 9;
    const x1 = Math.max(...hips) + 9;
    const y0 = len - 9;
    const loop = `M${x0 + 4.5} ${y0}L${x1 - 4.5} ${y0}A4.5 4.5 0 0 1 ${x1 - 4.5} ${len}L${x0 + 4.5} ${len}A4.5 4.5 0 0 1 ${x0 + 4.5} ${y0}Z`;
    let teeth = '';
    for (let x = x0 + 7 + phase * 5; x < x1 - 5; x += 10) teeth += pl(x, y0, x, y0 - 2);
    const wheelsD = dot(x0 + 5.5, len - 4.5) + dot((x0 + x1) / 2, len - 4.5) + dot(x1 - 5.5, len - 4.5);
    let struts = '';
    for (const hx of hips) {
      const out = hx < 0 ? -1 : 1;
      struts += pl(hx, 0, hx, y0) + pl(hx, r1(y0 * 0.45), hx + out * 6, y0);
    }
    return [loop + teeth + wheelsD, struts];
  },
};

/** A coil spring on a post, a plate at each end. */
const spring: LegPart = {
  id: 'spring',
  gait: 'pogo',
  lenMin: 18,
  lenMax: 30,
  pivots: () => [0],
  draw(_hips, len, phase) {
    const top = 4;
    const coilLen = (len - top - 3) * (phase === 0 ? 1 : 0.78);
    const amp = 4.8;
    const n = 8;
    let d = `M0 0L0 ${top}` + pl(-4.5, top, 4.5, top) + `M0 ${top}`;
    for (let i = 1; i <= n; i++) d += `L${i % 2 === 1 ? amp : -amp} ${r1(top + (i / n) * coilLen)}`;
    d += `L0 ${r1(top + coilLen)}L0 ${len}` + pl(-5.5, len, 5.5, len);
    return [d];
  },
};

export const DEVICE_LEGS: readonly LegPart[] = [stilts, wheels, treads, spring];

// ---------- arms ----------

/** The two segments of an arm from the shoulder at (0, 0), with a pin across the elbow. Returns the wrist. One contour path. */
function armSegments(pose: number): { art: Art; wx: number; wy: number } {
  const ex = 9;
  const ey = [2, -3, 5][pose % 3] ?? 2;
  const wx = [15, 18, 13][pose % 3] ?? 15;
  const wy = [12, 6, 15][pose % 3] ?? 12;
  return { art: { line: `M0 0L${ex} ${ey}L${wx} ${wy}` + `M${ex - 1.8} ${ey + 1.6}l3.4 -3.4` }, wx, wy };
}

const tool = (id: string, at: (x: number, y: number) => string): ArmPart => ({
  id,
  draw(pose) {
    const s = armSegments(pose);
    return { line: (s.art.line ?? '') + at(s.wx, s.wy) };
  },
});

/** Tools keep their silhouette and lose their inner strokes (LA perf 6): each is the wrist's one prop. */
export const DEVICE_ARMS: readonly ArmPart[] = [
  tool('pincer', (x, y) => `M${x} ${y}Q${x + 5.5} ${y + 2.5} ${x + 3.6} ${y + 9}M${x} ${y}Q${x - 3.4} ${y + 4} ${x + 0.2} ${y + 9.4}`),
  tool('plug', (x, y) => `M${x - 3} ${y + 1}h6v5h-6Z` + `M${x - 1.4} ${y + 6}v3.6M${x + 1.4} ${y + 6}v3.6`),
  tool('funnel', (x, y) => poly(x - 1.2, y + 0.6, x + 1.2, y + 0.6, x + 5.6, y + 8, x - 5.6, y + 8) + pl(x, y + 8, x, y + 11)),
  tool('crank', (x, y) => pl(x, y, x, y + 5.5, x + 6, y + 5.5, x + 6, y + 9.6) + pl(x + 3.8, y + 9.6, x + 8.2, y + 9.6)),
  tool('stamp', (x, y) => pl(x, y, x, y + 5.4) + `M${x - 5} ${y + 5.4}h10v4.6h-10Z`),
];

// ---------- heads ----------
// The face of a device is one instrument (ART 2.5): a lens, a periscope, a small screen with a bracket mouth, a dish.
// Each carries its paper so it covers the trunk behind it, and no hatch: the head stays the lightest shape of the figure.

export const DEVICE_HEADS: readonly HeadPart[] = [
  {
    id: 'lens',
    h: 15,
    hw: 16,
    art: {
      paper: poly(-6, -14, 14, -15.5, 14, -1.5, -6, -3),
      line: pl(0, 0, 0, -3) + 'M-3.6-14.2L14-15.5L14-1.5L-6-3L-6-11.8' + ell(14, -8.5, 2.4, 6.6) + dot(15, -8.5),
    },
  },
  {
    id: 'periscope',
    h: 20,
    hw: 12,
    art: {
      paper: poly(-3, 0, -3, -17, 10, -17, 10, -13, 3, -13, 3, 0),
      line: 'M-3 0L-3-14.6M-0.8-17L10-17' + 'M3 0L3-13L10-13' + pl(10.4, -19, 10.4, -11) + dot(7.2, -15),
    },
  },
  {
    id: 'screen',
    h: 17,
    hw: 10,
    art: {
      paper: rectPath(-9, -16, 9, -3),
      line: pl(0, 0, 0, -3) + 'M-6.6-16L9.5-16.3L9-3L-9.5-2.7L-9-14.2' + dot(-1.6, -11.6) + dot(4.8, -11.6),
      thin: 'M-1.6-6.4Q2-8.2 5.4-6.6',
    },
  },
  {
    id: 'dish',
    h: 19,
    hw: 12,
    art: {
      paper: 'M-8-6Q-3-17 9-14Q4-4-8-6Z',
      line: pl(0, 0, 0, -5.4) + 'M-6.6-8.4Q-2-16.6 9-14Q4-4-8-6' + pl(1, -10, 9, -18.5) + circ(9.8, -19.8, 1.5),
    },
  },
];

// ---------- decorations ----------
// One per figure (ART 1.2). Contour pen only, no hatch; the label carries its paper.

export const DEVICE_DECOS: readonly DecoPart[] = [
  {
    id: 'antenna',
    family: FAM,
    slot: 'top',
    anchors: ['topL', 'topR'],
    rise: 18,
    draw: () => ({ art: { line: 'M0 0L-1-9L2-15' + pl(-1, -9, -5, -13) + circ(2.6, -16.6, 1.6) } }),
  },
  {
    id: 'wifi',
    family: FAM,
    slot: 'top',
    anchors: ['topR', 'topL'],
    rise: 12,
    draw: () => ({ art: { line: 'M-3-5Q0-8 3-5M-6-8Q0-14 6-8' + dot(0, -2.2) } }),
  },
  {
    id: 'cable',
    family: FAM,
    slot: 'side',
    anchors: ['back'],
    rise: 0,
    draw: () => ({ art: { line: 'M0 0C-8 2-11 9-7 15C-4 20-9 24-5 28' + poly(-8, 28, -3, 29.5, -4.2, 33.7, -9.2, 32.2) + pl(-6.6, 33, -6, 36.4) } }),
  },
  {
    id: 'smart',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'side'],
    rise: 0,
    draw: () => ({
      art: { paper: rectPath(-8, -3.8, 8, 3.8), line: 'M-6-3.8L8.4-4L8 3.8L-8.4 4L-8-2.2' },
      texts: [{ key: 'enemies.deco.smart', x: 0, y: 1.9, size: 6, font: 'mono', rot: -3 }],
    }),
  },
  {
    id: 'qr',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'side', 'back'],
    rise: 0,
    draw: () => ({
      art: {
        line: 'M-4-6L6.4-6.2L6 6L-6.4 6.2L-6-4.4',
        thin: 'M-3.8-1.8v-2h2M1.8-3.8h2v2M-3.8 1.8v2h2' + dot(2.8, 2.8),
      },
    }),
  },
  {
    id: 'fan',
    family: FAM,
    slot: 'side',
    anchors: ['side', 'front', 'back'],
    rise: 0,
    draw: () => ({ art: { line: circ(0, 0, 6.6), thin: 'M-5.4-1Q0-4 5.4 1M1-5.4Q4 0-1 5.4' } }),
  },
  {
    id: 'tape',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'back', 'side'],
    rise: 0,
    draw: () => ({ art: { line: poly(-7, -3, 5, 3, 7, 0.4, -5, -5.6) + 'M-1.6 0.4L-7 3L-5 5.6L1.4 2.4M2.6-1.8L5-3L7-0.4' } }),
  },
];
