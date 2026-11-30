/**
 * Q2 bug hunt (input gating): DESIGN 2 "Keys do nothing while a sheet, card or form has focus except Esc". A law banner
 * (Ciasteczka, Wymagana aktualizacja, kod odbioru) sets `s.modal` and holds the clock, but the input stays on and the run
 * stays 'running', so 1 / F / the Potwierdzenie note reach useHeld, which checks status, phase and hp but not the modal.
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRun } from '../world/run';
import { useHeld } from './recovery';

describe('Q2 potwierdzenie under a law banner', () => {
  it.fails('Q2-406 the held potwierdzenie is not used while a banner holds the run', () => {
    const bus = createBus();
    const s = createRun(11);
    s.phase = 'run';
    s.status = 'running';
    s.player.hp = Math.round(s.player.hpMax / 2);
    s.player.potwierdzenia = 1;
    s.modal = 'cookies'; // the banner is up; the step holds (systems/step.ts: if (s.modal) return)
    expect(useHeld(s, bus)).toBe(false); // actual: true, racja healed and the slip spent under the banner
    expect(s.player.potwierdzenia).toBe(1);
  });
});
