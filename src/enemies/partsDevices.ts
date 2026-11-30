/** Urzadzenia: smart devices drawn as Mroz contraptions. Bodies, legs, arms, heads, decorations. */
import {
  box,
  circ,
  ell,
  hatchRect,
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

/** A row of rivets: ink dots of r 0.55 every 3 units from x0 to x1 at y. */
export function rivets(x0: number, x1: number, y: number): Art {
  let ink = '';
  for (let x = x0; x <= x1 + 0.01; x += 3) ink += circ(r1(x), y, 0.55);
  return { ink };
}
/** A column of rivets at x from y0 to y1. */
export function rivetsV(x: number, y0: number, y1: number): Art {
  let ink = '';
  for (let y = y0; y <= y1 + 0.01; y += 3) ink += circ(x, r1(y), 0.55);
  return { ink };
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
/** A round dial with three ticks and a needle. */
export function dial(cx: number, cy: number, r = 3.2): Art {
  return {
    line: circ(cx, cy, r),
    thin: pl(cx - r + 0.8, cy, cx - r + 1.8, cy) + pl(cx, cy - r + 0.8, cx, cy - r + 1.8) + pl(cx + r - 0.8, cy, cx + r - 1.8, cy) + pl(cx, cy, cx + r * 0.55, cy - r * 0.6),
    ink: circ(cx, cy, 0.7),
  };
}
/** A vent of `n` short horizontal slits stacked down from (x0, y0). */
export function vent(x0: number, y0: number, w: number, n: number): Art {
  let thin = '';
  for (let i = 0; i < n; i++) thin += pl(x0, r1(y0 + i * 1.8), x0 + w, r1(y0 + i * 1.8 - 0.2));
  return { thin };
}
/** A patch plate riveted at its four corners. */
export function patch(x0: number, y0: number, x1: number, y1: number): Art {
  return { thin: box(x0, y0, x1, y1, 0.4), ink: circ(x0 + 1.1, y0 + 1.1, 0.5) + circ(x1 - 1.1, y0 + 1.1, 0.5) + circ(x0 + 1.1, y1 - 1.1, 0.5) + circ(x1 - 1.1, y1 - 1.1, 0.5) };
}
/** The shaded side cross-hatched: the second direction of hatching over a strip. */
const cross = (x0: number, y0: number, x1: number, y1: number): Art => ({ thin: hatchRect(x0, y0, x1, y1, 2.6, true) });

/** Three seeded variants of a body's small parts. */
const variantOf = (v: number, options: readonly Art[][]): Art => mergeArt(...(options[v % options.length] ?? []));

// ---------- bodies ----------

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
        line: box(-15, -40, 15, 0) + pl(-15, -27, 15, -27) + pl(10.5, -37, 10.5, -31) + pl(10.5, -24, 10.5, -12),
        thin: box(-10, -37, 5, -32, 0.5) + pl(-13, -5, 13, -5) + pl(-10, -9, 5, -9) + hatchRect(7.5, -25, 14.5, -6.5, 2.6),
        hatch: rectPath(-9, -36, 4, -33),
        ink: circ(7.5, -34.5, 0.9),
      },
      cross(7.5, -25, 14.5, -6.5),
      variantOf(v, [
        [rivets(-12, 12, -38.4), dial(-8, -19), pipe(-15, -12, -1)],
        [vent(-12, -24.5, 9, 4), patch(-11, -16.5, -1, -11), rivetsV(-13.3, -25, -2)],
        [patch(-4, -25, 5, -18), rivets(-12, 6, -29.6), pipe(-15, -33, -1)],
      ]),
    ),
    hips: [-9, 9],
  }),
};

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
        line:
          'M-19 0Q-22 0-22-4L-22-20Q-22-26-16-26L16-26Q22-26 22-20L22-4Q22 0 19 0Z' +
          'M-12-26Q-12-30 0-30Q12-30 12-26' +
          pl(-3, -30, -3, -33) +
          'M-3-33Q0-35 3-33' +
          pl(3, -33, 3, -30),
        thin: 'M-22-11Q0-7 22-11' + circ(5, -18, 4) + circ(5, -18, 1.5) + pl(-17, -3, -6, -3) + pl(12, -3, 19, -3) + hatchRect(8, -10, 20.5, -1.4, 2.7),
        ink: circ(-11, -17, 0.9),
      },
      cross(8, -10, 20.5, -1.4),
      variantOf(v, [
        [rivets(-19, 19, -23.6), dial(15, -18.5, 3)],
        [vent(-19, -22.5, 6, 4), pipe(-22, -8, -1), rivets(-4, 2, -13.5)],
        [patch(-20, -23, -13, -15), rivets(-10, 19, -23.6), dial(15, -18.5, 3)],
      ]),
    ),
    hips: [-14, 14],
  }),
};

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
  draw: (v) => {
    let dots = '';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) dots += circ(-10 + c * 3.3 + (r % 2) * 1.6, -27 + r * 4.8, 0.5);
    return {
      art: mergeArt(
        {
          line: pl(-13, -33, -13, -3) + pl(13, -33, 13, -3) + 'M-13-3Q0 4 13-3' + ell(0, -33, 13, 4),
          thin: ell(0, -33, 8.5, 2.4) + hatchRect(4, -29, 12.5, -3, 2.6, true),
          hatch: 'M3-30.6L13-30L13-3Q8-0.6 3-1.4Z',
          ink: dots + circ(10, -33, 0.9),
        },
        variantOf(v, [
          [pipe(-13, -14, -1), rivets(-11, 2, -30.2)],
          [rivetsV(3.2, -27, -4), dial(-6, -33.2, 2.2), vent(-11, -6.5, 8, 2)],
          [patch(-12, -8, -4, -3.5), pipe(-13, -24, -1), rivetsV(3.2, -27, -4)],
        ]),
      ),
      hips: [-8, 8],
    };
  },
};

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
        line: box(-19, -22, 19, 0) + pl(-15, -22, -18, -38) + pl(15, -22, 18, -37) + circ(-18.4, -39.6, 1.7) + circ(18.4, -38.6, 1.7),
        thin:
          circ(-11, -13, 1.3) +
          circ(-6.5, -13, 1.3) +
          circ(-2, -13, 1.3) +
          box(8, -15, 11, -10, 0.4) +
          box(13, -15, 16, -10, 0.4) +
          pl(-16, -18, -5, -18) +
          pl(-16, -20, -5, -20) +
          hatchRect(-18, -7, 18, -1.2, 2.7) +
          pl(-16.4, -30, -14.4, -30.3) +
          pl(16.6, -30, 18.6, -30.3),
        ink: circ(-11, -13, 0.8) + circ(-6.5, -13, 0.8),
      },
      cross(6, -7, 18, -1.2),
      variantOf(v, [
        [rivets(1, 17, -19.6)],
        [pipe(-19, -12, -1), vent(1, -20, 5, 3)],
        [patch(1, -21, 7, -16.5), rivetsV(-17.4, -16, -9), dial(4, -12.5, 2.2)],
      ]),
    ),
    hips: [-12, 12],
  }),
};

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
  draw: (v) => ({
    art: mergeArt(
      {
        line: box(-20, -22, 20, 0) + box(-18, -28, 18, -22, 0.7) + 'M5-28L9-42L21-39L17-28' + 'M20-9Q29-8 27 0',
        thin:
          box(-16, -19.5, -4, -13, 0.5) +
          circ(0, -16, 1.4) +
          circ(4, -16, 1.4) +
          pl(-20, -8, 20, -8) +
          pl(10.5, -37, 19, -35) +
          pl(10, -34, 18, -32.5) +
          pl(9.5, -31, 15, -30) +
          hatchRect(-18, -6.5, 18, -1.2, 2.7),
        hatch: rectPath(-15, -18.5, -5, -14),
      },
      cross(6, -6.5, 18, -1.2),
      variantOf(v, [
        [rivets(-18, 18, -10.4), dial(12.5, -15.5, 3)],
        [vent(9, -20, 9, 4), pipe(-20, -15, -1)],
        [patch(8.5, -20.5, 18, -11.5), rivets(-15, -6, -25)],
      ]),
    ),
    hips: [-13, 13],
  }),
};

function paczkomatArt(v: number): Art {
  let thin = box(-10, -39, 10, -31, 0.6);
  let hatch = rectPath(-8.5, -37.5, 8.5, -32.5);
  let ink = '';
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const x0 = -11.5 + c * 7.7;
      const y0 = -27.5 + r * 8.2;
      if (r === 1 && c === 2) {
        // an open locker: the door stands ajar
        thin += box(x0, y0, x0 + 7, y0 + 7, 0.3) + poly(x0 + 7, y0, x0 + 11.5, y0 - 1.6, x0 + 11.5, y0 + 5.4, x0 + 7, y0 + 7);
        continue;
      }
      thin += box(x0, y0, x0 + 7, y0 + 7, 0.3);
      if ((r === 2 && c === 0) || (r === 0 && c === 1)) {
        hatch += rectPath(x0 + 0.8, y0 + 0.8, x0 + 6.2, y0 + 6.2);
        thin += hatchRect(x0 + 0.8, y0 + 0.8, x0 + 6.2, y0 + 6.2, 2.4, true);
      } else ink += circ(x0 + 5.3, y0 + 3.5, 0.5);
    }
  }
  return mergeArt(
    { line: box(-14, -42, 14, 0), thin, hatch, ink },
    variantOf(v, [
      [rivetsV(-12.8, -40, -2), rivets(-8, 8, -40.6)],
      [pipe(-14, -20, -1), rivets(-8, 8, -29.4)],
      [patch(-11.9, -11.6, -4.1, -4), rivetsV(12.8, -40, -2)],
    ]),
  );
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

/** Long jointed stilts: hip, a knee with a pin, an ankle, a foot of two claw strokes. */
const stilts: LegPart = {
  id: 'stilts',
  lenMin: 26,
  lenMax: 44,
  draw(hips, len, phase) {
    return hips.map((hx, i) => {
      const k = (i + phase) % 2 === 0 ? 3.4 : -3.4;
      const kx = r1(hx + k);
      const ky = r1(len * 0.45);
      const ax = r1(hx + k * 0.2);
      const ay = r1(len - 3.2);
      const out = hx < 0 ? -1 : 1;
      return (
        `M${hx} 0L${kx} ${ky}L${ax} ${ay}` +
        circ(kx, ky, 1.4) +
        circ(ax, ay, 0.9) +
        `M${ax} ${ay}L${r1(ax + out * 3.4)} ${r1(len)}M${ax} ${ay}L${r1(ax - out * 1.6)} ${r1(len)}` +
        `M${r1(hx + k * 0.5 - 1.6)} ${r1(len * 0.22)}L${r1(hx + k * 0.5 + 1.6)} ${r1(len * 0.22)}`
      );
    });
  },
};

/** A wheel on a fork: a strut down from the hip, a crown, two prongs to the axle. */
const wheels: LegPart = {
  id: 'wheels',
  lenMin: 22,
  lenMax: 30,
  draw(hips, len, phase) {
    const rw = 6.5;
    const cy = len - rw;
    const crown = cy - rw - 4;
    const d = phase === 0 ? rw : rw * 0.71;
    return hips.map((hx) => {
      const spokes = phase === 0 ? pl(hx - d, cy, hx + d, cy) + pl(hx, cy - d, hx, cy + d) : pl(hx - d, cy - d, hx + d, cy + d) + pl(hx - d, cy + d, hx + d, cy - d);
      return (
        pl(hx, 0, hx, crown) +
        pl(hx - 2.6, crown, hx + 2.6, crown) +
        pl(hx - 2.6, crown, hx - 1.6, cy) +
        pl(hx + 2.6, crown, hx + 1.6, cy) +
        circ(hx, r1(crown * 0.45), 1.1) +
        circ(hx, cy, rw) +
        circ(hx, cy, 1.2) +
        spokes
      );
    });
  },
};

/** A tread loop raised on two braced struts. */
const treads: LegPart = {
  id: 'treads',
  lenMin: 20,
  lenMax: 28,
  draw(hips, len, phase) {
    const x0 = Math.min(...hips) - 9;
    const x1 = Math.max(...hips) + 9;
    const y0 = len - 9;
    const loop = `M${x0 + 4.5} ${y0}L${x1 - 4.5} ${y0}A4.5 4.5 0 0 1 ${x1 - 4.5} ${len}L${x0 + 4.5} ${len}A4.5 4.5 0 0 1 ${x0 + 4.5} ${y0}Z`;
    let teeth = '';
    for (let x = x0 + 6 + phase * 2; x < x1 - 4; x += 4) teeth += pl(x, len, x, len + 1.6) + pl(x, y0, x, y0 - 1.6);
    let wheelsD = '';
    const n = 3;
    for (let i = 0; i < n; i++) wheelsD += circ(x0 + 6 + ((x1 - x0 - 12) * i) / (n - 1), len - 4.5, 2.2);
    return [
      loop + teeth + wheelsD,
      ...hips.map((hx) => {
        const out = hx < 0 ? -1 : 1;
        const mid = r1(y0 * 0.5);
        return pl(hx, 0, hx, y0) + pl(hx, mid, hx + out * 5, y0) + circ(hx, mid, 1.1) + pl(hx - 2, y0, hx + 2, y0);
      }),
    ];
  },
};

/** A coil spring on a post, a plate at each end. */
const spring: LegPart = {
  id: 'spring',
  lenMin: 18,
  lenMax: 30,
  draw(_hips, len, phase) {
    const top = 4;
    const coilLen = (len - top - 3) * (phase === 0 ? 1 : 0.78);
    const amp = 4.6;
    const n = 12;
    let d = `M0 0L0 ${top}` + pl(-4, top, 4, top) + `M0 ${top}`;
    for (let i = 1; i <= n; i++) d += `L${i % 2 === 1 ? amp : -amp} ${r1(top + (i / n) * coilLen)}`;
    d += `L0 ${r1(top + coilLen)}L0 ${len}` + pl(-5, len, 5, len) + pl(-3, r1(len - 2), 3, r1(len - 2));
    return [d];
  },
};

export const DEVICE_LEGS: readonly LegPart[] = [stilts, wheels, treads, spring];

// ---------- arms ----------

/** The two segments of an arm from the shoulder at (0, 0): a pipe with a pin at the shoulder and the elbow. Returns the wrist. */
function armSegments(pose: number): { art: Art; wx: number; wy: number } {
  const ex = 9;
  const ey = [2, -3, 5][pose % 3] ?? 2;
  const wx = [15, 18, 13][pose % 3] ?? 15;
  const wy = [12, 6, 15][pose % 3] ?? 12;
  return {
    art: {
      line: circ(0, 0, 1.8) + `M0 0L${ex} ${ey}L${wx} ${wy}` + circ(ex, ey, 1.4),
      thin: `M0.4 1.7L${ex + 0.2} ${ey + 1.7}M${ex + 1.4} ${ey + 0.6}L${wx + 1.3} ${wy - 0.2}`,
      ink: circ(wx, wy, 0.8),
    },
    wx,
    wy,
  };
}

const tool = (id: string, at: (x: number, y: number) => Art): ArmPart => ({
  id,
  draw(pose) {
    const s = armSegments(pose);
    return mergeArt(s.art, at(s.wx, s.wy));
  },
});

export const DEVICE_ARMS: readonly ArmPart[] = [
  tool('pincer', (x, y) => ({
    line: `M${x} ${y}Q${x + 4.5} ${y + 2.5} ${x + 3.4} ${y + 8}M${x} ${y}Q${x - 2.4} ${y + 4} ${x + 0.4} ${y + 8.6}`,
    thin: pl(x + 3.4, y + 8, x + 1.8, y + 7.2) + pl(x + 0.4, y + 8.6, x + 1.6, y + 7.4),
  })),
  tool('plug', (x, y) => ({
    line: box(x - 2.6, y + 1, x + 2.6, y + 5.4, 0.4),
    thin: pl(x - 1.3, y + 5.4, x - 1.3, y + 8.4) + pl(x + 1.3, y + 5.4, x + 1.3, y + 8.4),
    hatch: rectPath(x - 2, y + 1.6, x + 2, y + 4.8),
  })),
  tool('funnel', (x, y) => ({
    line: poly(x - 1.2, y + 0.6, x + 1.2, y + 0.6, x + 5, y + 7.5, x - 5, y + 7.5),
    thin: ell(x, y + 7.5, 5, 1.2) + pl(x, y + 7.5, x, y + 10.5),
    hatch: poly(x + 0.4, y + 1, x + 1.2, y + 1, x + 5, y + 7.2, x + 1.8, y + 7.2),
  })),
  tool('crank', (x, y) => ({
    line: pl(x, y, x, y + 5.5, x + 5.5, y + 5.5, x + 5.5, y + 8.5),
    thin: pl(x - 1.6, y + 2.6, x + 1.6, y + 2.6),
    ink: circ(x + 5.5, y + 9.6, 1.4),
  })),
  tool('stamp', (x, y) => ({
    line: circ(x, y + 2, 1.9) + pl(x, y + 3.9, x, y + 6.2) + box(x - 4.6, y + 6.2, x + 4.6, y + 9.6, 0.4),
    ink: rectPath(x - 4.2, y + 9.8, x + 4.2, y + 11),
  })),
];

// ---------- heads ----------

export const DEVICE_HEADS: readonly HeadPart[] = [
  {
    id: 'lens',
    h: 15,
    hw: 16,
    art: {
      line: pl(-4, 0, -4, -3) + pl(4, 0, 4, -3) + box(-6, -14, 7, -3) + 'M7-13L14-14.5L14-2.5L7-4' + ell(14, -8.5, 2.2, 6.2),
      thin: ell(14, -8.5, 1, 3) + pl(10.5, -13.7, 10.5, -3.3) + hatchRect(-5, -8, 6, -3.6, 2.6),
      ink: circ(14, -8.5, 0.9) + circ(-3, -11.5, 0.9),
    },
  },
  {
    id: 'periscope',
    h: 20,
    hw: 12,
    art: {
      line: pl(-3, 0, -3, -17, 10, -17) + pl(3, 0, 3, -13, 10, -13) + pl(10, -18.5, 10, -11.5),
      thin: pl(-4.5, -5, 4.5, -5) + pl(-4.5, -8, 4.5, -8) + ell(10, -15, 1.2, 2.5),
      ink: circ(10.6, -15, 0.8),
    },
  },
  {
    id: 'screen',
    h: 17,
    hw: 10,
    art: {
      line: pl(-2, 0, -2, -3) + pl(2, 0, 2, -3) + box(-9, -16, 9, -3),
      thin: box(-7, -14, 7, -5, 0.4) + 'M-3-6.3Q0-8 3-6.3',
      hatch: rectPath(-7, -9.5, 7, -5),
      ink: circ(-2.9, -12.3, 1.2) + circ(2.9, -12.3, 1.2),
    },
  },
  {
    id: 'dish',
    h: 19,
    hw: 12,
    art: {
      line: pl(0, 0, 0, -6) + 'M-8-6Q-3-17 9-14' + 'M-8-6Q4-4 9-14' + pl(1, -10, 9, -18.5) + circ(9.6, -19.6, 1.5),
      thin: 'M-5-7.5Q-1-11 4-11.5',
      hatch: 'M-7.4-6.4Q-3-15.5 8-13.6Q4-5.6-7.4-6.4Z',
    },
  },
];

// ---------- decorations ----------

export const DEVICE_DECOS: readonly DecoPart[] = [
  {
    id: 'antenna',
    family: FAM,
    slot: 'top',
    anchors: ['topL', 'topR'],
    rise: 18,
    draw: () => ({ art: { line: 'M0 0L-1-9L2-15', thin: pl(-1, -9, -5, -13), ink: circ(2.6, -16.6, 1.6) } }),
  },
  {
    id: 'wifi',
    family: FAM,
    slot: 'top',
    anchors: ['topR', 'topL'],
    rise: 12,
    draw: () => ({ art: { line: 'M-3-5Q0-8 3-5M-6-8Q0-14 6-8', ink: circ(0, -2.2, 1.1) } }),
  },
  {
    id: 'cable',
    family: FAM,
    slot: 'side',
    anchors: ['back'],
    rise: 0,
    draw: () => ({
      art: {
        line: 'M0 0C-8 2-11 9-7 15C-4 20-9 24-5 28' + poly(-8, 28, -3, 29.5, -4.2, 33.7, -9.2, 32.2),
        thin: pl(-5.5, 33.5, -5, 36),
      },
    }),
  },
  {
    id: 'smart',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'side'],
    rise: 0,
    draw: () => ({
      art: { line: box(-8, -3.8, 8, 3.8, 0.5), thin: 'M8-3.8Q6.5-1.5 8 0.6' },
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
        line: box(-6, -6, 6, 6, 0.5),
        thin: box(-4.6, -4.6, -1.6, -1.6, 0.2) + box(1.6, -4.6, 4.6, -1.6, 0.2) + box(-4.6, 1.6, -1.6, 4.6, 0.2),
        hatch: rectPath(2, 2, 4.4, 4.4),
        ink: circ(0, 0, 0.8) + circ(-0.2, 3.6, 0.7),
      },
    }),
  },
  {
    id: 'fan',
    family: FAM,
    slot: 'side',
    anchors: ['side', 'front', 'back'],
    rise: 0,
    draw: () => ({
      art: {
        line: circ(0, 0, 6.6),
        thin: 'M0 0Q3.6-3.6 0-6M0 0Q5 3.6 6 0M0 0Q-3.6 3.6 0 6M0 0Q-5-3.6-6 0',
        ink: circ(0, 0, 1.3),
      },
    }),
  },
  {
    id: 'tape',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'back', 'side'],
    rise: 0,
    draw: () => ({
      art: {
        line: poly(-7, -3, 5, 3, 7, 0.4, -5, -5.6) + poly(-7, 3, 5, -3, 7, -0.4, -5, 5.6),
        hatch: poly(-7, -3, 5, 3, 7, 0.4, -5, -5.6),
      },
    }),
  },
];
