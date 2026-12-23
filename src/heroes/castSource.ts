/**
 * Which skill or ultimate is being cast now, and in which argument: known for the time of the cast (the bus is synchronous), so that the
 * drawing of a `skill:fx` or of a blow (render/heroFx.ts) can be that skill's own without the events carrying more than they did.
 */
import type { DamageType } from '../combat/damage';

export interface CastSource {
  /** `SkillDef.id` or `UltimateDef.id`; '' for what a running ultimate does later. */
  id: string;
  type: DamageType;
}

let current: CastSource | null = null;

/** Run `fn` as the cast of `src`; a cast inside a cast (Juz to bylo) restores the outer one. */
export function withCastSource<T>(src: CastSource, fn: () => T): T {
  const outer = current;
  current = src;
  try {
    return fn();
  } finally {
    current = outer;
  }
}

/** The cast running now, or null. */
export const castSource = (): CastSource | null => current;
