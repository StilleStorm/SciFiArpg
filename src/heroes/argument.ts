/**
 * The pad a skill is fired from gives the argument its type (combat/dispute.ts PAD_TYPE): for the time of the cast every blow of the
 * skill argues in that type, whatever its own sheet says. A free cast (a repeat, a quirk) keeps the skill's own type.
 */
import type { DamageType } from '../combat/damage';
import type { SkillDef } from './defs';

let current: DamageType | null = null;

export function withArgument<T>(type: DamageType | null, fn: () => T): T {
  const outer = current;
  current = type;
  try {
    return fn();
  } finally {
    current = outer;
  }
}

/** The skill as it argues now. A paragraph that names a type of its own keeps it; `sheet` remembers the type the skill was written with. */
export const inArgument = (sk: SkillDef): SkillDef => (current === null || sk.patch?.type !== undefined || sk.type === current ? sk : { ...sk, type: current, sheet: sk.type });

/** The type a skill was written with: what its paragraphs are told apart by, whichever pad it is fired from. */
export const sheetOf = (sk: SkillDef): DamageType => sk.sheet ?? sk.type;
