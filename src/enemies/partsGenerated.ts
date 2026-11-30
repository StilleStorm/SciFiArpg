/**
 * Wygenerowane: the probable beasts. A dragon, a thing that is mostly legs, an "ewentualny" bear and a hand
 * with seven fingers. The family is drawn with a dotted pen (the dash pattern comes from the existence
 * coefficient, see render/enemyFigures.ts); the strokes here are plain.
 */
import { circ, dot, ell, pl, poly, type Art, type BodyPart, type DecoPart } from './partsBase';

const FAM = 'wygenerowane' as const;
const r1 = (n: number): number => Math.round(n * 10) / 10;

// ---------- dragon ----------

const DRAGON_HIPS = [-17, -9, 9, 17];

export function dragonWings(_v: number): Art {
  const line = 'M3-24L-6-47M3-24L10-49M3-24L22-36' + 'M-6-47Q-1-38 10-49Q13-40 22-36' + 'M22-36Q14-32 8-26';
  return { line };
}

export function dragonTail(): Art {
  return { line: 'M-19-8C-30-6-36-16-44-12' + poly(-45, -11.5, -52, -8, -47, -4.5) };
}

/**
 * The dragon: a paper belly, a long neck to a small horned head, one wing raised behind, a tail with an arrow tip, two
 * puffs before the snout. One eye (the family's eyes come in a wrong number: one or three, never two).
 */
function dragonArt(v: number): Art {
  const spikes = 3 + (v % 2);
  const topY = (x: number): number => -(26 - (((x + 2) / 14) ** 2) * 7);
  let line = '';
  for (let i = 0; i < spikes; i++) {
    const x = -15 + (i * 15) / (spikes - 1);
    const y = topY(x);
    line += pl(x - 2, r1(y), x, r1(y - 5.5), x + 2, r1(y + 0.4));
  }
  return {
    paper: 'M-20-8C-21-22-2-27 10-22C18-19 19-8 14-3C10 0-12 0-16-1Z' + poly(8, -23, 19, -41, 22, -46, 32, -45, 39, -41, 37, -38, 25, -35, 15, -9),
    hatch: 'M-12-3.6C-2-2.4 8-3 14-5C17-8 18-12 17-15C13-7 0-5-12-3.6Z',
    line:
      'M-19.4-11C-19-22-2-27 10-22M15-9C19-8 18-5 14-3C10 0-12 0-16-1C-19-2-20-5-20-8' +
      'M8-23C14-27 17-33 19-41' +
      'M15-9C22-14 24-28 25-35' +
      'M19-41L22-46L32-45L39-41L37-38L29-37.5L25-35' +
      'M22-46L19-53L26-47' +
      line +
      'M4-24L-5-47Q0-39 9-49Q12-41 21-37Q14-32 9-25M4-24L9-49' +
      (dragonTail().line ?? '') +
      dot(43, -39.4) +
      dot(47, -36.6),
    thin: pl(27, -38.8, 36.4, -39.4) + 'M-8-13q2-2 4 0q2-2 4 0',
    ink: circ(27.6, -42, 1.5),
  };
}

function dragonLegs(_v: number, phase: 0 | 1): string[] {
  return DRAGON_HIPS.map((hx, i) => {
    const k = (i + phase) % 2 === 0 ? 3.2 : -3.2;
    return `M${hx} 0L${r1(hx + k)} 10L${r1(hx + k * 0.3)} 20l2.8 0`;
  });
}

const dragon: BodyPart = {
  id: 'dragon',
  family: FAM,
  tier: 0,
  w: 60,
  h: 53,
  neck: null,
  anchors: { topL: { x: -14, y: -21 }, topR: { x: 6, y: -26 }, back: { x: -20, y: -8 }, front: { x: -2, y: -12 }, side: { x: 14, y: -12 } },
  variants: 6,
  rise: 0,
  headChance: 0,
  dotted: 0.7,
  ownLegLen: 20,
  ownLegs: dragonLegs,
  ranged: { range: 190, cooldown: 2.8, speed: 120, damageMul: 0.8, type: 'egzystencjalny' },
  draw: (v) => ({ art: dragonArt(v), hips: DRAGON_HIPS }),
};

// ---------- the thing that is mostly legs ----------

const legCount = (v: number): number => 5 + (v % 3); // S28c: fewer legs, a simpler drawing
const nogaczHips = (v: number): number[] => {
  const n = legCount(v);
  return Array.from({ length: n }, (_, i) => r1(-8 + (16 * i) / (n - 1)));
};

function nogaczLegs(v: number, phase: 0 | 1): string[] {
  return nogaczHips(v).map((hx, i) => {
    const k = (i + phase) % 2 === 0 ? 2.4 : -2.4;
    const kx = hx * 1.9 + k;
    return `M${hx} 0L${r1(kx)} 14L${r1(hx * 2.4 + k * 0.4)} 27L${r1(hx * 2.5 + k * 0.4 + (hx < 0 ? -2.4 : 2.4))} 36`;
  });
}

const nogacz: BodyPart = {
  id: 'nogacz',
  family: FAM,
  tier: 0,
  w: 40,
  h: 31,
  neck: null,
  anchors: { topL: { x: -6, y: -25 }, topR: { x: 6, y: -25 }, back: { x: -11, y: -14 }, front: { x: -3, y: -8 }, side: { x: 11, y: -14 } },
  variants: 5,
  rise: 0,
  headChance: 0,
  dotted: 0.5,
  ownLegLen: 36,
  ownLegs: nogaczLegs,
  // a sac that is one lashed eye, looking where it walks; everything else is legs
  draw: (v) => ({
    art: {
      paper: 'M0-27C-10-27-12-10-9-3C-7 0 7 0 9-3C12-10 10-27 0-27Z',
      hatch: 'M5-24C9-18 9-8 6-3L2.4-1.4C5.4-8 5.4-18 3-24Z',
      line:
        'M-2.6-26.6C-10-25-12-10-9-3C-7 0 7 0 9-3C12-10 10-27 0-27' +
        'M-4.6-16.6Q2-24.6 8.4-16.6Q2-9.6-4.6-16.6Z' +
        pl(-2, -20.4, -4.6, -24) +
        pl(2, -21.6, 2, -26) +
        pl(6, -20.4, 8.6, -24),
      thin: 'M-4-6.4Q1-4 6-6.4',
      ink: circ(3.8, -16.8, 2.3),
    },
    hips: nogaczHips(v),
  }),
};

// ---------- ewentualny bear ----------

const BEAR_HIPS = [-15, -8, 10, 17];

/** The "ewentualny" bear: a heavy back, a head carried low and forward, a muzzle, one eye, and one to three ears. */
export function bearArt(v: number): Art {
  const ears = [1, 2, 3][v % 3] ?? 2;
  const earAt: [number, number][] = [
    [18.6, -43.6],
    [27.4, -45.6],
    [23, -47.4],
  ];
  let line =
    'M-22-17C-23-27-14-33-2-33C8-33 14-30 17-26' +
    'M20-20C21-17 19-12 17-8C13-2-4-2-14-3C-20-4-22-9-22-13.6' +
    'M17-26C14-33 18-42 26-43C33-43 36-38 35-33C35-29 32-26 28-25' +
    ell(33, -32, 5, 3.6);
  for (let i = 0; i < ears; i++) {
    const c = earAt[i];
    if (c) line += `M${c[0] - 2.8} ${c[1] + 1.6}a3.2 3.2 0 1 1 5.6 -1.2`;
  }
  return {
    paper: 'M-22-14C-24-26-14-33-2-33C8-33 16-30 20-20C21-12 14-2-4-2C-16-2-22-6-22-14Z' + ell(26.5, -34, 9.4, 9.6),
    hatch: 'M-15-7C-5-3.6 7-4 16-8.6C13-2-4-2-14-3Z',
    line,
    thin: pl(-12, -31, -13.6, -34) + pl(-3, -33, -4.6, -36) + pl(6, -32.4, 4.4, -35.4) + 'M30-29Q33-27.5 37-30',
    ink: circ(26.6, -37.4, 1.7) + circ(37.2, -33.2, 1.5),
  };
}

export function bearLegs(_v: number, phase: 0 | 1): string[] {
  return BEAR_HIPS.map((hx, i) => {
    const k = (i + phase) % 2 === 0 ? 2.4 : -2.4;
    return (
      `M${hx - 2.4} 0L${r1(hx - 2.4 + k)} 9L${r1(hx - 2.6)} 16.5l6.4 0.5` +
      `M${hx + 2.4} -1L${r1(hx + 2.4 + k)} 9L${r1(hx + 3.8)} 17`
    );
  });
}

const bear: BodyPart = {
  id: 'bear',
  family: FAM,
  tier: 0,
  w: 56,
  h: 50,
  neck: null,
  anchors: { topL: { x: -12, y: -32 }, topR: { x: 6, y: -33 }, back: { x: -22, y: -16 }, front: { x: -4, y: -17 }, side: { x: 14, y: -16 } },
  variants: 3,
  rise: 0,
  headChance: 0,
  dotted: 0.6,
  ownLegLen: 17,
  ownLegs: bearLegs,
  draw: (v) => ({ art: bearArt(v), hips: BEAR_HIPS }),
};

// ---------- hand with seven fingers ----------

const HAND_HIPS = [-18, -12, -6, 0, 6, 12, 18];
const FINGER_LEN = [30, 33, 35, 36, 35, 33, 30];

function handLegs(_v: number, phase: 0 | 1): string[] {
  return HAND_HIPS.map((hx, i) => {
    const k = (i + phase) % 2 === 0 ? 3.4 : -3.4;
    const len = FINGER_LEN[i] ?? 32;
    const s1 = k * 0.35;
    const s2 = k * 0.8;
    const s3 = k * 1.2;
    const y1 = len * 0.33;
    const y2 = len * 0.66;
    const l = hx - 1.8;
    const r = hx + 1.8;
    return (
      `M${l} 0L${r1(l + s1)} ${r1(y1)}L${r1(l + s2)} ${r1(y2)}L${r1(l + 0.2 + s3)} ${len}` +
      `Q${r1(hx + s3)} ${r1(len + 2.8)} ${r1(r + s3)} ${len}` +
      `L${r1(r + s2)} ${r1(y2)}L${r1(r + s1)} ${r1(y1)}L${r} 0`
    );
  });
}

const hand: BodyPart = {
  id: 'hand',
  family: FAM,
  tier: 0,
  w: 44,
  h: 38,
  neck: null,
  anchors: { topL: { x: -8, y: -30 }, topR: { x: 8, y: -30 }, back: { x: -21, y: -14 }, front: { x: 0, y: -14 }, side: { x: 21, y: -14 } },
  variants: 1,
  rise: 0,
  headChance: 0,
  dotted: 0.4,
  ownLegLen: 36,
  ownLegs: handLegs,
  // a palm walking on its seven fingers: a cuff where the wrist ends, one lashed eye in the palm, a crease under it
  draw: () => ({
    art: {
      paper: 'M-21 0C-23-12-21-24-12-28L-10-39L10-39L14-28C22-24 23-12 21 0Z',
      hatch: 'M14-28C22-24 23-12 21 0L16 0C18-12 17-21 10-27Z',
      line:
        'M-21 0C-23-12-21-24-14-27.2M-9.6-29C-5-31 7-31 14-28C22-24 23-12 21 0' +
        'M-8-29.6L-10-39L10-39.4L8-29.6' +
        'M-6-17Q1-24 8-17Q1-10.6-6-17Z' +
        pl(-3, -20.6, -5.4, -24) +
        pl(1, -21.8, 1, -25.6) +
        pl(5, -20.6, 7.4, -24),
      thin: 'M-10-7Q0-3.6 10-7' + pl(-9.6, -35.6, 9.6, -36),
      ink: circ(2.6, -17, 2.2),
    },
    hips: HAND_HIPS,
  }),
};

export const GENERATED_BODIES: readonly BodyPart[] = [dragon, nogacz, bear, hand];

// ---------- decorations ----------

/** One almond eye at (x, y) with its pupil toward +x. */
const almond = (x: number, y: number): string => `M${x - 4.6} ${y}Q${x} ${y - 4.4} ${x + 4.6} ${y}Q${x} ${y + 4.4} ${x - 4.6} ${y}Z` + dot(x + 1.2, y);

export const GENERATED_DECOS: readonly DecoPart[] = [
  {
    // two more eyes: with the body's own one that makes three (ART 2.5: one or three, never two)
    id: 'eye',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'side'],
    rise: 0,
    draw: () => ({ art: { paper: 'M-6-2Q-1-7 3-2Q6-1 9 4Q4 9-1 4Q-5 3-6-2Z', line: almond(-1.4, -2) + almond(4, 4) } }),
  },
  {
    id: 'signature',
    family: FAM,
    slot: 'side',
    anchors: ['side', 'back'],
    rise: 0,
    draw: () => ({ art: { thin: 'M-7 2q2-6 4 0t4 0t4 0t3-3' + pl(-8, 4.5, 8, 4) } }),
  },
  {
    id: 'limb',
    family: FAM,
    slot: 'top',
    anchors: ['topL', 'back'],
    rise: 12,
    draw: () => ({ art: { line: 'M0 0C-3-4-1-8-4-12l-2.4-1.6M-4-12l1.6-2.2M0 0C3-5 6-7 8-11l2.8-0.4M8-11l1.6-2.8' } }),
  },
];
