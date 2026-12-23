import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { spawnWave } from '../enemies/spawn';
import { createRun, type RunState } from '../world/run';
import { APPEAL_FULL, appealOf, ECHO_R, INSTANCE_AT, instanceAnswer, instanceFor, instanceOf, instancePre, sentBack, tickInstance } from './instance';

const court = (streak: number): RunState => {
  const s = createRun(4, { heroId: 'pralka', plan: { kind: 'campaign', planet: 0, priority: 'normalny', lawId: 'czas-wsteczny' } });
  s.populate = false;
  s.enemies.length = 0;
  s.dispute = { streak, best: streak, until: s.time + 5, total: streak };
  return s;
};

describe('tok instancji', () => {
  it('climbs at its thresholds and falls one court at a time', () => {
    expect(INSTANCE_AT.map(instanceFor)).toEqual([1, 2, 3, 4, 5]);
    expect(instanceFor(2)).toBe(0);
    expect(instanceFor(400)).toBe(5);
    for (const at of INSTANCE_AT) expect(instanceFor(sentBack(at + 1))).toBe(Math.max(0, instanceFor(at) - 1));
    expect(sentBack(4)).toBe(0);
  });

  it('lends its numbers for the step only', () => {
    const s = court(8);
    const [speed, lo, hi] = [s.player.speed, s.player.stats.dmgMin, s.player.stats.dmgMax];
    const undo = instancePre(s);
    expect(s.player.speed).toBeGreaterThan(speed);
    expect(s.player.stats.dmgMin).toBeGreaterThan(lo);
    undo();
    expect([s.player.speed, s.player.stats.dmgMin, s.player.stats.dmgMax]).toEqual([speed, lo, hi]);
  });

  it('II is heard by the neighbours, IV gives racja back', () => {
    const s = court(12);
    const at = { x: s.player.x + 200, y: s.player.y };
    const [a, b, c] = spawnWave(s, 'urzadzenia', 3, at, { minRadius: 0, maxRadius: 60, pack: false });
    if (!a || !b || !c) throw new Error('no enemy');
    b.x = a.x + 90;
    b.y = a.y;
    c.x = a.x + ECHO_R + 300;
    s.player.hp = 1;
    instanceAnswer(s, createBus(), a, 20);
    expect(b.hp).toBeLessThan(b.hpMax);
    expect(c.hp).toBe(c.hpMax);
    expect(s.player.hp).toBeGreaterThan(1);
  });

  it('the clock of the row stands while nobody is near, and each change is announced once', () => {
    const s = court(5);
    if (s.dispute) s.dispute.appealAt = s.time; // no appeal in this test
    const bus = createBus();
    const seen: string[] = [];
    bus.on('instance:changed', (e) => seen.push(`${e.n}${e.up ? '+' : '-'}`));
    const until = s.dispute?.until ?? 0;
    tickInstance(s, bus, 0.5);
    tickInstance(s, bus, 0.5);
    expect(s.dispute?.until).toBe(until + 1);
    expect(spawnWave(s, 'urzadzenia', 1, { x: s.player.x + 160, y: s.player.y }, { minRadius: 0, maxRadius: 60, pack: false }).length).toBe(1);
    tickInstance(s, bus, 0.5);
    expect(s.dispute?.until).toBe(until + 1);
    s.time = until + 2;
    tickInstance(s, bus, 0.5);
    expect(instanceOf(s)).toBe(0);
    expect(seen).toEqual(['2+', '0-']);
    expect(s.dispute?.top).toBe(2);
  });

  it('each court won from the second on brings the other side in, fewer when the room is full, none during a narada', () => {
    expect([0, 1, 2, 3, 4, 5].map((n) => appealOf(n, 0))).toEqual([0, 0, 3, 4, 5, 6].map((heads, n) => ({ heads, elites: Math.max(0, n - 3) })));
    expect(appealOf(5, APPEAL_FULL)).toEqual({ heads: 0, elites: 0 });
    const s = court(5);
    const bus = createBus();
    let came = 0;
    bus.on('instance:appeal', (e) => (came += e.count));
    s.time = 100;
    if (s.dispute) s.dispute.until = 105;
    tickInstance(s, bus, 1 / 60);
    expect(came).toBeGreaterThan(0);
    expect(s.enemies.length).toBe(came);
    for (const e of s.enemies) expect(Math.hypot(e.x - s.player.x, e.y - s.player.y)).toBeGreaterThan(200);
    const before = came;
    if (s.dispute) s.dispute.streak = 8; // the next court right after: the gap holds the second appeal back
    tickInstance(s, bus, 1 / 60);
    expect(came).toBe(before);
  });
});
