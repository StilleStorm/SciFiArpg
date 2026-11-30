/**
 * Q2 bug hunt (death): a lethal blow in the 2.8 s after the boss fell. world/pageTurn.ts sets `victoryAt` on `boss:died` and
 * files the win (`run:ended 'ukonczono'`) only when the run clock reaches it; heroes/layer.ts turns a death into a 6 s Zgłoszenie
 * form with the run paused (the clock stops), then emits `run:ended 'zgloszenie'`: the planet (or the finale's case) is not closed.
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRun } from '../world/run';
import { applyDamage } from './combat';

function blowAfter(victory: boolean): { died: boolean; hp: number } {
  const bus = createBus();
  const s = createRun(3, { heroId: 'pralka' });
  if (victory) s.victoryAt = s.time + 2.8; // what bindRunEvents does on boss:died
  let died = false;
  bus.on('player:died', () => (died = true));
  applyDamage(s, bus, s.player, s.player.hp + 50, false, undefined, false); // an add's blow or a projectile still in flight
  return { died, hp: s.player.hp };
}

describe('Q2 death after the boss fell', () => {
  // Q2-101: nothing in applyDamage / killPlayer (systems/combat.ts:57-100) looks at victoryAt, so the player can still die in
  // the victory window and a Zgłoszenie outcome files the won ticket as lost.
  it('Q2-101 a lethal blow after the boss fell does not kill the player', () => {
    const r = blowAfter(true);
    expect(r.died).toBe(false); // was true before the fix
    expect(r.hp).toBeGreaterThan(0);
  });

  it('contract: before the boss fell the same blow kills', () => {
    expect(blowAfter(false).died).toBe(true);
  });
});
