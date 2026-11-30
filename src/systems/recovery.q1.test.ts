/** Q1 bug hunt: potwierdzenia auto-use against blows that do not land now. */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import '../heroes/registry'; // the hero modules load first, as in the game (quirk.ts <-> systems/combat.ts is a cycle)
import { bindPetl } from '../heroes/petlowiec/quirk';
import { petlState } from '../heroes/petlowiec/state';
import { createRun } from '../world/run';
import { applyDamage } from './combat';
import { AUTO_FLOOR, useHeld } from './recovery';

describe('Q1 recovery', () => {
  // Q1-22: under the Pętlowiec's Opóźnienie a blow is given back at once (quirk.ts player:hit listener) and only a share is
  // paid later, never fatally; but onPlayerBlow (systems/combat.ts:67) has already auto-used a held slip for it.
  it('Q1-22 a blow Opóźnienie defers does not burn a held potwierdzenie', () => {
    const bus = createBus();
    const s = createRun(4, { heroId: 'petlowiec' });
    s.enemies.length = 0;
    bindPetl(bus, s);
    petlState(s).delay = { until: s.time + 5, delay: 2, share: 0.5, toEnemy: false, type: 'mechaniczny' };
    const p = s.player;
    p.potwierdzenia = 1;
    p.hp = Math.round(p.hpMax * 0.2);
    applyDamage(s, bus, p, Math.round(p.hpMax * 0.1), false, 'mechaniczny');
    expect(p.hp).toBeGreaterThanOrEqual(p.hpMax * AUTO_FLOOR); // the blow was booked, not taken
    expect(p.potwierdzenia ?? 0).toBe(1);
  });

  it('a slip is not used outside the run phase or while the run is paused (contract)', () => {
    const bus = createBus();
    const s = createRun(4);
    s.player.potwierdzenia = 2;
    s.player.hp = 10;
    s.status = 'paused';
    expect(useHeld(s, bus)).toBe(false);
    s.status = 'running';
    s.phase = 'base';
    expect(useHeld(s, bus)).toBe(false);
    expect(s.player.potwierdzenia).toBe(2);
  });
});
