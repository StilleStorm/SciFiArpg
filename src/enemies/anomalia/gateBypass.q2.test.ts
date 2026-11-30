/** Q2 bug hunt, combat area (2026-11-30): a blow multiplied after the Anomalia's gate (reports/S2-Q2-combat.md, Q2-303). */
import { describe, expect, it } from 'vitest';
import { createBus } from '../../core/events';
import { applyDamage } from '../../systems/combat';
import { createSim } from '../../systems/step';
import { CAMPAIGN_LAST } from '../../world/campaign';
import { finaleCampaign, finalePlan } from '../../world/finale';
import { createRun } from '../../world/run';
import './register';
import { finaleOf } from './state';

function finale(passive8: boolean, seed = 7) {
  const s = createRun(seed, { heroId: 'kartograf', plan: finalePlan(seed, 'normalny') });
  s.campaign = finaleCampaign(CAMPAIGN_LAST);
  s.player.hp = s.player.hpMax = 1e7;
  if (passive8) s.hero.upgrades['passive8'] = 1; // Odległość w linii prostej: +1% per 10 units, at most +20%
  const bus = createBus();
  const bossDied: number[] = [];
  bus.on('boss:died', (e) => bossDied.push(e.id));
  createSim(bus).step(s, 1 / 60); // the first step puts the Anomalia on the page
  const f = finaleOf(s);
  const body = s.enemies.find((e) => e.id === f?.currentId);
  if (!body) throw new Error('no body');
  // he stands 300 away (the +20% of passive 8), the body has 11 racja left, a blow of 50 comes in
  s.player.x = body.x - 300;
  s.player.y = body.y;
  body.hp = 11;
  applyDamage(s, bus, body, 50, false, 'mechaniczny');
  return { s, body, bossDied };
}

describe('Q2 finale: no blow ends a stage of the Anomalia', () => {
  it('contract: without passive 8 the gate holds the body at 1 racja', () => {
    const c = finale(false);
    expect(c.body.hp).toBe(1);
    expect(c.s.enemies).toContain(c.body);
    expect(c.bossDied).toEqual([]);
  });

  // Q2-303: systems/combat.ts:59-63 applies the hero's `dealtMul` (Kartograf passive 8, heroes/kartograf/quirk.ts:21-25) AFTER
  // `modifyDamage`, whose last act is the Anomalia's gate (enemies/anomalia/gate.ts:35 clamps the blow to hp - 1). 10 x 1.2 = 12 >= 11:
  // the phase-1 form dies to a blow, `killEnemy` emits `boss:died` (every body is a boss), world/pageTurn.ts:197 sets victoryAt and the
  // ticket is filed 'ukonczono' 2.8 s later with the case never closed (no face, no phase 3, no closing stamp or unique).
  it('Q2-303 Kartograf\'s distance bonus does not carry a blow past the gate', () => {
    const c = finale(true);
    expect(c.s.enemies).toContain(c.body); // was struck by the blow before the fix
    expect(c.bossDied).toEqual([]);
  });
});
