/**
 * Powiadomienia: push notifications with legs. One body per escalation tier, each bigger than the last and each with its own
 * outline (ART-direction 3): a slip ringing a hand bell, an envelope whose flap is its upper jaw, a shopping basket that
 * reaches with both arms, a tall receipt behind a megaphone. All mouth: the one hatched region of every tier is the dark
 * behind its teeth. Two dot eyes under one typed brow, pushed toward the side the figure faces (+x), nothing mirrored.
 */
import type { Vec } from '../core/vec';
import { circ, mergeArt, pl, poly, type Art, type BodyPart, type DecoPart } from './partsBase';

const FAM = 'powiadomienia' as const;
const b1 = (n: number): string => String(Math.round(n * 10) / 10);

/**
 * Thin runner's legs, drawn standing (the rig turns each about its hip): a knee, a shin, a foot pointing where the figure
 * runs. style 0 bends the knees forward, style 1 backward; every other leg is the far one and stands a little behind.
 * One path per leg; the count never depends on the phase.
 */
export function runnerLegs(hips: readonly number[], len: number, phase: 0 | 1, style: number): string[] {
  return hips.map((hx, i) => {
    const far = i % 2 === 1 ? 2 : 0;
    const bend = (style === 1 ? -2.6 : 2.8) * (phase === 1 ? 1.4 : 1);
    return `M${hx} 0L${b1(hx + bend)} ${b1(len * 0.48)}L${b1(hx - bend * 0.2)} ${b1(len - far)}l4.6 0`;
  });
}

const legsFor =
  (hips: readonly number[], len: number) =>
  (v: number, phase: 0 | 1): string[] =>
    runnerLegs(hips, len, phase, v % 2);

/**
 * A mouth: the upper lip from (x0, y0) to (x1, y1) (arched by `arch`), the lower lip one curve back through (cx, cy), `n`
 * teeth-halves hanging `tooth` units from the gum line. The hatch is the mouth below the teeth, so the teeth stay paper.
 */
function maw(x0: number, y0: number, x1: number, y1: number, cx: number, cy: number, n: number, tooth: number, arch = 0): Art {
  const zig: number[] = [];
  for (let i = 0; i <= n; i++) zig.push(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n + (i % 2 === 1 ? tooth : 0));
  const lower = `Q${b1(cx)} ${b1(cy)} ${b1(x0)} ${b1(y0)}Z`;
  const upper = arch !== 0 ? `M${b1(x0)} ${b1(y0)}Q${b1((x0 + x1) / 2)} ${b1((y0 + y1) / 2 - arch)} ${b1(x1)} ${b1(y1)}` : pl(x0, y0, x1, y1);
  return { line: upper + lower, thin: pl(...zig), hatch: pl(...zig) + lower };
}

// ---------- the arm that holds the prop ----------

type PenAt = (cmd: string, ...pts: number[]) => string;
/** A pen whose points are local to (ox, oy): the same arm can be baked into its body or hung on a layer of its own. */
function penAt(ox: number, oy: number): PenAt {
  return (cmd, ...pts) => {
    let d = cmd;
    for (let i = 0; i + 1 < pts.length; i += 2) d += `${i ? ' ' : ''}${b1(ox + (pts[i] ?? 0))} ${b1(oy + (pts[i + 1] ?? 0))}`;
    return d;
  };
}

export interface NoticeArm {
  /** The shoulder, in the body's frame: the pivot of the swing. */
  at: Vec;
  /** The arm and what it holds, drawn from a shoulder at (ox, oy). */
  draw(ox: number, oy: number): Art;
}

/**
 * The near arm of the three tiers that have one, each with its shoulder.
 * SEAM: `BodyArt` has no arm of its own, so these are baked into the body drawing and do not swing. To swing them
 * (ART-direction 3, "the bell arm swings every pose"): give `BodyArt` an optional `arm: { at: Vec; art: Art }`, let
 * `layoutAssembly` push it as a `role: 'arm'` layer at `translate(at)` drawn with `draw(0, 0)`, and drop `held()` below.
 */
export const NOTICE_ARMS: Record<'card' | 'basket' | 'telegram', NoticeArm> = {
  card: {
    // elbow down, forearm up, a hand bell held out in front: handle, a dome with a flared lip, clapper
    at: { x: 20.6, y: -11 },
    draw(ox, oy) {
      const p = penAt(ox, oy);
      const dome = p('M', 9.4, 2) + p('Q', 11.6, 0.4, 11.4, -4) + p('Q', 11.6, -9.4, 15, -9.4) + p('Q', 18.4, -9.4, 18.6, -4) + p('Q', 18.4, 0.4, 20.6, 2) + 'Z';
      return { paper: dome, line: p('M', 0, 0) + p('L', 4, 3) + p('L', 13, -12) + p('L', 15, -9.4) + dome, ink: circ(ox + 15, oy + 3.8, 1.5) };
    },
  },
  basket: {
    // the near arm forward and up, an open hand of three fingers
    at: { x: 22.2, y: -15 },
    draw(ox, oy) {
      const p = penAt(ox, oy);
      const hand = p('M', 17.4, -12);
      return { line: p('M', 0, 0) + p('L', 10.8, -3) + p('L', 17.4, -12) + 'l-3 -4.2' + hand + 'l1.4 -5.2' + hand + 'l4.8 -2.4' };
    },
  },
  telegram: {
    // a megaphone held up in front, the cone opening forward, three strokes of noise
    at: { x: 18.2, y: -28 },
    draw(ox, oy) {
      const p = penAt(ox, oy);
      const cone = p('M', 10.4, -9.6) + p('L', 24.8, -18.5) + p('L', 24.8, 3.5) + p('L', 10.4, -4.6) + 'Z';
      return {
        paper: cone,
        line: p('M', 0, 0) + p('L', 6, 4) + p('L', 11, -5) + cone + p('M', 27.8, -13) + 'l3.4 -2' + p('M', 28.4, -7.5) + 'l4 0' + p('M', 27.8, -2) + 'l3.4 2',
      };
    },
  },
};

const held = (a: NoticeArm): Art => a.draw(a.at.x, a.at.y);

// ---------- tier 1 ----------

/**
 * Tier 1: a slip of paper, not a screen toast. A sheet that leans into its run, the front top corner dog-eared (the foot torn
 * off the pad on odd variants), a hand bell rung on a jointed arm. Mouth and brow by the seeded variant `v` (no extra roll):
 * gaping under a level brow, shouting under an angry one, grinning under a raised one.
 */
function cardArt(v: number): Art {
  const torn = v % 2 === 1;
  const face = v % 3;
  const mouth =
    face === 0 ? maw(-11, -12.6, 15, -13.2, 3, 8, 6, 4.2, 5) : face === 1 ? maw(-8, -11.4, 16, -15.6, 9, 8.6, 6, 4) : maw(-13, -12.4, 17, -13.2, 2, 5.4, 8, 3.4);
  const tilt = [0, 1.3, -1.2][face] ?? 0;
  const sheet: Art = {
    paper: poly(-18, -26, 17, -26, 22, -21, 20, 0, -20, 0),
    // the pen lifted at the upper-left corner; top edge, dog-ear, front edge; the foot; the back edge
    line:
      'M-15.4 -26L17 -26.3L22 -21L20.3 .8' +
      (torn ? 'M21 0L15 -1.8L9 .8L3 -1.4L-3 .8L-9 -1.6L-15 .6L-21 0' : 'M21.2 0L-20.9 .3') +
      'M-20.1 1L-18.2 -23.5',
    // the fold of the dog-ear, one typed brow
    thin: 'M17 -26L17.3 -20.7L22 -21' + pl(-5, -23 - tilt, 14, -23 + tilt),
    ink: circ(1.5, -18.8, 1.8) + circ(10.5, -18.6, 1.5),
  };
  return mergeArt(sheet, mouth, held(NOTICE_ARMS.card));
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
  anchors: { topL: { x: -18, y: -26 }, topR: { x: 19, y: -24 }, back: { x: -20, y: -13 }, front: { x: 0, y: -13 }, side: { x: 20, y: -13 } },
  variants: 12,
  rise: 6,
  headChance: 0,
  ownLegLen: 30,
  // a third leg on every fourth variant
  ownLegs: (v, phase) => runnerLegs(v % 4 === 3 ? CARD_HIPS3 : CARD_HIPS, 30, phase, v % 2),
  draw: (v) => ({ art: cardArt(v), hips: v % 4 === 3 ? CARD_HIPS3 : CARD_HIPS }),
};

// ---------- tier 2 ----------

/**
 * Tier 2: an envelope whose flap is its upper jaw. The flap is hinged at the back and gapes toward the reader's right, three
 * fangs hang from it and three stand on the pocket's edge, interleaved; the dark between them is the one hatched region.
 * Eyes and brow sit on the flap; the pocket keeps its stamp and two lines of address.
 */
const envelope: BodyPart = {
  id: 'envelope',
  family: FAM,
  tier: 2,
  w: 44,
  h: 28,
  neck: null,
  anchors: { topL: { x: -21, y: -20 }, topR: { x: 24, y: -36 }, back: { x: -22, y: -8 }, front: { x: 0, y: -7 }, side: { x: 22, y: -7 } },
  variants: 2,
  rise: 13,
  headChance: 0,
  ownLegLen: 24,
  ownLegs: legsFor([-9, 9], 24),
  draw: (v) => ({
    art: {
      paper: poly(-22, -17, 9, -41, 29, -31, 23, -15, 22, 0, -22, 0),
      hatch: 'M-12 -19.6L8.5 -25.4L11.8 -21.3L15 -27.2L18.3 -23L21.5 -28.9L24.8 -24.8L19.8 -20.2L16.5 -15.3L13.3 -20.4L10 -15.6L6.8 -20.7L3.5 -16L-12 -16.6Z',
      line:
        // the flap from the hinge (pen lifted there), its lip back to the hinge, the pocket's back edge
        'M-19.6 -18.8L9 -41L29 -31L-22 -17L-22.3 .6' +
        'M-23 0L22.6 .3' +
        // the front edge and the lower jaw: three fangs, then the pocket's edge back to the hinge
        'M22 1L23 -15L19.8 -20.2L16.5 -15.3L13.3 -20.4L10 -15.6L6.8 -20.7L3.5 -16L-22 -17' +
        // the upper fangs
        'M28 -30.7L24.8 -24.8L21.5 -28.9L18.3 -23L15 -27.2L11.8 -21.3L8.5 -25.4',
      thin: (v % 2 === 0 ? pl(6.5, -36.4, 18, -34) : pl(6.5, -35.2, 17.5, -34.6)) + pl(-16, -9.6, -3, -9.9) + pl(-16, -5.6, -8, -5.8) + 'M10 -10.4h7.6v6.6h-7.6Z',
      ink: circ(10.5, -30.6, 1.9) + circ(17, -31, 1.5),
    },
    hips: [-9, 9],
  }),
};

// ---------- tier 3 ----------

/**
 * Tier 3: a shopping basket that reaches. A trapezoid tipped forward under a rim that is its brow, a mouth across the weave,
 * one handle, one box of goods, and both arms out in front with open hands: the near one long, the far one shorter, out of
 * the rim behind it.
 */
const basket: BodyPart = {
  id: 'basket',
  family: FAM,
  tier: 3,
  w: 50,
  h: 30,
  neck: null,
  anchors: { topL: { x: -22, y: -28 }, topR: { x: 22, y: -30 }, back: { x: -20, y: -12 }, front: { x: 0, y: -4 }, side: { x: 20, y: -11 } },
  variants: 2,
  rise: 13,
  headChance: 0,
  ownLegLen: 25,
  ownLegs: legsFor([-9, 9], 25),
  draw: (v) => ({
    art: mergeArt(
      {
        paper: poly(-22.6, -26.4, 25.6, -26.4, 25.4, -22, 18, 0, -16, 0, -21, -22, -22.6, -22) + poly(-6, -26.4, -4.6, -34, 4, -32.8, 3.2, -26.4),
        line:
          // rim (pen lifted at its back top corner), front wall, floor, back wall
          'M-20 -26.4L25.8 -26.7L25.4 -22L24 -21.8L18 .5M19 0L-16.6 .3M-16 .8L-21 -22L-22.8 -22.2L-22.8 -24.2' +
          // the handle, the box of goods, the far arm
          'M-11 -26.4Q3 -53 17 -26.4' +
          'M-6 -26.4L-4.6 -34L4 -32.8L3.2 -26.4' +
          'M25 -23.4L30.6 -29.6L33.4 -38l-3 -3.4M33.4 -38l2.2 -4.4',
        thin: 'M-21 -22L24 -22.2',
        ink: circ(3, -17.6, 1.8) + circ(13, -18, 1.5),
      },
      v % 2 === 0 ? maw(-10, -13, 18, -13.8, 5, 5.6, 8, 3.6) : maw(-7, -11.4, 18, -14.6, 9, 8, 6, 4),
      held(NOTICE_ARMS.basket),
    ),
    hips: [-9, 9],
  }),
};

// ---------- tier 4 ----------

/**
 * Tier 4: the tall receipt with a megaphone. A strip that leans over the reader, torn off at the foot, a shouting mouth under
 * an angry brow, the word in its printed box, and a megaphone as tall as its face on an arm out of the front edge.
 */
const telegram: BodyPart = {
  id: 'telegram',
  family: FAM,
  tier: 4,
  w: 36,
  h: 50,
  neck: null,
  anchors: { topL: { x: -13, y: -49 }, topR: { x: 19, y: -50 }, back: { x: -16, y: -24 }, front: { x: 0, y: -28 }, side: { x: 17, y: -24 } },
  variants: 2,
  rise: 2,
  headChance: 0,
  ownLegLen: 27,
  ownLegs: legsFor([-7, 7], 27),
  draw: () => ({
    art: mergeArt(
      {
        paper: poly(-14, -50, 20, -50, 17, -2, -17, -2),
        // top edge (pen lifted at the back corner), front edge, the torn foot, the back edge
        line: 'M-11.4 -50L20.4 -50.3L17.2 -3L13.4 0L9.6 -3.4L5.8 0L2 -3.4L-1.8 0L-5.6 -3.4L-9.4 0L-13.2 -3.4L-17 0L-14.2 -47.6',
        // the brow, the printed box, a rule under it
        thin: pl(-3, -45.2, 16.5, -43.6) + 'M-9 -8.5L-9 -18L10 -18.2L10 -8.5Z' + pl(-12.4, -5.6, 9, -5.8),
        ink: circ(3, -39.6, 1.9) + circ(12.6, -39.8, 1.6),
      },
      maw(-8, -33, 16, -35.4, 7, -11, 6, 4.4),
      held(NOTICE_ARMS.telegram),
    ),
    hips: [-7, 7],
    texts: [{ key: 'enemies.deco.stop', x: 0.5, y: -10.9, size: 8, font: 'monoBold' }],
  }),
};

export const NOTICE_BODIES: readonly BodyPart[] = [card, envelope, basket, telegram];

// ---------- decorations ----------

const BADGE_R = [4.6, 5.6, 7, 8.4];
const BADGE_SIZE = [5.8, 7, 7.6, 7];
const BADGE_N = ['1', '3', '12', '99+'];

export const NOTICE_DECOS: readonly DecoPart[] = [
  {
    // the count: an open ring (the pen lifted on the lit side) around an inked numeral, on paper; never a filled disc.
    // It sits on the back top corner, so the face and the prop in front stay clear.
    id: 'badge',
    family: FAM,
    slot: 'top',
    anchors: ['topL'],
    rise: 0,
    draw(tier) {
      const i = Math.min(3, Math.max(0, tier - 1));
      const r = BADGE_R[i] ?? 5;
      const size = BADGE_SIZE[i] ?? 6;
      return {
        art: { paper: circ(0, 0, r), line: `M${b1(-0.42 * r)} ${b1(-0.91 * r)}A${r} ${r} 0 1 1 ${b1(-0.91 * r)} ${b1(-0.42 * r)}` },
        texts: [{ literal: BADGE_N[i] ?? '1', x: 0, y: size * 0.34, size, font: 'monoBold' }],
      };
    },
  },
  {
    // it will not lie still: two marks of the buzz behind its back
    id: 'vibes',
    family: FAM,
    slot: 'side',
    anchors: ['back'],
    rise: 0,
    draw: () => ({ art: { thin: 'M-4 -6q-4 6 0 12M-9 -8q-5.4 8 0 16' } }),
  },
];
