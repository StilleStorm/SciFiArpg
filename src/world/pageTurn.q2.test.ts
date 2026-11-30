/**
 * Q2 bug hunt (world): what a page turn and the fixed step leave behind. Each `it.fails` is a defect still present; it fails on
 * its own assertion (checked by flipping it to `it`).
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { dist } from '../core/vec';
import { castSkill } from '../heroes/skills';
import { pushRing } from '../heroes/state';
import { CALM_SECONDS } from '../progression/queue';
import { createSim } from '../systems/step';
import { bindLaws, COOKIE_IDLE_S, onPageEntered } from './laws';
import { enterPage } from './pageTurn';
import { createRun, type RunState } from './run';

/** A quiet run page: nothing spawns, nobody near. */
function quiet(seed: number, lawId: 'ciasteczka' | 'parzystosc'): RunState {
  const s = createRun(seed, { lawId, pageCount: 5 });
  s.populate = false;
  s.enemies.length = 0;
  return s;
}

describe('Q2 page turn: the hero does not bring the last page along', () => {
  // Q2-201: the Pętla ring buffer (s.hero.ring) is not cleared by enterPage; within ~3 s of a turn Pętla rewinds to a spot of
  // the previous page, read in the new page's coordinates: next to the new page's exit corner (the old exit corner is the new
  // far corner 3 times in 5), or behind its gate barrier.
  it('Q2-201 Pętla cast right after a page turn stays on the path walked on the new page', () => {
    const bus = createBus();
    const s = createRun(11, { heroId: 'petlowiec', lawId: 'parzystosc', pageCount: 5 });
    s.populate = false;
    s.enemies.length = 0;
    s.time = 20;
    const exit0 = s.pages[0]?.exit;
    if (!exit0) throw new Error('page 0 has an exit');
    const inward = { x: exit0.x < 600 ? 60 : -60, y: exit0.y < 800 ? 60 : -60 };
    // the last 3 s of page 0: walking into its exit corner (heroStep samples every 0.1 s)
    for (let i = 0; i <= 30; i++) pushRing(s.hero.ring, { t: s.time - 3 + i * 0.1, x: exit0.x + inward.x, y: exit0.y + inward.y, hp: s.player.hp });
    enterPage(s, bus, 1);
    const entry = s.page.entry;
    // half a second on page 1, standing at its entry
    for (let i = 1; i <= 5; i++) pushRing(s.hero.ring, { t: s.time + i * 0.1, x: entry.x, y: entry.y, hp: s.player.hp });
    s.time += 0.5;
    expect(castSkill(s, bus, 2)).toBe(true); // pad 3 = Pętla
    expect(dist(s.player, entry)).toBeLessThan(200); // actual: ~1450 units away, at page 0's exit spot
  });
});

describe('Q2 page turn: Numer sprawy stays with its sheet', () => {
  // Q2-312: enterPage cleared the zones (the drawn number) but not `s.hero.numer`, so stepNumer handed the +35% to an enemy of
  // the new page standing near the old coordinates, with no marker drawn.
  it('Q2-312 the case number does not cross a page turn', () => {
    const bus = createBus();
    const s = quiet(15, 'parzystosc');
    s.hero.numer = { id: 9999, until: s.time + 10, handovers: 0, number: 1234, x: 600, y: 800 };
    enterPage(s, bus, 1);
    expect(s.hero.numer).toBe(null);
    expect(s.zones.some((z) => z.variant === 'numer')).toBe(false);
  });
});

describe('Q2 step: a sheet opened inside a step stops the rest of it', () => {
  /** heroes/layer.ts openUpdate, as the layer runs it on `update:ready`: the run is paused at once, the form is drawn. */
  function updateForm(s: RunState, bus: ReturnType<typeof createBus>): { open: boolean } {
    const form = { open: false };
    bus.on('update:ready', () => {
      form.open = true;
      s.status = 'paused';
    });
    s.hero.pendingLevels = 1;
    s.hero.calm = CALM_SECONDS; // the page has been quiet for 1.5 s: the queue opens the form on this step
    return form;
  }

  // Q2-202: heroStep opens the update form mid-step (status 'paused'), yet tickLaw and tickPageTurn still run in that step.
  it('Q2-202 the Ciasteczka banner does not open over the update form opened in the same step', () => {
    const bus = createBus();
    const s = quiet(12, 'ciasteczka');
    s.law.stillFor = COOKIE_IDLE_S - 0.001; // standing still for 30 s ends on this step
    const form = updateForm(s, bus);
    createSim(bus).step(s, 1 / 60);
    expect(form.open).toBe(true);
    expect(s.modal).toBe(null); // actual: 'cookies' (two sheets at once)
  });

  it('Q2-202 the page does not turn under the update form opened in the same step', () => {
    const bus = createBus();
    const s = quiet(13, 'parzystosc');
    const exit = s.page.exit;
    if (!exit) throw new Error('page 0 has an exit');
    s.player.x = exit.x + (exit.x < 600 ? 40 : -40); // the step the player walks into the folded corner
    s.player.y = exit.y + (exit.y < 800 ? 40 : -40);
    let turned = false;
    bus.on('page:turn', () => (turned = true));
    const form = updateForm(s, bus);
    createSim(bus).step(s, 1 / 60);
    expect(form.open).toBe(true);
    expect(turned).toBe(false); // actual: page:turn emitted while the form holds the run
  });
});

describe('Q2 laws: Wymagana aktualizacja on a ticket without elites', () => {
  // Q2-203: the update is offered by the first elite kill or on entering page index 2; the final ticket is one page (index 0)
  // with no elites (the Anomalia's bodies die as 'common', she as 'boss'), so the weapon stays at -50% for the whole finale.
  // The final ticket draws its clause from planet 1's pool, which holds this clause: about 1 finale in 3.
  it('Q2-203 the finale under Wymagana aktualizacja offers the update', () => {
    const bus = createBus();
    const s = createRun(14, { plan: { kind: 'final', planet: 0, priority: 'normalny', lawId: 'wymagana-aktualizacja' } });
    bindLaws(bus, () => s);
    onPageEntered(s, bus);
    for (const tier of ['common', 'common', 'boss'] as const) bus.emit('enemy:died', { id: 900, x: 600, y: 800, tier });
    expect(s.law.weaponNeedsUpdate).toBe(true);
    expect(s.law.updateOffered).toBe(true); // actual: false, never offered
  });
});
