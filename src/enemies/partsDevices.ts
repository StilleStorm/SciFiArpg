/** Urzadzenia: smart devices drawn as Mroz contraptions. Bodies, legs, arms, heads, decorations. */
import {
  circ,
  dot,
  ell,
  mergeArt,
  pl,
  poly,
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
// Six trunks, six outlines. Nobody stands in front elevation (ART 2.5): the boxes are drawn as solids, the front face
// flat, the top and the right wall receding up and to the right. The right wall is in shade (light from the upper left)
// and is the one hatched region; the contour is lifted once at the lit corner; the face is one instrument.
// Budget (ART 2.6), part side: a trunk has at most 48 path commands, legs 20, an arm 15, a head 20, a decoration 11.
// Fill paths (paper, hatch) are left open: a fill closes itself, and a Z is a command.

interface Crate {
  paper: string;
  side: string;
  line: string;
  thin: string;
}

/**
 * A box as a solid: x0..x1 wide, h tall, its depth drawn `d` to the right and `u` up. Paper is the whole silhouette, `side`
 * the right wall, `line` the outer contour (two corners overshoot, the lit one is open), `thin` the three inner edges.
 */
function crate(x0: number, x1: number, h: number, d: number, u: number): Crate {
  const xf = x1 - d;
  const yf = -(h - u);
  const f = 1 - 1.7 / Math.hypot(d, u);
  return {
    paper: `M${x0} 0H${xf}L${x1} ${-u}V${-h}H${x0 + d}L${x0} ${yf}`,
    side: `M${xf} 0L${x1} ${-u}V${-h}L${xf} ${yf}`,
    line:
      `M${x0} ${r1(yf + 1.5)}L${r1(x0 - 0.2)} 1.1M${r1(x0 - 1.1)} 0L${xf} .2L${r1(x1 + 0.1)} ${-u}L${x1} ${r1(-h - 1.1)}` +
      `M${r1(x1 + 1.1)} ${-h}L${x0 + d} ${r1(-h - 0.2)}L${r1(x0 + d * (1 - f))} ${r1(-h + u * f)}`,
    thin: `M${x0} ${yf}L${xf} ${r1(yf + 0.2)}L${x1} ${-h}M${xf} ${yf}L${r1(xf + 0.2)} 0`,
  };
}

/** Tall and narrow: two doors, two handles on the opening side, a small display. */
const FRIDGE = crate(-15, 15, 40, 5, 4);
const fridge: BodyPart = {
  id: 'fridge',
  family: FAM,
  tier: 0,
  w: 30,
  h: 40,
  neck: { x: 0, y: -40 },
  anchors: { topL: { x: -6, y: -40 }, topR: { x: 11, y: -40 }, back: { x: -15, y: -21 }, front: { x: -3, y: -15 }, side: { x: 15, y: -21 } },
  variants: 3,
  rise: 0,
  headChance: 0.85,
  draw: (v) => ({
    art: mergeArt(
      {
        paper: FRIDGE.paper,
        hatch: FRIDGE.side,
        line: FRIDGE.line,
        thin: FRIDGE.thin + 'M-15-23.6L10-23.4' + 'M6.6-33v5.4M6.6-20.4v9' + 'M-10.6-33.4h8.6v5h-8.6Z' + dot(-3.8, -30.9),
      },
      variantOf(v, [[rivets(-11, 1, -4, 6)], [vent(-11, -8.6, 7, 3)], [dial(-9, -6.4, 3)]]),
    ),
    hips: [-9, 9],
  }),
};

/**
 * A low disc seen a little from above, with the sensor turret of a robot vacuum toward the front and a side brush under
 * the front edge. The turret's one lens is its face.
 */
const vacuum: BodyPart = {
  id: 'vacuum',
  family: FAM,
  tier: 0,
  w: 44,
  h: 31,
  neck: { x: 7, y: -30 },
  anchors: { topL: { x: -13, y: -17 }, topR: { x: -8, y: -18 }, back: { x: -22, y: -10 }, front: { x: -9, y: -5.5 }, side: { x: 22, y: -10 } },
  variants: 3,
  rise: 3,
  headChance: 0.85,
  draw: (v) => ({
    art: mergeArt(
      {
        paper: 'M-22-16V-4.5A22 5 0 0 0 22-4.5V-16A22 5.5 0 0 0 14-20.2V-28A7 2 0 0 0 0-28V-21.5A22 5.5 0 0 0-22-16',
        hatch: 'M6-10.7A22 5.5 0 0 0 22-16V-4.5A22 5 0 0 1 6 .3',
        line:
          'M-22-15.4V-4.5A22 5 0 0 0 22-4.5V-16A22 5.5 0 0 0 14-20.2V-28A7 2 0 0 0 0-28V-21.5A22 5.5 0 0 0-20.5-18' +
          'M19.5-2l6.5 2.2M18.6-1.2l3.6 5.2' +
          dot(10.6, -23.5),
        thin: 'M-22-16A22 5.5 0 0 0 22-16' + 'M0-28A7 2 0 0 0 14-28' + 'M0-21.5V-18.5A7 2 0 0 0 14-18.5V-20.2' + circ(9.5, -23.5, 2.5),
      },
      variantOf(v, [
        [{ thin: dot(-15, -16.4) + dot(-10.5, -14.3) + dot(-5.5, -13.1) }],
        [{ thin: 'M-22-10A22 5 0 0 0 6-5.2' + dot(-12, -3.6) }],
        [{ thin: 'M-16-15.6Q-11-12.6-4-12.4' + dot(-13, -17.4) + dot(-8, -16.2) }],
      ]),
    ),
    hips: [-14, 14],
  }),
};

/** A cylinder that narrows upward: the top ellipse, one cone set toward the front, a tweeter. */
const speaker: BodyPart = {
  id: 'speaker',
  family: FAM,
  tier: 0,
  w: 26,
  h: 38,
  neck: { x: 0, y: -37 },
  anchors: { topL: { x: -4, y: -35 }, topR: { x: 4, y: -35 }, back: { x: -11, y: -18 }, front: { x: -1, y: -5.5 }, side: { x: 11.4, y: -18 } },
  variants: 3,
  rise: 0,
  headChance: 0.7,
  ranged: { range: 190, cooldown: 2.6, speed: 130, damageMul: 0.7, type: 'egzystencjalny' },
  draw: (v) => ({
    art: mergeArt(
      {
        paper: 'M-9-34A9 3 0 0 1 9-34L13-3Q0 4-13-3',
        hatch: 'M5.5-31.6L9-34L13-3Q10-1 7-.6',
        line: 'M-9.4-31.6L-13-3Q0 4 13-3L9-34A9 3 0 0 0-8.6-34.9' + ell(1, -18.5, 5.8, 6.6) + dot(1.8, -18.5) + dot(1, -28.2),
        thin: 'M-9-34A9 3 0 0 0 9-34' + 'M-12.5-7Q0-.6 12.5-7',
      },
      variantOf(v, [[rivetsV(-8.2, -26, -12, 7)], [{ thin: ell(0, -34, 5, 1.5) }], [{ thin: 'M-7.6-27.4h3.6M-7.9-25h3.6' }]]),
    ),
    hips: [-8, 8],
  }),
};

/** Flat, seen from above: three aerials of three lengths on the back edge, a row of lamps on the front. */
const ROUTER = crate(-19, 19, 22, 6, 8);
const router: BodyPart = {
  id: 'router',
  family: FAM,
  tier: 0,
  w: 38,
  h: 22,
  neck: { x: 0, y: -22 },
  anchors: { topL: { x: -9, y: -22 }, topR: { x: 9, y: -22 }, back: { x: -19, y: -8 }, front: { x: -9, y: -7 }, side: { x: 19, y: -15 } },
  variants: 3,
  rise: 18,
  headChance: 0.9,
  ranged: { range: 200, cooldown: 2.4, speed: 140, damageMul: 0.7, type: 'regulaminowy' },
  draw: (v) => ({
    art: mergeArt(
      {
        paper: ROUTER.paper,
        hatch: ROUTER.side,
        line: ROUTER.line + 'M-16-22L-20-40M12-22L12.5-31M17-22L20.5-37' + dot(1.5, -7.5) + dot(6, -7.5) + dot(10.5, -7.5),
        thin: ROUTER.thin + 'M-16-3.2L10-3',
      },
      variantOf(v, [
        [{ thin: dot(-12, -17.5) + dot(-6, -17.5) + dot(0, -17.5) }],
        [{ thin: 'M-12-16l2-2.7M-7.5-16l2-2.7M-3-16l2-2.7' }],
        [{ thin: ell(-8, -18, 3.6, 1.6) + 'M-8-18l2.4-1' }],
      ]),
    ),
    hips: [-12, 12],
  }),
};

/**
 * Wide, with a sheet standing in the feeder and a paper tongue coming out of a slot in the front wall, toward whoever
 * it faces. The variant sets how far the tongue hangs out; the wall is hatched above the slot only.
 */
const printer: BodyPart = {
  id: 'printer',
  family: FAM,
  tier: 0,
  w: 40,
  h: 28,
  neck: { x: -9, y: -28 },
  anchors: { topL: { x: -13, y: -28 }, topR: { x: 0, y: -28 }, back: { x: -20, y: -10 }, front: { x: 3, y: -10 }, side: { x: -10, y: -9 } },
  variants: 3,
  rise: 14,
  headChance: 0.9,
  ranged: { range: 210, cooldown: 2.2, speed: 150, damageMul: 0.8, type: 'mechaniczny' },
  draw: (v) => {
    const t = [25, 26.5, 23.5][v % 3] ?? 25;
    const tongue = `M19.5-11L${t}-10Q${t + 3.5}-5.5 ${t - 2.5} 1L15.5-5.5`;
    return {
      art: {
        paper: 'M-20 0H14L20-8V-28H15.4L18.5-39.5L6.5-42L3.4-28H-14L-20-20' + tongue,
        hatch: 'M14-6.5L20-14.5V-28L14-20',
        line: 'M-20-18.5L-20.2 1.1M-21.1 0L14 .2L17.1-4.1M20-11.2L20-29.1M21.1-28L15.4-28.1L18.5-39.5L6.5-42L3.4-28.1L-14-28.2L-19-21.4' + tongue,
        thin: 'M-20-20L14-19.8L20-28M14-20L14.2 0' + 'M15.5-5.5L19.5-11' + 'M9.4-36.6l6.8 1.4' + dot(-15, -15),
      },
      hips: [-13, 13],
    };
  },
};

/**
 * A column of six lockers under a screen. One locker on the opening side stands open: its inside is the one hatched
 * region and its door swings out past the edge. Which one, by the variant.
 */
const PACZKOMAT = crate(-14, 14, 42, 5, 4);
function paczkomatArt(v: number): Art {
  const yo = -30 + (v % 2) * 10;
  // the door stands 5.5 units past the wall: it is what tells this column from the fridge in a silhouette
  const door = `M9 ${yo}L19.5 ${r1(yo - 2.6)}L19.6 ${r1(yo + 7.4)}L9 ${yo + 10}`;
  return {
    paper: PACZKOMAT.paper,
    hatch: `M-2.5 ${yo}H9V${yo + 10}H-2.5`,
    line: `M-14-36.5L-14.2 1.1M-15.1 0L9 .2L14.1-4L14 ${r1(yo + 8.8)}M14 ${r1(yo - 1.5)}L14-43.1M15.1-42L-9-42.2L-12.7-39.1` + door + dot(16.6, yo + 4.2),
    thin: PACZKOMAT.thin + 'M-14-30L9-29.8M-14-20L9-19.8M-14-10L9-9.8' + 'M-2.5-30L-2.4 0' + 'M-10.5-30.2v-6h13v6' + dot(-7.6, -33.2),
  };
}

const paczkomat: BodyPart = {
  id: 'paczkomat',
  family: FAM,
  tier: 0,
  w: 28,
  h: 42,
  neck: { x: 0, y: -42 },
  anchors: { topL: { x: -6, y: -42 }, topR: { x: 9, y: -42 }, back: { x: -14, y: -21 }, front: { x: -6.5, y: -5 }, side: { x: -6.5, y: -5 } },
  variants: 3,
  rise: 0,
  headChance: 0.6,
  ranged: { range: 230, cooldown: 3.2, speed: 105, damageMul: 1.2, type: 'mechaniczny' },
  draw: (v) => ({ art: paczkomatArt(v), hips: [-8, 8] }),
};

export const DEVICE_BODIES: readonly BodyPart[] = [fridge, vacuum, speaker, router, printer, paczkomat];

// ---------- legs ----------
// The first leg is the far one (ART 2.5): it ends a little higher on the page and a little inward, so the pair stands
// in depth instead of side by side.

/** Long jointed stilts: hip, a knee with a pin, an ankle, a foot of toe and heel. One element per leg. */
const stilts: LegPart = {
  id: 'stilts',
  gait: 'stalk',
  lenMin: 26,
  lenMax: 44,
  draw(hips, len, phase) {
    return hips.map((hx, i) => {
      const far = i === 0 && hips.length > 1;
      const L = far ? len - 2.4 : len;
      const k = (i + phase) % 2 === 0 ? 3.6 : -3.6;
      const kx = r1(hx + k);
      const ky = r1(L * 0.46);
      const ax = r1(hx + k * 0.2 + (far ? 1.4 : 0));
      const ay = r1(L - 3.4);
      return `M${hx} 0L${kx} ${ky}L${ax} ${ay}L${r1(ax + 4.6)} ${r1(L)}M${ax} ${ay}L${r1(ax - 2)} ${r1(L)}` + circ(kx, ky, 1.6);
    });
  },
};

/** A wheel on a strut: the strut runs down to the rim, the wheel carries two spokes. The far wheel is the smaller one. */
const wheels: LegPart = {
  id: 'wheels',
  gait: 'roll',
  lenMin: 22,
  lenMax: 30,
  draw(hips, len, phase) {
    return hips.map((hx, i) => {
      const far = i === 0 && hips.length > 1;
      const rw = far ? 5.6 : 6.6;
      const cy = r1((far ? len - 2 : len) - rw);
      const d = r1(phase === 0 ? rw : rw * 0.71);
      const spokes = phase === 0 ? pl(hx - d, cy, hx + d, cy) + pl(hx, cy - d, hx, cy + d) : pl(hx - d, cy - d, hx + d, cy + d) + pl(hx - d, cy + d, hx + d, cy - d);
      return pl(hx, 0, hx, cy - rw) + circ(hx, cy, rw) + spokes;
    });
  },
};

/** A tread loop raised on struts of at least 18 units with one cross brace. Two elements: the loop, the struts. */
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
    const a = Math.min(...hips);
    const b = Math.max(...hips);
    const x0 = a - 9;
    const x1 = b + 9;
    const y0 = len - 9;
    const loop = `M${x0 + 4.5} ${y0}L${x1 - 4.5} ${y0}A4.5 4.5 0 0 1 ${x1 - 4.5} ${len}L${x0 + 4.5} ${len}A4.5 4.5 0 0 1 ${x0 + 4.5} ${y0}Z`;
    let teeth = '';
    for (let x = x0 + 8 + phase * 8; x < x1 - 8; x += 16) teeth += pl(x, y0, x, y0 - 2.2);
    const axles = dot(x0 + 5.5, len - 4.5) + dot(x1 - 5.5, len - 4.5);
    let struts = pl(a, r1(y0 * 0.3), b, r1(y0 * 0.8));
    for (const hx of hips) struts += pl(hx, 0, hx, y0);
    return [loop + teeth + axles, struts];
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

/**
 * The two segments of an arm from the shoulder at (0, 0), with a pin across the elbow and a short bracket back into the
 * trunk (so the arm is mounted on every outline, the disc and the cylinder included). Returns the wrist. One contour path.
 */
function armSegments(pose: number): { art: Art; wx: number; wy: number } {
  const ex = 9;
  const ey = [2, -3, 5][pose % 3] ?? 2;
  const wx = [15, 18, 13][pose % 3] ?? 15;
  const wy = [12, 6, 15][pose % 3] ?? 12;
  return { art: { line: `M-2.5 3L0 0L${ex} ${ey}L${wx} ${wy}` + `M${ex - 1.8} ${ey + 1.6}l3.4 -3.4` }, wx, wy };
}

const tool = (id: string, at: (x: number, y: number) => string): ArmPart => ({
  id,
  draw(pose) {
    const s = armSegments(pose);
    return { line: (s.art.line ?? '') + at(s.wx, s.wy) };
  },
});

/** Each tool is the wrist's one prop: a silhouette of the contour pen, large enough to break the figure's outline. */
export const DEVICE_ARMS: readonly ArmPart[] = [
  tool('pincer', (x, y) => `M${x} ${y}Q${x + 7} ${y + 3} ${x + 4.5} ${y + 11}M${x} ${y}Q${x - 4.5} ${y + 5} ${r1(x + 0.5)} ${y + 11.5}`),
  tool('plug', (x, y) => `M${x - 4} ${y + 1}h8v6h-8Z` + `M${x - 2} ${y + 7}v4.5M${x + 2} ${y + 7}v4.5`),
  tool('funnel', (x, y) => poly(x - 1.4, y + 0.6, x + 1.4, y + 0.6, x + 7, y + 9.5, x - 7, y + 9.5) + pl(x, y + 9.5, x, y + 13)),
  tool('crank', (x, y) => pl(x, y, x, y + 6.5, x + 7.5, y + 6.5, x + 7.5, y + 11.5) + pl(x + 5, y + 11.5, x + 10, y + 11.5)),
  tool('stamp', (x, y) => pl(x, y, x, y + 6.5) + `M${x - 6} ${y + 6.5}h12v5.5h-12Z`),
];

// ---------- heads ----------
// The face of a device is one instrument (ART 2.5): a lens, a periscope, a small screen with a bracket mouth, a dish.
// Each carries its paper so it covers the trunk behind it, and no hatch: the head stays the lightest shape of the figure.
// The neck post starts 2 units under the neck, so the head stands on the top face of the trunk, not on its back edge.

export const DEVICE_HEADS: readonly HeadPart[] = [
  {
    id: 'lens',
    h: 17,
    hw: 17,
    art: {
      paper: 'M-7-4.6V-14L15-17L17.8-9.5L15-2',
      line: 'M0 2V-4.2' + 'M-4.4-14.4L15-17M15-2L-7-4.6L-7-12' + ell(15, -9.5, 2.8, 7.5) + dot(16.2, -9.5),
      thin: 'M4-15.4L4.2-3.2',
    },
  },
  {
    id: 'periscope',
    h: 22,
    hw: 13,
    art: {
      paper: 'M-3 2V-20H11.5V-12.5H3V2',
      line: 'M-3 2V-17.6M-.8-20H11M3 2V-12.5H11M11.6-22V-10.5' + dot(8, -16.2),
      thin: 'M-3-7.5h6',
    },
  },
  {
    id: 'screen',
    h: 19,
    hw: 11,
    art: {
      paper: 'M-10-4V-16.5L10.5-18.5V-3',
      line: 'M0 2V-3.6' + 'M-7.4-16.8L10.5-18.5L10.6-3L-10-4L-10-14.2' + dot(-0.5, -12.4) + dot(6, -13),
      thin: 'M-1-8.8v2.4l7.6-.4v-2.4',
    },
  },
  {
    id: 'dish',
    h: 19,
    hw: 12,
    art: {
      paper: 'M-8-6Q-3-17 9-14Q4-4-8-6',
      line: pl(0, 2, 0, -5.4) + 'M-6.6-8.4Q-2-16.6 9-14Q4-4-8-6' + pl(1, -10, 9, -18.5) + circ(9.8, -19.8, 1.5),
    },
  },
];

// ---------- decorations ----------
// One per figure (ART 1.2). Contour pen only, no hatch; what may sit over the shaded wall carries its paper.

export const DEVICE_DECOS: readonly DecoPart[] = [
  {
    id: 'antenna',
    family: FAM,
    slot: 'top',
    anchors: ['topL', 'topR'],
    rise: 18,
    draw: () => ({ art: { line: 'M0 2L-1-9L2-15' + pl(-1, -9, -5, -13) + circ(2.6, -16.6, 1.6) } }),
  },
  {
    id: 'wifi',
    family: FAM,
    slot: 'top',
    anchors: ['topR', 'topL'],
    rise: 12,
    draw: () => ({ art: { line: 'M0 2V-2' + 'M-3-5Q0-8 3-5M-6-8Q0-14 6-8' } }),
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
      art: { paper: 'M-8-3.8H8V3.8H-8', line: 'M-6-3.8L8.4-4L8 3.8L-8.4 4L-8-2.2' },
      texts: [{ key: 'enemies.deco.smart', x: 0, y: 1.9, size: 6, font: 'mono', rot: -3 }],
    }),
  },
  {
    id: 'qr',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'side', 'back'],
    rise: 0,
    draw: () => ({ art: { line: 'M-4-6L6.4-6.2L6 6L-6.4 6.2L-6-4.4' + dot(-3, -2.8) + dot(3, -3) + dot(-3, 3) } }),
  },
  {
    id: 'fan',
    family: FAM,
    slot: 'side',
    anchors: ['side', 'front', 'back'],
    rise: 0,
    draw: () => ({ art: { paper: 'M-6.6 0a6.6 6.6 0 1 0 13.2 0a6.6 6.6 0 1 0-13.2 0', line: circ(0, 0, 6.6), thin: 'M-5.4-1Q0-4 5.4 1M1-5.4Q4 0-1 5.4' } }),
  },
  {
    id: 'tape',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'back', 'side'],
    rise: 0,
    draw: () => ({ art: { line: poly(-7, -3, 5, 3, 7, 0.4, -5, -5.6) + 'M-1.6 .6L-6.6 3.2L-4.8 5.6L.6 2.8M3.2-2L5.4-3.2' } }),
  },
];
