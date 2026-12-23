import type { Vec } from '../core/vec';
import type { RangedSpec } from './partsBase';
import type { DefectId, EliteId } from './ids';

/** Ankieta's survey row: five squares in a line at (cx, cy) while `on`; `wait` seconds until the next is sent, `age` since this one was drawn, `stand` on the 1 or 5 star square. */
export interface Survey {
  on: boolean;
  cx: number;
  cy: number;
  wait: number;
  age: number;
  stand: number;
  /** Which square the player stood on at the last step (-1 none), so a change restarts `stand`. */
  at: number;
}

/** One observation post of the Wizualizacja: where it is marked on the floor, and whether it is the true one (a solid circle) or the generated one (dotted). */
export interface ObsPost {
  x: number;
  y: number;
  generated: boolean;
}

/**
 * Wizualizacja's observation (STORY 8.15): the posts marked on the floor (none, one, or two in phase 2), `wait` seconds until the next is marked,
 * `age` since they were marked, `stand` seconds the player has stood in the post `at` (-1 none), `seen` seconds left of the observed state
 * (existence 1).
 */
export interface Observation {
  posts: ObsPost[];
  wait: number;
  age: number;
  stand: number;
  at: number;
  seen: number;
}

/**
 * Per-enemy mutable state that only the enemy modules read (AI timers, defect and boss phases).
 * Lives on `Enemy.rt`; `rtOf(enemy)` creates it on first use so enemies built by other modules still work.
 */
export interface EnemyRt {
  /** Seconds alive. */
  age: number;
  /** Seconds of visual spin left (defect: spins). */
  spin: number;
  spinDir: 1 | -1;
  /** Defect: the leg already fell off. */
  limped: boolean;
  /** Defect overheat cycle: cool -> hot (fast attacks) -> stall. */
  heatPhase: 'cool' | 'hot' | 'stall';
  heatT: number;
  /** Defect firmware: seconds of random walking left, and its direction. */
  fwWalk: number;
  fwDir: Vec;
  fwT: number;
  /** Defect standby: asleep until someone comes close or hits it. */
  asleep: boolean;
  /** Waits its turn in the ring round the hero (enemies/turns.ts). */
  waits: boolean;
  /** Seconds until an elite swaps its claim. */
  claimT: number;
  /** Elite domniemany: the one teleport was used. */
  teleported: boolean;
  /** Seconds until the next shot of a ranged enemy. */
  shootT: number;
  /** Resolved ranged weapon: undefined = not looked up yet, null = melee only. */
  ranged?: RangedSpec | null;
  /** Values before temporary modifiers. */
  baseSpeed: number;
  baseCooldown: number;
  baseDmg: { min: number; max: number };
  /** Multiplier on damage dealt from auras and phases. */
  dmgMult: number;
  /** Multiplier on attack speed (2 = twice as fast). */
  atkSpeed: number;
  /** The body it was assembled with (assemble.ts), for claims only that body makes. */
  body?: string;
  /** Seconds until a refuted enemy finds another claim (ai.ts tickReclaim). */
  reclaimT?: number;
  /** The "nie na temat" note was shown. */
  offTopicShown: boolean;
  /** Existence: where e is drifting to, seconds until a new target, and a pinned value. */
  eTarget: number;
  eTimer: number;
  ePin: { value: number; t: number } | null;
  /** Elite niepotwierdzony: seconds until the next flicker, and whether one is in force. */
  nieT: number;
  nieOn: boolean;
  /** Seconds left of walking home after straying too far (leash). */
  leash: number;
  /** Speed factor from boss phases. */
  speedMul: number;
  /** Boss state. */
  phase: number;
  /** A one-off footnote of this enemy was shown. */
  noted: boolean;
  summonT: number;
  /** Prototyp: seconds until the next paper volley. */
  volleyT: number;
  /** Weryfikacja: captcha grid. cells are indices 0..8 of the hydrant squares; time is seconds stood on them. */
  grid?: { cells: [number, number]; time: number; cx: number; cy: number };
  /** Konsultant's Numerek (passive 8): the number he gave this enemy in his queue; render/enemyFigures.ts writes it by the figure (S28). */
  queueNo?: number;
  /** Ankieta: the survey row of five squares (enemies/bosses.ts `Survey`); absent on other bodies. */
  survey?: Survey;
  /** Wizualizacja: its observation posts (enemies/bosses.ts); absent on other bodies. */
  obs?: Observation;
  /** Hipoteza: seconds the player has stood in the outline, and whether it is confirmed. */
  confirm: number;
  confirmed: boolean;
  /** Boss: run time at which the first Spor comment is posted (DESIGN 5.4); absent once posted. */
  sporAt?: number;
  /** Every elite affix this enemy carries (a named elite has 2-3; the first is `Enemy.elite.affix`). Empty for plain enemies. */
  affixes: EliteId[];
  /** Affixes borrowed from the pack leader while it lives (enemies/elites.ts SHARED_AFFIXES). */
  shared: EliteId[];
  /** Pack member: the id of the leader. Leader: `packSize` minions were placed with it. */
  packOf?: number;
  packSize?: number;
  /** A named elite: the recorded name (already translated). */
  named?: { name: string };
  /** Run time of the last hit taken (elite odnawialny heals after a quiet spell). */
  hurtAt: number;
  /** Elite oddzwaniajacy: this body is the one that came back (it returns once only), so its claim stays "Oddzwaniam". */
  returned?: boolean;
}

export function newRt(): EnemyRt {
  return {
    age: 0,
    spin: 0,
    spinDir: 1,
    limped: false,
    heatPhase: 'cool',
    heatT: 0,
    fwWalk: 0,
    fwDir: { x: 0, y: 0 },
    fwT: 0,
    asleep: false,
    waits: false,
    claimT: 8,
    teleported: false,
    shootT: 1,
    baseSpeed: 0,
    baseCooldown: 1,
    baseDmg: { min: 1, max: 1 },
    dmgMult: 1,
    atkSpeed: 1,
    offTopicShown: false,
    eTarget: 1,
    eTimer: 0,
    ePin: null,
    nieT: 6, // NIEPOTWIERDZONY_EVERY_S (elites.ts imports this file)
    nieOn: false,
    leash: 0,
    speedMul: 1,
    phase: 1,
    noted: false,
    summonT: 6,
    volleyT: 4,
    confirm: 0,
    confirmed: false,
    affixes: [],
    shared: [],
    hurtAt: -99,
  };
}

/** The runtime bag of an enemy, created lazily. */
export function rtOf(e: { rt?: EnemyRt }): EnemyRt {
  if (!e.rt) e.rt = newRt();
  return e.rt;
}

// ---------- which defects the player has learned (per run) ----------

const learned = new WeakMap<object, Set<DefectId>>();

/** The player hit an enemy with this defect: its footnote may now be shown (for heroes who do not see defects at once). */
export function learnDefect(run: object, defect: DefectId): void {
  let set = learned.get(run);
  if (!set) {
    set = new Set();
    learned.set(run, set);
  }
  set.add(defect);
}

export const defectLearned = (run: object, defect: DefectId): boolean => learned.get(run)?.has(defect) ?? false;
