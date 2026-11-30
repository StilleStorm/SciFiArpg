/**
 * Which skill is dealing the damage now (Q1-40): the index of a cast that is not free, for the time of the cast and again whenever
 * something that cast left behind lands (its projectiles, the Orbita roll). `systems/combat.ts applyDamage` reads it into
 * `enemy:hit.skill`, so «Serwis» (items/setFx.ts) can tell a crit of the podstawowa from an auto-attack's. Null: no skill.
 */
let current: number | null = null;

/** Run `fn` with `skill` as the source of every hit it deals; nested calls restore the outer source. */
export function withSkill<T>(skill: number | null, fn: () => T): T {
  const outer = current;
  current = skill;
  try {
    return fn();
  } finally {
    current = outer;
  }
}

/** The skill dealing the damage now, or null. */
export const hitSkill = (): number | null => current;
