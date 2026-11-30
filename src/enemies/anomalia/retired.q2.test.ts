/** Q2 bug hunt, combat area (2026-11-30): the Anomalia's struck bodies as kills (reports/S2-Q2-combat.md, Q2-306). */
import { describe, expect, it } from 'vitest';
import { createBus } from '../../core/events';
import { CAMPAIGN_LAST } from '../../world/campaign';
import { finaleCampaign, finalePlan } from '../../world/finale';
import { bindLaws } from '../../world/laws';
import { createRun } from '../../world/run';
import { createSim } from '../../systems/step';
import { skipTo } from './core';
import './register';
import { isRetired } from './state';

function finale(seed = 7) {
  const s = createRun(seed, { heroId: 'konsultant', plan: finalePlan(seed, 'normalny') });
  s.campaign = finaleCampaign(CAMPAIGN_LAST);
  const bus = createBus();
  const retired: number[] = [];
  bus.on('enemy:died', (e) => {
    if (isRetired(s, e.id)) retired.push(e.id);
  });
  s.player.hp = s.player.hpMax = 1e7;
  return { s, bus, retired, start: (): void => createSim(bus).step(s, 1 / 60) }; // the first step puts the Anomalia on the page
}

describe('Q2 finale: a body the Anomalia leaves is not a kill', () => {
  it('contract: going to the face retires the earlier bodies with an enemy:died each', () => {
    const c = finale();
    c.start();
    expect(skipTo(c.s, c.bus, 'face')).toBe(true);
    expect(c.retired.length).toBeGreaterThan(0);
  });

  // Q2-306: enemies/anomalia/bodies.ts:76-82 `swapBody` emits `enemy:died` (tier common) for the body it strikes. Only
  // systems/loot.ts:266 checks `isRetired`. Every other listener pays it as a kill: heroes/layer.ts:112-128 (gwiazdki mod, the
  // Konsultant's buff gwiazdki, life on kill, an appeal drop roll, 10 xp), world/laws.ts:496-506 (Opłata serwisowa fee),
  // world/quests.ts:328-331 (a kill for a side ticket), narration/asystent.ts:173 (first-kill note). Shown here with the fee law
  // (the layer needs the DOM): the fee is taken for a body nobody killed.
  it.fails('Q2-306 a retired body costs no Opłata serwisowa fee', () => {
    const c = finale();
    bindLaws(c.bus, () => c.s);
    c.s.law.killCost = 1;
    c.s.player.gwiazdki = 10;
    c.start();
    expect(skipTo(c.s, c.bus, 'face')).toBe(true);
    expect(c.retired.length).toBeGreaterThan(0); // setup
    expect(c.s.player.gwiazdki).toBe(10); // fails: 10 - retired bodies
  });
});
