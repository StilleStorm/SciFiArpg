/**
 * Pure timing and easing of the hero auto-attack poses (S1): the pose record, the keyframe helpers and the constants the five
 * hero figures share. Leaf module (imports only the easing curve), so every hero's figure.ts can use it and render/attackFx.ts
 * re-exports it.
 */
/** The Konsultant's cable: the tip reaches the target in 90 ms and snaps back in 120. The hit resolves when it arrives (heroes/auto.ts). */
export const LASH_OUT_MS = 90;
export const LASH_BACK_MS = 120;
/** The Pralka's whip is drawn in 35 ms, stays fully drawn for 180 ms and is rubbed out in 45. */
export const WHIP_AT_MS = 60;
export const WHIP_DRAW_MS = 35;
export const WHIP_HOLD_MS = 180;
export const WHIP_ERASE_MS = 45;
/** Distance of the Pralka's lurch (also the unit of an enemy's lunge in render/attackFx.ts), in units. */
export const LURCH = 16;
export const KICK = 6;
/** The Nalesnik's flip: it turns over in 220 ms, hopping 12 units toward the enemy; the ink slap is drawn as it lands. */
export const FLIP_MS = 220;
export const HOP = 12;
export const SLAP_AT_MS = 90;
export const SLAP_DRAW_MS = 35;
export const SLAP_HOLD_MS = 25;
export const SLAP_ERASE_MS = 70;
/** Rotation of the Konsultant's throwing arm, degrees. */
export const THROW_DEG = 40;

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
export const smooth = (p: number): number => p * p * (3 - 2 * p);
/** 0 -> 1 -> 0 over `dur` ms (peak in the middle); 0 outside. */
export const pulse = (t: number, dur: number): number => (t <= 0 || t >= dur ? 0 : Math.sin((Math.PI * t) / dur));

/** Piecewise smooth interpolation through [progress, value] keys sorted by progress. */
export function keyframes(p: number, keys: readonly (readonly [number, number])[]): number {
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (!first || !last) return 0;
  if (p <= first[0]) return first[1];
  if (p >= last[0]) return last[1];
  for (let i = 1; i < keys.length; i++) {
    const b = keys[i];
    const a = keys[i - 1];
    if (!a || !b || p > b[0]) continue;
    return a[1] + (b[1] - a[1]) * smooth((p - a[0]) / (b[0] - a[0] || 1));
  }
  return last[1];
}
/** A hero's pose `t` ms into its auto-attack. Neutral values: 0, door 1, nothing drawn. */
export interface HeroPose {
  /** Whole body toward the target, units. */
  lurch: number;
  /** Throwing arm, degrees; negative swings the hand toward the target. */
  arm: number;
  /** Drum, degrees (absolute). */
  drum: number;
  /** Porthole door, horizontal scale about its hinge. */
  door: number;
  /** Instrument pushed away from the target, units. */
  kick: number;
  /** Nalesnik's disc: vertical scale of the flip, -1 .. 1 (1 = lying as usual). */
  flip: number;
  /** Helmet dip, units down, and tilt, degrees toward the target. */
  dip: number;
  tilt: number;
  /** The ticket has left the hand. */
  ticketOut: boolean;
  /** The Konsultant's cable: how far the tip is out toward the target, 0 (at the hand) .. 1 (on the target). */
  lash: number;
  /** The ticket card is stuck on the target at the tip of the cable. */
  card: boolean;
  /** The ink stroke of this attack, as the visible part of its length: from `erase` to `draw` (0..1 each). */
  draw: number;
  erase: number;
  /** Rig (ART-1): the whole figure leans toward the target, degrees (negative: the anticipation), in held poses. */
  lean: number;
  /** Rig (ART-1): the torso's squash about the feet (1.04, 0.95 before the blow). */
  squashX: number;
  squashY: number;
}

export function neutralPose(): HeroPose {
  return { lurch: 0, arm: 0, drum: 0, door: 1, kick: 0, flip: 1, dip: 0, tilt: 0, ticketOut: false, lash: 0, card: false, draw: 0, erase: 0, lean: 0, squashX: 1, squashY: 1 };
}

// ---------- the rig's motion (ART-1): held poses, drawn "on twos"; pure, so a figure and a test can read them ----------

/** How a hero walks: `stalk` swings two legs about their hips; `waddle` rocks the whole figure from foot to foot (no knees). */
export type HeroGait = 'stalk' | 'waddle';
/** A walk pose is held this long (a hero; a figure may ask for another in its rig). */
export const WALK_POSE_MS = 100;
/** Idle breath: 8 poses over 2000 ms; the torso grows by at most BREATH_AMP about the feet. */
export const BREATH_POSE_MS = 250;
export const BREATH_AMP = 0.03;
const BREATH: readonly number[] = [0, 0.3, 0.75, 1, 1, 0.75, 0.3, 0];
/** Vertical scale of the torso in breath pose `i` (0..7). */
export const breathScale = (i: number): number => 1 + BREATH_AMP * (BREATH[((i % 8) + 8) % 8] ?? 0);
/** Lean of the whole figure for the one pose after it starts to walk, and after it stops, degrees toward travel. */
export const START_LEAN = 7;
export const STOP_LEAN = -3;
/** A fidget pose is held this long. */
export const FIDGET_POSE_MS = 100;

/** One of the four walk poses: contact A, pass A, contact B, pass B. Degrees and figure units; x toward travel. */
export interface WalkPose {
  /** Rotation of the far and the near leg about its hip. */
  legL: number;
  legR: number;
  /** How far a leg is lifted off the ground. */
  liftL: number;
  liftR: number;
  /** Whole figure, down positive (weight on contact, rise on pass). */
  bob: number;
  /** Torso toward travel. */
  lean: number;
  /** Arm about the shoulder, against the lead leg. */
  arm: number;
  /** Whole figure about the planted foot (waddle), and which foot that is: 0 the far one, 1 the near one. */
  rock: number;
  plant: 0 | 1;
}
export const REST_WALK: WalkPose = { legL: 0, legR: 0, liftL: 0, liftR: 0, bob: 0, lean: 0, arm: 0, rock: 0, plant: 1 };
const STALK: readonly WalkPose[] = [
  { legL: 30, legR: -30, liftL: 0, liftR: 0, bob: 2.4, lean: 8, arm: -22, rock: 0, plant: 1 },
  { legL: 0, legR: 0, liftL: 4, liftR: 0, bob: -3, lean: 6, arm: 0, rock: 0, plant: 1 },
  { legL: -30, legR: 30, liftL: 0, liftR: 0, bob: 2.4, lean: 8, arm: 22, rock: 0, plant: 0 },
  { legL: 0, legR: 0, liftL: 0, liftR: 4, bob: -3, lean: 6, arm: 0, rock: 0, plant: 0 },
];
/** The waddle: the body rocks 5 degrees onto the planted foot, the free foot swings through; the arm keeps the prop level. */
const WADDLE: readonly WalkPose[] = [
  { legL: -16, legR: -5, liftL: 1.6, liftR: 0, bob: 1, lean: 2, arm: -15, rock: 9, plant: 1 },
  { legL: 6, legR: 0, liftL: 0.6, liftR: 0, bob: -3.4, lean: 2, arm: 0, rock: 0, plant: 1 },
  { legL: 5, legR: 16, liftL: 0, liftR: 1.6, bob: 1, lean: 2, arm: 15, rock: -9, plant: 0 },
  { legL: 0, legR: -6, liftL: 0, liftR: 0.6, bob: -3.4, lean: 2, arm: 0, rock: 0, plant: 0 },
];
/** In-between frames per held key: the walk is a paper puppet's, swung through and not switched. */
export const WALK_TWEENS = 4;
/** The walk `u` keys into the cycle (fractional): the two neighbouring keys mixed, soft at the ends. */
export function walkBetween(gait: HeroGait, u: number): WalkPose {
  const i = Math.floor(u);
  const a = walkPose(gait, i);
  const b = walkPose(gait, i + 1);
  const k = smooth(u - i);
  const mix = (x: number, y: number): number => x + (y - x) * k;
  return {
    legL: mix(a.legL, b.legL),
    legR: mix(a.legR, b.legR),
    liftL: mix(a.liftL, b.liftL),
    liftR: mix(a.liftR, b.liftR),
    bob: mix(a.bob, b.bob),
    lean: mix(a.lean, b.lean),
    arm: mix(a.arm, b.arm),
    rock: mix(a.rock, b.rock),
    plant: k < 0.5 ? a.plant : b.plant,
  };
}
export const walkPose = (gait: HeroGait, i: number): WalkPose => (gait === 'waddle' ? WADDLE : STALK)[((i % 4) + 4) % 4] ?? REST_WALK;

/** The weight of an attack, in held poses: lean of the figure toward the target (degrees) and the torso's squash about the feet. */
export interface AttackWeight {
  lean: number;
  squashX: number;
  squashY: number;
}
/** The anticipation lasts this long by default (the squash of ART-direction 2.8). */
export const ANTICIPATION_MS = 60;
const AT_REST: AttackWeight = { lean: 0, squashX: 1, squashY: 1 };
const ANTICIPATION: AttackWeight = { lean: -6, squashX: 1.04, squashY: 0.95 };
const STRIKE: AttackWeight = { lean: 8, squashX: 0.96, squashY: 1.05 };
const FOLLOW: AttackWeight = { lean: 4, squashX: 1, squashY: 1 };
const SETTLE: AttackWeight = { lean: -2, squashX: 1.02, squashY: 0.98 };
/**
 * Anticipation, strike, follow-through and a settling overshoot over an attack of `total` ms whose blow lands at `strikeAt`:
 * crouch back before it, stretch into it for 80 ms, hold the follow-through, lean back past upright for the last 60 ms.
 * Timing of the picture only; the hit is resolved by the systems where it always was.
 */
export function attackWeight(t: number, total: number, strikeAt = ANTICIPATION_MS): AttackWeight {
  if (t < 0 || t >= total) return AT_REST;
  if (t < strikeAt) return ANTICIPATION;
  if (t < strikeAt + 80) return STRIKE;
  if (t < total - 60) return FOLLOW;
  return SETTLE;
}

/** A hero's recoil from a hit: 3 units away and 5 degrees (a crit: 5 and 8), held 80 ms, home in 120; the red tick is drawn in 40 and rubbed out by 240. */
export const RECOIL_HOLD_MS = 80;
export const RECOIL_BACK_MS = 120;
export const RECOIL_MS = 240;
export interface RecoilPose {
  /** Away from the blow, units (smooth), and the tilt away from it, degrees (held). */
  dist: number;
  rot: number;
  /** The held pose of the recoil (a figure's own flinch shows for exactly this long). */
  held: boolean;
  /** The red tick beside the head, as the visible part of its length. */
  draw: number;
  erase: number;
}
const recoilScratch: RecoilPose = { dist: 0, rot: 0, held: false, draw: 0, erase: 0 };
/** The recoil `t` ms after the hit; null when it is over. The record is reused: read it, do not keep it. */
export function recoilAt(t: number, crit: boolean): RecoilPose | null {
  if (t < 0 || t >= RECOIL_MS) return null;
  const dist = crit ? 5 : 3;
  const rot = crit ? 8 : 5;
  const back = clamp01((t - RECOIL_HOLD_MS) / RECOIL_BACK_MS);
  recoilScratch.dist = dist * (1 - back);
  recoilScratch.rot = t < RECOIL_HOLD_MS ? rot : t < RECOIL_HOLD_MS + RECOIL_BACK_MS / 2 ? rot / 2 : 0;
  recoilScratch.held = t < RECOIL_HOLD_MS;
  recoilScratch.draw = t < 20 ? 0.5 : 1;
  recoilScratch.erase = t < 40 ? 0 : Math.min(1, Math.floor((t - 40) / 50) * 0.25);
  return recoilScratch;
}
