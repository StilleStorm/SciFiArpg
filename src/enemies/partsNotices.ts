/** Powiadomienia: push notifications with legs. One body per escalation tier, each bigger than the last. */
import { box, circ, ell, hatchRect, pl, poly, rectPath, type Art, type BodyPart, type DecoPart } from './partsBase';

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
      const kx = hx + out * bend;
      return `M${hx} 0L${kx} ${len * 0.5}L${hx + out * 1} ${len}l${out * 3.5} 0` + circ(kx, len * 0.5, 1.1);
    }
    const sg = (i + phase) % 2 === 0 ? 1 : -1;
    const kx = hx + sg * 3.2;
    const fx = hx + sg * 7.5;
    return `M${hx} 0L${kx} ${len * 0.45}L${fx} ${len}l${sg * 3.2} 0` + circ(kx, len * 0.45, 1.1);
  });
}

const legsFor =
  (hips: readonly number[], len: number) =>
  (v: number, phase: 0 | 1): string[] =>
    runnerLegs(hips, len, phase, v % 2);

/**
 * Tier 1: a slip of paper, not a screen toast. A sheet with a dog-eared corner (and a torn foot on some), a mouth of teeth across the
 * lower third, two eyes under a typed brow, a hand bell or a megaphone held out on a jointed arm; clipped, pinned or tagged.
 * Every part is picked from the seeded variant `v` (no extra roll).
 */
function cardArt(v: number): Art {
  const torn = v % 2 === 1;
  const held = Math.floor(v / 2) % 2; // 0: hand bell, 1: megaphone
  const extra = v % 3; // 0: paperclip, 1: pin, 2: a tag on a string
  // the sheet: overshooting strokes, the top right corner folded down
  let line =
    'M-21.1 -26L13.4 -26.3' +
    'M13 -26.3L20 -19.2' +
    'M20 -20L20.3 0.4' +
    'M-20 -27.1L-20.3 0.4' +
    poly(13, -26, 13.4, -19.4, 20, -19.2);
  // the foot: straight, or torn off the pad
  line += torn ? 'M-21 0L-16 -1.6L-12 0.6L-8 -1.2L-3 0.8L1 -1L5 0.6L9 -1.4L13 0.4L17 -1.2L21 0.2' : 'M21.1 0L-20.9 0.3';
  // the mouth across the lower third, teeth inside it
  line += ell(-1, -8.2, 11, 4.4);
  let thin =
    pl(-9.6, -6.6, -7.6, -10.6, -5.6, -6.2, -3.6, -11.2, -1.6, -6, 0.4, -11.4, 2.4, -6.2, 4.4, -11, 6.4, -6.6, 8.2, -10) +
    // the typed brow (the notification's title line) and two eyes under it
    pl(-17, -22.6, 9, -23) +
    pl(-17, -20.4, 2, -20.6) +
    circ(-8, -16, 2.4) +
    circ(4, -16, 2.4) +
    // the shaded right edge
    hatchRect(15.4, -18, 19.6, torn ? -2.4 : -1.2, 2.6) +
    hatchRect(15.4, -18, 19.6, torn ? -2.4 : -1.2, 2.6, true);
  let ink = circ(-7.4, -15.6, 1.1) + circ(4.6, -15.6, 1.1);
  let hatch = poly(13.6, -25, 13.8, -19.9, 18.8, -19.8);
  // the arm out of the right edge: a shoulder pin, an elbow, a hand
  line += circ(20, -12, 1.5) + 'M20 -12L27 -15L32 -10' + circ(27, -15, 1.2);
  if (held === 0) {
    // a hand bell: handle, dome, lip, clapper
    line += pl(32, -10, 32, -6.5) + 'M27.6 3Q27.8 -6.5 32 -6.5Q36.2 -6.5 36.4 3Z';
    thin += pl(26.6, 3, 37.4, 3) + 'M29.5 -2Q32 -4 34.5 -2';
    ink += circ(32, 4.6, 1.1);
  } else {
    // a megaphone: grip, the cone opening forward, its mouth
    line += poly(31, -10.6, 35, -12.6, 42, -17.6, 42, -2.4, 35, -7.4, 31, -8.6) + pl(33, -8, 33, -4);
    thin += ell(42, -10, 1.6, 7.6) + pl(44.5, -13, 47, -14.5) + pl(45, -10, 48, -10) + pl(44.5, -7, 47, -5.5);
    hatch += poly(35, -12.6, 38.5, -15.1, 38.5, -4.9, 35, -7.4);
  }
  if (extra === 0) {
    // a paperclip over the top edge
    thin += 'M-14 -21.5L-14 -29.6Q-14 -31.4 -12.2 -31.4Q-10.4 -31.4 -10.4 -29.6L-10.4 -23.4Q-10.4 -22.4 -11.4 -22.4Q-12.4 -22.4 -12.4 -23.4L-12.4 -28.4';
  } else if (extra === 1) {
    // a drawing pin in the top left corner
    line += circ(-15, -23, 2);
    ink += circ(-15, -23, 0.8);
    thin += pl(-13.6, -24.4, -11.8, -26.4);
  } else {
    // a tag on a string from the left edge
    thin += 'M-20 -6Q-25 -4 -25 1';
    line += poly(-27.4, 1, -22.6, 1, -22.6, 6.6, -25, 8.4, -27.4, 6.6);
    ink += circ(-25, 3, 0.6);
  }
  return { line, thin, ink, hatch };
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

const envelope: BodyPart = {
  id: 'envelope',
  family: FAM,
  tier: 2,
  w: 44,
  h: 28,
  neck: null,
  anchors: { topL: { x: -18, y: -28 }, topR: { x: 21, y: -27 }, back: { x: -22, y: -14 }, front: { x: 0, y: -14 }, side: { x: 22, y: -14 } },
  variants: 2,
  rise: 5,
  headChance: 0,
  ownLegLen: 32,
  ownLegs: legsFor([-8, 8], 32),
  draw: () => ({
    art: {
      line: box(-22, -28, 22, 0) + pl(-22, -28, 0, -14, 22, -28) + ell(0, -7.5, 10.5, 5.2),
      thin:
        pl(-9.6, -10.6, -7.6, -5.6, -5.6, -11.2, -3.6, -5.2, -1.6, -11.6, 0.4, -5, 2.4, -11.6, 4.4, -5.2, 6.4, -11.2, 8.4, -5.6, 10, -10.4) +
        pl(-19, -5, -14, -5.2) +
        pl(13, -4.6, 19, -4.8),
      hatch: poly(-19.5, -27, 0, -15.5, 19.5, -27),
    },
    hips: [-8, 8],
  }),
};

const basket: BodyPart = {
  id: 'basket',
  family: FAM,
  tier: 3,
  w: 50,
  h: 40,
  neck: null,
  anchors: { topL: { x: -20, y: -24 }, topR: { x: 22, y: -26 }, back: { x: -22, y: -11 }, front: { x: 0, y: -11 }, side: { x: 20, y: -11 } },
  variants: 2,
  rise: 0,
  headChance: 0,
  ownLegLen: 28,
  ownLegs: legsFor([-9, 9], 28),
  draw: () => ({
    art: {
      line:
        'M-22-22L-17 0L17 0L22-22Z' +
        pl(-25, -22, 25, -22.6) +
        'M-15-24.5Q0-52 15-24.5' +
        'M-12-24.5Q0-45 12-24.5' +
        box(-11, -31, -5, -24.5, 0.4) +
        'M-2-24.5L-2-29Q2-33 6-29L6-24.5' +
        'M-6.5-8.5Q0-14.5 6.5-8.5',
      thin:
        pl(-20, -15, 20, -15.4) +
        pl(-18.5, -8, 18.5, -8.2) +
        pl(-11, -22, -8.5, 0) +
        pl(0, -22, 0, 0) +
        pl(11, -22, 8.5, 0),
      hatch: 'M-22-22L-17 0L-10.5 0L-14-22Z',
      ink: circ(-4.5, -18.5, 1.1) + circ(4.5, -18.5, 1.1),
    },
    hips: [-9, 9],
  }),
};

const telegram: BodyPart = {
  id: 'telegram',
  family: FAM,
  tier: 4,
  w: 36,
  h: 48,
  neck: null,
  anchors: { topL: { x: -17, y: -48 }, topR: { x: 15, y: -42 }, back: { x: -17, y: -24 }, front: { x: 0, y: -28 }, side: { x: 17, y: -24 } },
  variants: 2,
  rise: 3,
  headChance: 0,
  ownLegLen: 28,
  ownLegs: legsFor([-7, 7], 28),
  draw: () => ({
    art: {
      line:
        'M-17-48L17-48L17-3L13 0L9-3L5 0L1-3L-3 0L-7-3L-11 0L-14-2.5L-17 0Z' +
        'M-17-36C-26-40-30-27-38-31C-42-33-44-29-47-31',
      thin:
        pl(-17, -41, 17, -41) +
        pl(-14, -35, 12, -35.4) +
        pl(-14, -30.5, 8, -30.8) +
        pl(-14, -26, 13, -26.3) +
        pl(-14, -21.5, 5, -21.6) +
        box(-9.5, -18, 9.5, -8.5, 0.5) +
        pl(-9.5, -7, 9.5, -7.2),
      hatch: rectPath(-15.5, -46.5, 15.5, -42.5),
    },
    hips: [-7, 7],
    texts: [{ key: 'enemies.deco.stop', x: 0, y: -10.9, size: 8, font: 'monoBold' }],
  }),
};

export const NOTICE_BODIES: readonly BodyPart[] = [card, envelope, basket, telegram];

// ---------- decorations ----------

const BADGE_R = [4.6, 5.6, 7, 8.6];
const BADGE_N = ['1', '3', '12', '99+'];

export const NOTICE_DECOS: readonly DecoPart[] = [
  {
    id: 'badge',
    family: FAM,
    slot: 'top',
    anchors: ['topR'],
    rise: 0,
    draw(tier) {
      const i = Math.min(3, Math.max(0, tier - 1));
      const r = BADGE_R[i] ?? 5;
      return {
        art: { line: circ(0, 0, r), thin: circ(0, 0, r + 1.3) },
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

