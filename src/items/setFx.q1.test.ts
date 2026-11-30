/** Q1 bug hunt (2026-11-30): set effects that the existing tests only drive through synthetic events. */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRng } from '../core/rng';
import { createEnemy } from '../entities/factory';
import { castSkill } from '../heroes/skills';
import { heroStep } from '../heroes/system';
import type { HeroId } from '../heroes';
import { createRun, nextId, type RunState } from '../world/run';
import { equipItem, unequipSlot } from './inventory';
import { bindSetEffects } from './setFx';
import { makeSetPiece } from './setPieces';
import { hasEffect, piecesOf } from './sets';
import type { SetId } from './types';

function wearing(heroId: HeroId, set: SetId, n: number, seed = 7): RunState {
  const s = createRun(seed, { heroId });
  s.enemies.length = 0;
  for (let i = 0; i < n; i++) {
    const item = makeSetPiece(createRng(seed + i), set, 5, i as 0 | 1 | 2);
    if (!item) throw new Error('piece');
    item.number = i + 1;
    s.player.inventory.push(item);
    equipItem(s.player, item);
  }
  return s;
}

function tick(s: RunState, bus: ReturnType<typeof createBus>, seconds: number): void {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    s.time += 1 / 60;
    heroStep(s, bus, 1 / 60);
  }
}

describe('Q1 sets: Serwis three-piece effect in a real cast', () => {
  it('Pralka (Wirowanie, an instant aoe): a crit of the cast resets the podstawowa', () => {
    const s = wearing('pralka', 'serwis', 3);
    expect(hasEffect(s.player, 'krytyk-podstawowej')).toBe(true);
    const bus = createBus();
    bindSetEffects(bus, () => s);
    const e = createEnemy(nextId(s), s.player.x + 30, s.player.y, 1);
    e.hp = e.hpMax = 5000;
    s.enemies.push(e);
    s.player.stats.critChance = 1;
    s.time = 10;
    expect(castSkill(s, bus, 0)).toBe(true);
    expect(s.hero.cd[0]).toBe(0);
  });

  // Q1-40: «Serwis» (ITEMS 4.1 "a crit on the podstawowa resets its cooldown, cross-hero") never fires for a podstawowa whose
  // damage lands after the cast (Kartograf's Triangulacja projectile): setFx.ts compares the crit's time with the time of
  // `skill:cast`, which is emitted in the step the projectile is fired, before it can hit anything.
  it('Q1-40 Kartograf (Triangulacja, a projectile): a crit of the cast resets the podstawowa', () => {
    const s = wearing('kartograf', 'serwis', 3);
    const bus = createBus();
    bindSetEffects(bus, () => s);
    const e = createEnemy(nextId(s), s.player.x + 60, s.player.y, 1);
    e.hp = e.hpMax = 5000;
    s.enemies.push(e);
    s.player.stats.critChance = 1;
    let crits = 0;
    bus.on('enemy:hit', (ev) => {
      if (ev.crit) crits++;
    });
    s.time = 10;
    expect(castSkill(s, bus, 0, false, { kind: 'kierunek', dx: 1, dy: 0 })).toBe(true);
    tick(s, bus, 1);
    expect(crits).toBeGreaterThan(0); // the line did crit the enemy
    expect(s.hero.cd[0]).toBe(0); // fails: the cooldown kept running
  });
});

describe('Q1-40 Serwis counts only the podstawowa', () => {
  it('an auto-attack crit (no skill on the hit) in the cast\'s step does not reset the podstawowa', () => {
    const s = wearing('pralka', 'serwis', 3);
    const bus = createBus();
    bindSetEffects(bus, () => s);
    s.time = 10;
    s.hero.cd[0] = 5;
    bus.emit('enemy:hit', { id: 1, x: 0, y: 0, amount: 5, crit: true });
    bus.emit('skill:cast', { slot: 0, skill: 0, free: false });
    expect(s.hero.cd[0]).toBe(5);
  });
});

describe('Q1 sets: contract of the counts on equip/unequip', () => {
  it('unequipping a piece drops the three-piece effect, the two-piece speed and the count', () => {
    const s = wearing('pralka', 'ostatnia-mila', 3);
    expect(piecesOf(s.player, 'ostatnia-mila')).toBe(3);
    expect(s.player.gearSpeed).toBeCloseTo(1.08);
    unequipSlot(s.player, 'nakrycie');
    expect(piecesOf(s.player, 'ostatnia-mila')).toBe(2);
    expect(hasEffect(s.player, 'ruchliwosc')).toBe(false);
    unequipSlot(s.player, 'odziez');
    expect(piecesOf(s.player, 'ostatnia-mila')).toBe(1);
    expect(s.player.gearSpeed).toBeUndefined();
  });
});

describe('Q1 equip/unequip and racja', () => {
  // Q1-42: taking a racja piece off and putting it back on heals by the piece's racja every time (items/stats.ts
  // recomputeStats: a lower hpMax only clips hp, a higher one adds the whole difference to hp). The Załączniki sheet opens
  // mid-run (a boss fight included), so two taps per swap refill the racja bar for free.
  it('Q1-42 an unequip + re-equip round trip leaves the current racja where it was', () => {
    const s = wearing('pralka', 'ostatnia-mila', 3); // kamizelka: racja 12 and up
    const p = s.player;
    const vest = p.equipment.odziez;
    expect(vest).toBeDefined();
    if (!vest) return;
    p.hp = Math.round(p.hpMax / 2);
    const before = p.hp;
    for (let i = 0; i < 5; i++) {
      expect(unequipSlot(p, 'odziez')).toBe('ok');
      expect(equipItem(p, vest).outcome).toBe('ok');
    }
    expect(p.hp).toBe(before); // fails: hp grows by the vest's racja (and the set's) on every round trip
  });
});

describe('Q1 Serwis across runs', () => {
  // Q1-44: bindSetEffects is bound once at boot and keeps `resetAt` (run time of the last Serwis reset) in its closure.
  // Run time starts at 0 on every ticket, so after a reset at t = 250 in one run, `s.time - resetAt < 2` holds for the
  // first ~252 s of every later run: «Serwis» does nothing for most of the next ticket (setFx.ts:66, :76).
  it('Q1-44 a reset late in one run does not block resets in the next run', () => {
    let s = wearing('pralka', 'serwis', 3, 11);
    const bus = createBus();
    bindSetEffects(bus, () => s);
    const critCast = (): void => {
      bus.emit('enemy:hit', { id: 1, x: 0, y: 0, amount: 5, crit: true, skill: 0 });
      bus.emit('skill:cast', { slot: 0, skill: 0, free: false });
    };
    s.time = 250;
    s.hero.cd[0] = 5;
    critCast();
    expect(s.hero.cd[0]).toBe(0);
    s = wearing('pralka', 'serwis', 3, 12); // the next ticket: a new RunState, time from 0
    s.time = 10;
    s.hero.cd[0] = 5;
    critCast();
    expect(s.hero.cd[0]).toBe(0); // fails: 5, blocked until run time 252
  });
});
