/** Q1 bug hunt (2026-11-30): the finale (return ticket) as the player meets it. */
import { describe, expect, it } from 'vitest';
import { answerSpor } from '../../combat/spor';
import { createBus } from '../../core/events';
import { ilvlFor } from '../../items/level';
import { createSim } from '../../systems/step';
import { bindLoot } from '../../systems/loot';
import { CAMPAIGN_LAST } from '../../world/campaign';
import { finaleCampaign, finalePlan } from '../../world/finale';
import { bindRunEvents } from '../../world/pageTurn';
import { createRun } from '../../world/run';
import { finaleInfo, skipTo } from './core';
import './register';
import { finaleOf } from './state';

function finale(seed = 7) {
  const s = createRun(seed, { heroId: 'konsultant', plan: finalePlan(seed, 'normalny') });
  s.campaign = finaleCampaign(CAMPAIGN_LAST);
  s.player.hp = s.player.hpMax = 1e7;
  const bus = createBus();
  const ended: string[] = [];
  bus.on('run:ended', (e) => ended.push(e.outcome));
  bindLoot(bus, () => s);
  bindRunEvents(bus, () => s);
  const sim = createSim(bus);
  const step = (n = 1): void => {
    for (let i = 0; i < n; i++) sim.step(s, 1 / 60);
  };
  step();
  return { s, bus, step, ended };
}

describe('Q1 finale', () => {
  it('contract: the case closes once; run:ended ukonczono exactly once, 2.8 s after the stamp', () => {
    const c = finale();
    expect(skipTo(c.s, c.bus, 'end')).toBe(true);
    c.step(60 * 2);
    expect(c.ended).toEqual([]);
    c.step(60 * 2);
    expect(c.ended).toEqual(['ukonczono']);
    c.step(60 * 3);
    expect(c.ended).toEqual(['ukonczono']);
  });

  it('contract: a right reply in each stage is counted once in `correct`', () => {
    const c = finale();
    const answerRight = (): void => {
      const sp = c.s.spor;
      expect(sp?.prompt).toBeTruthy();
      if (sp?.prompt) expect(answerSpor(c.s, c.bus, sp.prompt.correct)).toBe('right');
    };
    c.step(60 * 2); // phase 1 posts after 1.5 s
    answerRight();
    c.step(10);
    expect(finaleInfo(c.s)?.correct).toBe(1);
    c.step(60 * 6); // the window runs out: not counted again
    expect(finaleInfo(c.s)?.correct).toBe(1);
    skipTo(c.s, c.bus, 'face');
    c.step(60 * 5); // the face posts after 4.5 s
    answerRight();
    c.step(10);
    expect(finaleInfo(c.s)?.correct).toBe(2);
    expect(finaleOf(c.s)?.stage).toBe('face');
  });

  // Q1-43: the final ticket's plan is `planet: 0` (world/finale.ts:46 finalePlan), so `dropLevel` (systems/loot.ts:76) rolls the
  // case-closing unique at a planet-1 item level (ilvl 1 + boss 2 + priority = ~3) for a hero who just beat a body scaled as a
  // planet-after-the-last boss (finaleScale). The reward of the whole campaign is a level-3 item; the planet-9 boss drops ilvl 40.
  it('Q1-43 the unique that closes the case has at least the item level of the last planet\'s boss drop', () => {
    const c = finale();
    skipTo(c.s, c.bus, 'end');
    const unique = c.s.pickups.map((k) => k.item).find((i) => i?.tier === 'unikatowy');
    expect(unique).toBeDefined();
    const lastBoss = ilvlFor({ planet: CAMPAIGN_LAST - 1, priority: 'normalny', pageIndex: 0, pageCount: 1, boss: true });
    expect(unique?.level ?? 0).toBeGreaterThanOrEqual(lastBoss); // fails: 3 vs 40
  });
});
