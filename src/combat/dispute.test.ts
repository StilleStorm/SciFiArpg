import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { claimsFor, FAMILY_IDS } from '../enemies/families';
import { makeEnemy } from '../enemies/make';
import type { Enemy } from '../entities/types';
import { castSkill, padType } from '../heroes/skills';
import { known, t } from '../i18n';
import { dodgeLeft, startDodge, tickDodge } from '../systems/dodge';
import { enemiesAttack, WINDUP_S } from '../systems/combat';
import { createRun, type RunState } from '../world/run';
import type { DamageType } from './damage';
import { ANSWERED_CD, disputeOf, PAD_TYPE, RIPOSTE_RANGE, ripostable } from './dispute';

function scene(): { s: RunState; bus: ReturnType<typeof createBus> } {
  const s = createRun(3);
  s.enemies.length = 0;
  s.page.obstacles.length = 0;
  s.modal = null;
  s.player.x = 600;
  s.player.y = 800;
  return { s, bus: createBus() };
}
function foe(s: RunState, dx: number, type: DamageType, key = 'enemies.claim.urzadzenia.warranty'): Enemy {
  const e = makeEnemy(900 + s.enemies.length, 600 + dx, 800, 5, 'urzadzenia');
  e.claim = { textKey: key, type };
  e.hp = e.hpMax = 1000;
  s.enemies.push(e);
  return e;
}

describe('the dispute', () => {
  it('a pad answers the nearest standing claim of its own type, and only that', () => {
    const { s, bus } = scene();
    const near = foe(s, 60, 'regulaminowy');
    const own = foe(s, 120, 'mechaniczny');
    const log: { id: number; streak: number }[] = [];
    bus.on('dispute:answer', (e) => log.push(e));
    expect(ripostable(s, 0)).toBe(own);
    expect(castSkill(s, bus, 0)).toBe(true);
    expect(log.map((e) => e.id)).toEqual([own.id]);
    expect(own.claim?.struck).toBe(true);
    expect(near.claim?.struck).toBeFalsy();
    expect(own.hpMax - own.hp).toBeGreaterThan(300);
    expect(s.hero.cd[s.hero.pads[0]]).toBe(ANSWERED_CD); // an answer gives the pad back almost at once
  });

  it('a claim out of earshot is not answered, and the pad beside the point ends the row and waits its cooldown', () => {
    const { s, bus } = scene();
    foe(s, RIPOSTE_RANGE + 60, 'mechaniczny');
    foe(s, 60, 'regulaminowy');
    disputeOf(s).streak = 4;
    disputeOf(s).until = s.time + 5;
    let missed = 0;
    bus.on('dispute:miss', () => missed++);
    castSkill(s, bus, 0);
    expect(missed).toBe(1);
    expect(disputeOf(s).streak).toBe(0);
    expect(s.hero.cd[s.hero.pads[0]]).toBeGreaterThan(ANSWERED_CD);
  });

  it('three pads, three types', () => {
    const { s } = scene();
    expect(([0, 1, 2] as const).map((i) => padType(s, i))).toEqual([...PAD_TYPE]);
  });

  it('every claim has a written answer, short enough for its balloon', () => {
    for (const family of FAMILY_IDS) {
      for (const tier of [1, 2, 3, 4]) {
        for (const c of claimsFor(family, tier)) {
          const reply = c.key.replace('.claim.', '.reply.');
          expect(known(reply), reply).toBe(true);
          expect(t(reply).length, reply).toBeLessThanOrEqual(64);
        }
      }
    }
  });
});

describe('the wind-up and the dodge', () => {
  it('a raised blow falls after the wind-up, and misses who has left', () => {
    const { s, bus } = scene();
    const e = foe(s, 50, 'mechaniczny');
    e.attackTimer = 0;
    e.stats.pewnoscSiebie = 1e6;
    const hp = s.player.hp;
    enemiesAttack(s, bus, 0.01);
    expect(e.windup).toBeCloseTo(WINDUP_S, 6);
    expect(s.player.hp).toBe(hp);
    s.player.x -= 200;
    enemiesAttack(s, bus, WINDUP_S + 0.01);
    expect(s.player.hp).toBe(hp);
    s.player.x += 200;
    e.attackTimer = 0;
    enemiesAttack(s, bus, 0.01);
    enemiesAttack(s, bus, WINDUP_S + 0.01);
    expect(s.player.hp).toBeLessThan(hp);
  });

  it('a dodge moves the hero, makes the blow miss, and then waits', () => {
    const { s, bus } = scene();
    const e = foe(s, 50, 'mechaniczny');
    e.stats.pewnoscSiebie = 1e6;
    const hp = s.player.hp;
    e.windup = 0.01;
    let dodged = 0;
    bus.on('player:dodged', () => dodged++);
    s.player.facing = -1;
    expect(startDodge(s, bus)).toBe(true);
    enemiesAttack(s, bus, 0.02);
    expect(s.player.hp).toBe(hp);
    expect(dodged).toBe(1);
    const x = s.player.x;
    for (let i = 0; i < 20; i++) tickDodge(s, 1 / 60);
    expect(Math.abs(s.player.x - x)).toBeGreaterThan(80);
    expect(dodgeLeft(s)).toBeGreaterThan(0);
    expect(startDodge(s, bus)).toBe(false);
  });
});
