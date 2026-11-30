/**
 * Q2 bug hunt (progression): reputacja past the last level. gainXp (progression/xp.ts:30-44) stops levelling at MAX_LEVEL but keeps
 * the remainder in `xp`; the HUD (ui/hud.ts:148) and the Karta osobowa then print "<rest>/<xpToNext(40)>" for a level that never
 * comes, until the next load zeroes it (progression/persist.ts:61).
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRun } from '../world/run';
import { MAX_LEVEL, gainXp, xpToNext } from './xp';

describe('Q2 reputacja at the last level', () => {
  it.fails('Q2-108 reaching MAX_LEVEL leaves no reputacja towards a level that does not exist', () => {
    const s = createRun(1, { heroId: 'pralka' });
    s.player.level = MAX_LEVEL - 1;
    s.player.xp = 0;
    const gained = gainXp(s, createBus(), xpToNext(MAX_LEVEL - 1) + 400);
    expect(gained).toBe(1);
    expect(s.player.level).toBe(MAX_LEVEL);
    expect(s.player.xp).toBe(0); // actual: the remainder (>= 400)
  });
});
