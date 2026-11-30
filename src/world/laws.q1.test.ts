/**
 * Q1: root cause of the Known limit "a 40 s test-hook advance paused the run at ~34 s game time".
 * Under the Ciasteczka clause a player standing still for COOKIE_IDLE_S (30 s) after the banner gets it again
 * (designed, DESIGN laws); the open banner holds the step (systems/step.ts: `if (s.modal) return`), so a still
 * hook advance stops the clock 30 s after the first answer. Contract, not a defect.
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createSim } from '../systems/step';
import { answerCookies, COOKIE_IDLE_S } from './laws';
import { createRun } from './run';

describe('Q1 Ciasteczka idle re-ask (contract, the 34 s hold)', () => {
  it('a still player is asked again COOKIE_IDLE_S after the answer and the clock holds there', () => {
    const bus = createBus();
    const sim = createSim(bus);
    const s = createRun(31, { lawId: 'ciasteczka' });
    s.enemies.length = 0;
    s.hero.pendingLevels = 0;
    // let the page settle so the banner opens as on entry
    for (let i = 0; i < 30 && s.modal !== 'cookies'; i++) sim.step(s, 1 / 60);
    if (s.modal === 'cookies') answerCookies(s, bus, 'minimal');
    const stillFrom = s.time - s.law.stillFor; // stillFor counts from the last ask (or the start, standing)
    s.player.target = null;
    for (let i = 0; i < 40 * 60; i++) {
      s.enemies.length = 0;
      sim.step(s, 1 / 60);
    }
    expect(s.modal).toBe('cookies');
    expect(s.time).toBeGreaterThan(stillFrom + COOKIE_IDLE_S - 0.1);
    expect(s.time).toBeLessThan(stillFrom + COOKIE_IDLE_S + 0.5);
  });

  it('smoke 6e seeds 30-34: only seed 33 (Kartograf) carries the Ciasteczka clause', () => {
    const laws = [30, 31, 32, 33, 34].map((seed) => createRun(seed).law.cookies);
    expect(laws).toEqual([false, false, false, true, false]);
  });
});
