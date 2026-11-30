/**
 * Q2 bug hunt (input): under "Nie przeszkadzać" a pad press that casts nothing still makes noise. bindLaws listens to the
 * pad events `skill:1..3` (laws.ts:480), which a pad / Q W E emit on every release, not to `skill:cast`, which only a cast emits.
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { aggroMul, bindLaws } from './laws';
import { createRun } from './run';

describe('Q2 noise clause and pad presses', () => {
  // Q2-403: the Załączniki sheet (I) pauses the run but leaves the input on, so Q W E still emit skill:N; castSkill refuses
  // (status paused), yet the clause marks the player loud for NOISE_S: aggro radius x2 for 4 s after the sheet closes, and the
  // "noise" law:trigger (footnote + crumple sound). The same happens for a press on a pad that is cooling down or silenced.
  it.fails('Q2-403 a pad press that casts nothing (run paused by the inventory) does not make noise', () => {
    const bus = createBus();
    const s = createRun(7, { lawId: 'nie-przeszkadzac' });
    expect(s.law.noiseAggroMul).toBe(2); // setup: the clause is on
    bindLaws(bus, () => s);
    s.status = 'paused'; // the inventory sheet holds the run (ui/inventory.ts open())
    const triggers: string[] = [];
    bus.on('law:trigger', (e) => triggers.push(e.kind));
    bus.emit('skill:1'); // keys.ts Q down/up -> pads.ts fire() -> skill:1; heroes/skills.ts castSkill returns false
    s.status = 'running';
    expect(aggroMul(s)).toBe(1); // actual: 2 (noisyUntil = time + 4)
    expect(triggers).not.toContain('noise');
  });
});
