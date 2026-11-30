/** Q1 contracts: what the fixed step does and does not do, and when the deferred update may open. */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { canOpenUpdate } from '../progression/queue';
import { createRun } from '../world/run';
import { createSim } from './step';

describe('Q1 step gating (contract)', () => {
  it('a paused, modal or turning run is not stepped: the clock holds', () => {
    const sim = createSim(createBus());
    const s = createRun(2);
    for (const hold of [() => (s.status = 'paused'), () => (s.modal = 'cookies'), () => (s.turning = true)]) {
      s.status = 'running';
      s.modal = null;
      s.turning = false;
      hold();
      const t0 = s.time;
      sim.step(s, 1 / 60);
      expect(s.time).toBe(t0);
    }
    s.status = 'running';
    s.modal = null;
    s.turning = false;
    sim.step(s, 1 / 60);
    expect(s.time).toBeCloseTo(1 / 60);
  });

  it('the base page has no clock and no spawns', () => {
    const sim = createSim(createBus());
    const s = createRun(2, { phase: 'base', pageCount: 5 });
    for (let i = 0; i < 120; i++) sim.step(s, 1 / 60);
    expect(s.time).toBe(0);
    expect(s.enemies).toHaveLength(0);
  });
});

describe('Q1 update queue gate (contract)', () => {
  it('never opens over a sheet, a law form, a turning page, or after the boss fell', () => {
    const s = createRun(3);
    s.enemies.length = 0;
    s.hero.pendingLevels = 1;
    expect(canOpenUpdate(s, false)).toBe(true);
    expect(canOpenUpdate(s, true)).toBe(false);
    s.modal = 'code';
    expect(canOpenUpdate(s, false)).toBe(false);
    s.modal = null;
    s.turning = true;
    expect(canOpenUpdate(s, false)).toBe(false);
    s.turning = false;
    s.victoryAt = 5;
    expect(canOpenUpdate(s, false)).toBe(false);
    s.victoryAt = null;
    s.status = 'paused';
    expect(canOpenUpdate(s, false)).toBe(false);
  });
});
