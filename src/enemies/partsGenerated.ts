/**
 * Wygenerowane: the probable beasts, plausible from afar and wrong up close (ART-direction 3). Four bodies with four
 * outlines: a dragon (thick neck, open jaw, one raised wing, a spade on the tail), a thing that is mostly legs (one great
 * eye carried on five to seven arched stilts), the "ewentualny" bear (a hump with the head carried low under it, one to
 * three ears) and a hand walking on its seven fingers (palm, shirt cuff, the eye in the palm, a thumb propped behind).
 * Every body is paper under a solid contour whose pen lifts once at the upper-left; only the legs take the family's dashes
 * (render/enemyFigures.ts reads `dotted`). The eye is the lashed almond, one per body; the `eye` decoration adds two, so
 * a figure has one or three and never two. One hatched region each, on the under or right side.
 */
import { circ, dot, ell, pl, poly, type Art, type BodyPart, type DecoPart } from './partsBase';

const FAM = 'wygenerowane' as const;
const r1 = (n: number): number => Math.round(n * 10) / 10;

// ---------- the eye ----------

/** The family's eye: an almond around (x, y), half-width `hw`; `hh` is the lids' control height (they peak at hh / 2). */
const almond = (x: number, y: number, hw: number, hh: number): string =>
  `M${r1(x - hw)} ${y}Q${x} ${r1(y - hh)} ${r1(x + hw)} ${y}Q${x} ${r1(y + hh)} ${r1(x - hw)} ${y}Z`;

/** Three lashes standing on the upper lid of that almond, fanned (thin pen). */
function lashes(x: number, y: number, hw: number, hh: number, len: number): string {
  const side = r1(y - hh * 0.375 - 0.3);
  return (
    `M${r1(x - hw * 0.5)} ${side}l${r1(-len * 0.5)} ${r1(-len * 0.85)}` +
    `M${x} ${r1(y - hh * 0.5 - 0.3)}l0 ${r1(-len)}` +
    `M${r1(x + hw * 0.5)} ${side}l${r1(len * 0.5)} ${r1(-len * 0.85)}`
  );
}

// ---------- dragon ----------

const DRAGON_HIPS = [-17, -9, 9, 17];

/**
 * A loose wing in the bear's frame, for the Hipoteza (partsBosses.ts): it stands on the top of the hump, where the
 * contour passes, swept back clear of the bubble's tail, and its trailing edge comes back down onto the back. Paper under it, two ribs in the thin pen.
 */
export function dragonWings(_v: number): Art {
  const edge = 'M-.6-39.2L-13-56Q-15.6-49.6-24-50Q-23.6-43.6-30-40Q-20-38-12.4-33.7';
  return { paper: edge + 'Z', line: edge, thin: 'M-.6-39.2L-24-50M-.6-39.2L-30-40' };
}

/** A loose tail in the bear's frame, for the Hipoteza: it leaves the rump on the contour and ends in the dragon's spade. */
export function dragonTail(): Art {
  return { line: 'M-23.7-8C-32-5-37-16-45-12' + poly(-46, -11.5, -53, -8, -48, -4.5) };
}

/**
 * The one wing, raised behind the neck: leading bone from the shoulder, three scallops of membrane back down to the
 * spine, two ribs in the thin pen. Even variants hold it high, odd ones half folded.
 */
function wing(v: number): Art {
  const up = v % 2 === 0;
  const ax = up ? -9 : -14;
  const ay = up ? -52 : -50;
  const bx = up ? -23 : -26;
  const by = up ? -44 : -40;
  const cx = up ? -28 : -29.5;
  const cy = up ? -31 : -28;
  const pull = (p: number, q: number, root: number): number => r1(((p + q) / 2) * 0.82 + root * 0.18);
  const edge =
    `M-3-24.6L${ax} ${ay}Q${pull(ax, bx, -3)} ${pull(ay, by, -24.6)} ${bx} ${by}` +
    `Q${pull(bx, cx, -3)} ${pull(by, cy, -24.6)} ${cx} ${cy}Q${r1((cx - 11.6) / 2 + 1.5)} ${r1((cy - 22.6) / 2 - 3)}-11.6-22.6`;
  return { paper: edge + 'Z', line: edge, thin: `M${bx} ${by}L-3-24.6L${cx} ${cy}` };
}

/**
 * The dragon, one silhouette from the tail's tip round the belly, the throat, the open jaws and the skull back to the
 * shoulder. The pen lifts on the spine behind the wing. Solid ink only where it bites and where it stings: the mouth and
 * the spade of the tail.
 */
function dragonArt(v: number): Art {
  const w = wing(v);
  return {
    paper:
      'M-46-12.4C-40-3-30-3.4-18.4-3.4Q-16 0-10 0Q12 2 16-6C22-16 5-29 22-33.4L36.6-35.4L40.6-42L40-45.4L26-50.4L14-51L9-44' +
      'Q7-32-3-24.6Q-15-23.6-21-15.4C-28-15-36-6-44.6-15.4Z' +
      (w.paper ?? ''),
    hatch: 'M-15-2.6Q3-3 16.6-9.4L16-6Q12 2-10 0Z',
    line:
      // under the tail, the belly, the throat, lower jaw, mouth corner, upper jaw, brow, skull, the back of the neck
      'M-46-12.4C-40-3-30-3.4-18.4-3.4Q-16 0-10 0Q12 2 16-6C22-16 5-29 22-33.4L36.6-35.4L26-39.6L40.6-42L40-45.4L26-50.4L14-51L9-44Q7-32-3-24.6' +
      // the spine from behind the wing, on into the top of the tail
      'M-14.4-21.3Q-18.3-19.1-21-15.4C-28-15-36-6-44.6-15.4' +
      // one horn swept back, two spikes down the neck
      'M10.4-46L4.6-53L14-51' +
      'M7.1-37.2L1.4-37.4L5-33.2M3-30.3L-1.8-30.6L-.2-26.9' +
      (w.line ?? '') +
      almond(19.6, -43.6, 4.2, 4.4) +
      dot(21, -43.6),
    thin: (w.thin ?? '') + lashes(19.6, -43.6, 4.2, 4.4, 2.4),
    ink: poly(27.6, -39.6, 38.8, -41.4, 35.4, -36) + poly(-41.6, -17.3, -50.7, -19.8, -49, -10.5),
  };
}

/** Haunch, shin, a foot pointing where it walks. The two inner legs are the far pair and stand a little behind. */
function dragonLegs(_v: number, phase: 0 | 1): string[] {
  return DRAGON_HIPS.map((hx, i) => {
    const far = i === 1 || i === 2;
    const bend = (hx < 0 ? 3.4 : -2.4) * (phase === 1 ? 1.4 : 1);
    const top = hx > 12 ? -6 : hx < -12 ? -2 : -1;
    const len = far ? 17.6 : 20;
    return `M${hx} ${top}L${r1(hx + bend)} ${r1(len * 0.5)}L${r1(hx - bend * 0.3)} ${len}l3.6 0`;
  });
}

const dragon: BodyPart = {
  id: 'dragon',
  family: FAM,
  tier: 0,
  w: 60,
  h: 53,
  neck: null,
  anchors: { topL: { x: -15, y: -20 }, topR: { x: 6, y: -27 }, back: { x: -20, y: -9 }, front: { x: -9, y: -13 }, side: { x: 7, y: -13 } },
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

/**
 * Harvestman legs: out of the lower lid, up to a knee beside the eye, down a long shin to a foot far outside the body.
 * Every other leg is a far one: a lower knee, a shorter reach.
 */
function nogaczLegs(v: number, phase: 0 | 1): string[] {
  return nogaczHips(v).map((hx, i) => {
    const far = i % 2 === 1;
    const k = (i + phase) % 2 === 0 ? 1.6 : -1.6;
    const t = (hx + 15) / 30;
    const y0 = -13 + 52 * t * (1 - t) - 0.4;
    const kneeY = 5 - Math.abs(hx) * (far ? 1.3 : 1.7);
    const len = far ? 33.4 : 36;
    return `M${hx} ${r1(y0)}L${r1(hx * 2.2 + k)} ${r1(kneeY)}L${r1(hx * 2.8 + k * 0.4)} 19L${r1(hx * 2.7)} ${len}l2.6 .3`;
  });
}

const nogacz: BodyPart = {
  id: 'nogacz',
  family: FAM,
  tier: 0,
  w: 40,
  h: 31,
  neck: null,
  anchors: { topL: { x: -7, y: -23 }, topR: { x: 7, y: -23 }, back: { x: -15, y: -13 }, front: { x: -12, y: -23.6 }, side: { x: 19, y: -26 } },
  variants: 5,
  rise: 0,
  headChance: 0,
  dotted: 0.5,
  ownLegLen: 36,
  ownLegs: nogaczLegs,
  // the body is the eye: two lids (the pen lifts at the back corner), an iris and a pupil pushed toward where it walks,
  // five lashes that break the outline, the shade under the lower lid; everything else is legs
  draw: (v) => ({
    art: {
      paper: 'M-15-13Q0-39 15-13Q0 13-15-13Z',
      hatch: 'M-9-7.4Q2 6.6 15-13Q4-3.4-9-7.4Z',
      line:
        'M-13.5-15.5Q.8-37.7 15-13Q0 13-15-13' +
        circ(4, -13, 6) +
        'M-9-21.6l-3-4M-4.5-25.1l-1.5-4.8M0-26.3l0-5M4.5-25.1l1.5-4.8M9-21.6l3-4',
      thin: 'M-11-15.6Q1.2-33 13.4-14.2M-12.4-13q3.6-1.6 6.4.6',
      ink: circ(5.6, -13, 2.8),
    },
    hips: nogaczHips(v),
  }),
};

// ---------- ewentualny bear ----------

const BEAR_HIPS = [-15, -8, 10, 17];
// two on the skull, apart enough to stay two (side by side they read as a sheep's wool); the third sits wrong, on the hump
const EAR_AT: readonly (readonly [number, number])[] = [
  [20, -34],
  [29.8, -31.8],
  [9.6, -40],
];

/**
 * The "ewentualny" bear: a boulder of a back with the hump over the shoulders, the head carried low and forward under
 * it, a muzzle with an inked nose, one lashed eye, and one to three ears by the variant.
 */
export function bearArt(v: number): Art {
  const ears = [1, 2, 3][v % 3] ?? 2;
  let ear = '';
  for (let i = 0; i < ears; i++) {
    const c = EAR_AT[i];
    if (c) ear += `M${r1(c[0] - 3)} ${r1(c[1] + 2)}a3.5 3.5 0 1 1 6-1.2`;
  }
  return {
    paper:
      'M-24-11C-25-24-16-33-6-36C0-42 12-42 16-31L21-10C21-4 17-2 12-2L-16-2C-21-2-24-6-24-11Z' +
      'M16-31C19-33.6 29-33 33-27L39-24C41-20 41-16 39-13C34-9 24-9 19-11Z',
    hatch: 'M-18-7C-6-3.4 8-4.4 19.6-8.6C19-4 16-2 12-2L-16-2Z',
    line:
      // chest, belly, rump, up the back to where the pen lifts
      'M21-10C21-4 17-2 12-2L-16-2C-21-2-24-6-24-11C-24.5-16.9-22.9-21.9-20.1-25.9' +
      // the back, the hump, the skull, the bridge of the muzzle, the jaw
      'M-18.1-28.5C-14.8-32.1-10.5-34.7-6-36C0-42 12-42 16-31C19-33.6 29-33 33-27L39-24C41-20 41-16 39-13C34-9 24-9 19.6-10.6' +
      // a stub of a tail
      'M-24-19.6q-5.4 1.4-.6 6' +
      ear +
      almond(24.4, -23.6, 3.8, 4.2),
    thin:
      // fur standing on the back, the fold of the neck, the mouth
      'M-10.4-34.6l-2.2-2.6M-.6-39.3l-1.6-3M7-39.6l-.2-3.4' +
      'M17.4-28Q14.6-20 19-11.6' +
      'M31-15.4Q35-13 40-16' +
      lashes(24.4, -23.6, 3.8, 4.2, 2.4),
    ink: ell(39.4, -21.4, 2.2, 1.7) + circ(25.6, -23.6, 1.5),
  };
}

/** Columns for legs, each ending in a wedge of a paw. The two inner ones are the far pair. */
export function bearLegs(_v: number, phase: 0 | 1): string[] {
  return BEAR_HIPS.map((hx, i) => {
    const far = i === 1 || i === 2;
    const k = (i + phase) % 2 === 0 ? 1.6 : -1.6;
    const len = far ? 14.6 : 17;
    const mid = r1(len * 0.5);
    return `M${r1(hx - 2.8)} -4L${r1(hx - 2.8 + k)} ${mid}L${hx - 3} ${len}l7.8 0L${r1(hx + 2.8 + k)} ${mid}L${r1(hx + 2.8)} -4`;
  });
}

const bear: BodyPart = {
  id: 'bear',
  family: FAM,
  tier: 0,
  w: 56,
  h: 50,
  neck: null,
  anchors: { topL: { x: -10, y: -34.5 }, topR: { x: 6, y: -40 }, back: { x: -24, y: -16 }, front: { x: -8, y: -19 }, side: { x: 7, y: -13 } },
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
const FINGER_LEN = [24, 27, 29, 30, 29, 27, 24];

/**
 * Seven fingers to walk on, as a hand crawls: each goes out to a knuckle and then down to a round tip, so the row
 * spreads wider than the palm. Every other finger is a far one and comes down short.
 */
function handLegs(_v: number, phase: 0 | 1): string[] {
  return HAND_HIPS.map((hx, i) => {
    const k = (i + phase) % 2 === 0 ? 1.5 : -1.5;
    const len = (FINGER_LEN[i] ?? 26) - (i % 2 === 1 ? 2 : 0);
    const a = hx * 0.4 + k;
    const b = hx * 0.5 + k * 0.3;
    const y1 = r1(len * 0.42);
    // the second joint is one curve round the tip (its control point hangs as far under the tip as the knuckle is over it)
    return (
      `M${r1(hx - 2.5)} 0L${r1(hx - 2.4 + a)} ${y1}` +
      `Q${r1(hx + b * 2 - a)} ${r1(len * 2 - y1)} ${r1(hx + 2.4 + a)} ${y1}L${r1(hx + 2.5)} 0`
    );
  });
}

/** The open end of the sleeve: an ellipse across the forearm, which leans back. */
const SLEEVE_MOUTH = 'a8.5 2.8-21 1 0 15.8-6.2a8.5 2.8-21 1 0-15.8 6.2';

const hand: BodyPart = {
  id: 'hand',
  family: FAM,
  tier: 0,
  w: 44,
  h: 38,
  neck: null,
  anchors: { topL: { x: -12, y: -35 }, topR: { x: 14, y: -16 }, back: { x: -19, y: -12 }, front: { x: -11.5, y: -6.5 }, side: { x: 12, y: -5 } },
  variants: 1,
  rise: 0,
  headChance: 0,
  dotted: 0.4,
  ownLegLen: 30,
  ownLegs: handLegs,
  // a hand crawling on its seven fingers: a low slab of a palm, the thumb propped down behind it, the wrist rising
  // backward into a shirt cuff with its button and a stub of sleeve that ends in its own open mouth; one lashed eye
  draw: () => ({
    art: {
      paper:
        'M-21 0L-21-2.6Q-24-2-24.6 2.4Q-27.4 10-30 3Q-30-8-20.6-10C-20.4-13-19-16-15.5-17.5' +
        'L-18-24L-20-31.7L-4.2-37.9L2.1-24.3L6-21.5C15-19 21-12 21 0Z',
      hatch: 'M15.4 0Q17-12 6-21.5C15-19 21-12 21 0Z',
      line:
        // the back of the hand, round the thumb, down to the first knuckle
        'M-15.5-17.5C-19-16-20.4-13-20.6-10Q-30-8-30 3Q-27.4 10-24.6 2.4Q-24-2-21-2.6L-21 .5' +
        'M6-21.5C15-19 21-12 21 .5' +
        'M-21 0q3-3.6 6 0q3-3.6 6 0q3-3.6 6 0q3-3.6 6 0q3-3.6 6 0q3-3.6 6 0q3-3.6 6 0' +
        // the cuff, the two sides of the sleeve, its open end
        'M-15.5-17.5L2.1-24.3L-.4-30.8L-18-24Z' +
        'M-1.3-30.4L-4.2-37.9M-17.1-24.3L-20-31.7' +
        SLEEVE_MOUTH +
        almond(4, -10.4, 6.6, 7) +
        dot(-4.3, -25.5),
      thin: 'M-20.6-10Q-14-9.4-12.4-2.6' + lashes(4, -10.4, 6.6, 7, 2.8),
      ink: circ(5.8, -10.4, 2.1),
    },
    hips: HAND_HIPS,
  }),
};

export const GENERATED_BODIES: readonly BodyPart[] = [dragon, nogacz, bear, hand];

// ---------- decorations ----------

export const GENERATED_DECOS: readonly DecoPart[] = [
  {
    // two more eyes on one patch of paper: with the body's own one that makes three (ART 2.5: one or three, never two)
    id: 'eye',
    family: FAM,
    slot: 'side',
    anchors: ['front', 'side'],
    rise: 0,
    draw: () => ({
      art: {
        paper: 'M-6.8-2.2Q4.8-8.6 9.4 4.2Q-2.2 10.6-6.8-2.2Z',
        line: almond(-1.4, -2, 4.6, 4.4) + dot(-0.2, -2) + almond(4, 4, 4.6, 4.4) + dot(5.2, 4) + 'M-1.6-4.5l-.6-2.6',
      },
    }),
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
    draw: () => ({ art: { line: 'M0 0C-3-4-1-8-4-12l-2.4-1.6M-4-12l1.6-2.2M0 0C3-5 6-7 8-11l2.8-.4M8-11l1.6-2.8' } }),
  },
];
