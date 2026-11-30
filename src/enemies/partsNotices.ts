/** Powiadomienia: push notifications with legs. One body per escalation tier, each bigger than the last. */
import { circ, dot, ell, pl, poly, rectPath, type Art, type BodyPart, type DecoPart } from './partsBase';

const FAM = 'powiadomienia' as const;

/**
 * Thin running legs. style 0 strides, style 1 hops (both legs bend outward and straighten together).
 * One path per leg; the count never depends on the phase.
 */
export function runnerLegs(hips: readonly number[], len: number, phase: 0 | 1, style: number): string[] {
  return hips.map((hx, i) => {
    const out = hx < 0 ? -1 : 1;
    if (style === 1) {
      const bend = phase === 0 ? 5 : 1.5;
      return `M${hx} 0L${hx + out * bend} ${len * 0.5}L${hx + out * 1} ${len}l${out * 3.5} 0`;
    }
    const sg = (i + phase) % 2 === 0 ? 1 : -1;
    return `M${hx} 0L${hx + sg * 3.2} ${len * 0.45}L${hx + sg * 7.5} ${len}l${sg * 3.2} 0`;
  });
}

const legsFor =
  (hips: readonly number[], len: number) =>
  (v: number, phase: 0 | 1): string[] =>
    runnerLegs(hips, len, phase, v % 2);

/** A row of teeth: a zigzag from x0 to x1 between the gum line y0 and the tips y1. */
function teeth(x0: number, x1: number, y0: number, y1: number, n: number): string {
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) pts.push(x0 + ((x1 - x0) * i) / n, i % 2 === 0 ? y0 : y1);
  return pl(...pts);
}

/**
 * Tier 1: a slip of paper, not a screen toast. A sheet with a dog-eared corner (and a torn foot on some), all mouth, two dot
 * eyes under one typed brow, a hand bell or a megaphone held out on a jointed arm. Mouth and brow by the seeded variant `v`
 * (no extra roll): gaping, shouting, grinning; brow level, angry, raised.
 */
function cardArt(v: number): Art {
  const torn = v % 2 === 1;
  const held = Math.floor(v / 2) % 2; // 0: hand bell, 1: megaphone
  const face = v % 3;
  // the sheet, the pen lifted at the upper-left corner; the top right corner folded down
  let line = 'M-17.6-26L13.4-26.3L20-19.2L20.3 0.4' + 'M-20-23.6L-20.3 0.4' + 'M13-26L13.4-19.4L20-19.2';
  // the foot: straight, or torn off the pad
  line += torn ? 'M-21 0L-15-1.8L-9 0.8L-3-1.4L3 0.8L9-1.6L15 0.6L21 0' : 'M21.1 0L-20.9 0.3';
  let thin = '';
  if (face === 0) {
    line += ell(-1, -8.4, 11.5, 4.8);
    thin += teeth(-10, 8, -6.4, -11, 8);
  } else if (face === 1) {
    line += 'M-10-12.6Q-1-17.4 8-12.6Q10-3-1-2.4Q-12-3-10-12.6Z';
    thin += teeth(-8.6, 6.6, -13.4, -9.2, 6);
  } else {
    line += 'M-13-12.6L11-13Q8-1.6-1-1.8Q-10-2-13-12.6Z';
    thin += teeth(-11.4, 9.4, -12.6, -8.4, 8);
  }
  // one typed brow over two dot eyes
  const tilt = [0, 2.2, -1.8][face] ?? 0;
  thin += pl(-15, -21.6 - tilt, 9, -21.6 + tilt);
  const ink = circ(-7, -17.2, 1.4) + circ(4.4, -17.2, 1.4);
  // the arm out of the right edge: an elbow, a hand
  line += 'M20-12L27-15L32-10';
  if (held === 0) {
    // a hand bell: handle, dome, clapper
    line += pl(32, -10, 32, -6.5) + 'M27.4 3Q27.8-6.5 32-6.5Q36.2-6.5 36.6 3Z' + dot(32, 5);
  } else {
    // a megaphone: the cone opening forward, two strokes of noise
    line += poly(31, -10.8, 42, -17.6, 42, -2.4, 31, -8.4) + pl(45, -13, 47.6, -14.6) + pl(45, -7, 47.6, -5.4);
  }
  return { paper: poly(-20, -26, 13, -26, 20, -19, 20, 0, -20, 0), hatch: rectPath(15.4, -18, 19.8, torn ? -2 : -0.8), line, thin, ink };
}

const CARD_HIPS = [-7, 7];
const CARD_HIPS3 = [-10, 0, 10];

const card: BodyPart = {
  id: 'card',
  family: FAM,
  tier: 1,
  w: 40,
  h: 26,
  neck: null,
  anchors: { topL: { x: -16, y: -26 }, topR: { x: 18, y: -25 }, back: { x: -20, y: -13 }, front: { x: 0, y: -13 }, side: { x: 20, y: -13 } },
  variants: 12,
  rise: 6,
  headChance: 0,
  ownLegLen: 30,
  // a third leg on every fourth variant
  ownLegs: (v, phase) => runnerLegs(v % 4 === 3 ? CARD_HIPS3 : CARD_HIPS, 30, phase, v % 2),
  draw: (v) => ({ art: cardArt(v), hips: v % 4 === 3 ? CARD_HIPS3 : CARD_HIPS }),
};

/**
 * Tier 2: an envelope whose flap is its upper jaw. The flap is hinged at the back and stands open toward the reader's right;
 * the dark of the mouth between flap and pocket is the one hatched region; eyes and brow sit on the flap.
 */
const envelope: BodyPart = {
  id: 'envelope',
  family: FAM,
  tier: 2,
  w: 44,
  h: 28,
  neck: null,
  anchors: { topL: { x: -18, y: -28 }, topR: { x: 21, y: -33 }, back: { x: -22, y: -10 }, front: { x: 0, y: -8 }, side: { x: 22, y: -8 } },
  variants: 2,
  rise: 5,
  headChance: 0,
  ownLegLen: 32,
  ownLegs: legsFor([-8, 8], 32),
  draw: (v) => ({
    art: {
      paper: poly(-22, -17, 12, -33, 24, -26, 22, -15, 22, 0, -22, 0),
      hatch: poly(-22, -17, 24, -26, 22, -15),
      line: 'M-19.4-18.3L12-33L24-26L-22-17L-22.3 0.4M-23 0L22.4 0.3M22 1L22-15' + 'M22-15L18-18.6L14-15.4L10-18.6L6-15.8L2-18.4L-2-16.2L-22-17',
      thin:
        'M23-25.6L20-21.4L17-24.4L14-20.4L11-23.2L8-19.6L5-22' +
        (v % 2 === 0 ? pl(6, -29.4, 16, -30.4) : pl(5, -28.2, 16, -30.8)) +
        pl(-16, -9, -1, -9.2) +
        pl(-16, -5, -7, -5.2) +
        'M11-10h7v6.4h-7Z',
      ink: circ(9.6, -26.6, 1.4) + circ(16, -27, 1.4),
    },
    hips: [-8, 8],
  }),
};

/**
 * Tier 3: a shopping basket that reaches. Trapezoid under a rim that is its brow, a grin of teeth across the weave, one handle,
 * one box of goods, and two arms with open hands: the near one forward and up, the far one shorter behind.
 */
const basket: BodyPart = {
  id: 'basket',
  family: FAM,
  tier: 3,
  w: 50,
  h: 40,
  neck: null,
  anchors: { topL: { x: -20, y: -24 }, topR: { x: 22, y: -30 }, back: { x: -22, y: -11 }, front: { x: 0, y: -4 }, side: { x: 20, y: -11 } },
  variants: 2,
  rise: 0,
  headChance: 0,
  ownLegLen: 28,
  ownLegs: legsFor([-9, 9], 28),
  draw: (v) => ({
    art: {
      paper: poly(-22, -22, 22, -22, 17, 0, -17, 0),
      hatch: 'M22-22L17 0L9.5 0L13.5-22Z',
      line:
        'M-21.4-19.4L-17 0L17 0L22-22' +
        pl(-22, -22.2, 25, -22.6) +
        'M-15-22.5Q-2-50 13-22.5' +
        'M-10-22.4L-9.6-30L-2-30.4L-2-22.4' +
        (v % 2 === 0 ? 'M-13-13.4L13-13.8Q0-0.6-13-13.4Z' : 'M-12-12Q0-18 12-12Q0-1-12-12Z') +
        'M21-17L32-23L37-33l-3.4-4M37-33l1-5.4M37-33l4.4-2.6' +
        'M-21-17L-30-25L-28-34l-3.4-3M-28-34l2-4.4',
      thin: teeth(-11, 11, v % 2 === 0 ? -13.4 : -13.6, -8.6, 8),
      ink: circ(-6, -17.8, 1.4) + circ(6, -18, 1.4),
    },
    hips: [-9, 9],
  }),
};

/**
 * Tier 4: the tall receipt with a megaphone. A strip torn off at the foot, a dark header for a brow, a shouting mouth, the
 * word in its printed box, and a megaphone on an arm out of the right edge.
 */
const telegram: BodyPart = {
  id: 'telegram',
  family: FAM,
  tier: 4,
  w: 36,
  h: 48,
  neck: null,
  anchors: { topL: { x: -17, y: -48 }, topR: { x: 15, y: -49 }, back: { x: -17, y: -24 }, front: { x: 0, y: -28 }, side: { x: 17, y: -24 } },
  variants: 2,
  rise: 3,
  headChance: 0,
  ownLegLen: 28,
  ownLegs: legsFor([-7, 7], 28),
  draw: () => ({
    art: {
      paper: rectPath(-17, -48, 17, -1.5) + poly(27, -31, 40, -40, 40, -20, 27, -27),
      hatch: rectPath(-15.5, -46.5, 15.5, -42.6),
      line:
        'M-14.6-48L17.4-48.3L17-3L13 0L9-3L5 0L1-3L-3 0L-7-3L-11 0L-14-2.5L-17 0L-17.3-45.6' +
        'M-10-30Q0-36.4 10-30Q0-18.6-10-30Z' +
        'M17-32L23-35L28-29' +
        poly(27, -31, 40, -40, 40, -20, 27, -27) +
        'M43-34l3.4-1.8M43.6-30l4 0M43-26l3.4 1.8',
      thin: teeth(-8.4, 8.4, -30.8, -27, 6) + 'M-9.5-8.5L-9.5-18L9.5-18.2L9.5-8.5Z' + pl(-13, -5.6, 9, -5.8),
      ink: circ(-6, -38.4, 1.5) + circ(5.4, -38.4, 1.5),
    },
    hips: [-7, 7],
    texts: [{ key: 'enemies.deco.stop', x: 0, y: -10.9, size: 8, font: 'monoBold' }],
  }),
};

export const NOTICE_BODIES: readonly BodyPart[] = [card, envelope, basket, telegram];

// ---------- decorations ----------

const BADGE_R = [4.6, 5.6, 7, 8.6];
const BADGE_N = ['1', '3', '12', '99+'];
const b1 = (n: number): string => String(Math.round(n * 10) / 10);

export const NOTICE_DECOS: readonly DecoPart[] = [
  {
    // the count: an open ring (the pen lifted on the lit side) around an inked numeral, on paper; never a filled disc
    id: 'badge',
    family: FAM,
    slot: 'top',
    anchors: ['topR'],
    rise: 0,
    draw(tier) {
      const i = Math.min(3, Math.max(0, tier - 1));
      const r = BADGE_R[i] ?? 5;
      return {
        art: { paper: circ(0, 0, r), line: `M${b1(-0.42 * r)} ${b1(-0.91 * r)}A${r} ${r} 0 1 1 ${b1(-0.91 * r)} ${b1(-0.42 * r)}` },
        texts: [{ literal: BADGE_N[i] ?? '1', x: 0, y: r * 0.42, size: r * 1.25, font: 'monoBold' }],
      };
    },
  },
  {
    id: 'vibes',
    family: FAM,
    slot: 'side',
    anchors: ['back'],
    rise: 0,
    draw: () => ({ art: { thin: pl(-3, -4, -9, -7) + pl(-4, 0, -11, 0.4) + pl(-3, 4, -9, 7) } }),
  },
];
