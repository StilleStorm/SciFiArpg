import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRun } from '../world/run';
import { makeEnemy } from './make';
import { rtOf } from './runtime';
import { callTurns, servedAtOnce, TURNS, waitStep } from './turns';

function crowd(n: number) {
  const s = createRun(7);
  s.enemies = Array.from({ length: n }, (_, i) => {
    const e = makeEnemy(900 + i, s.player.x + 60 + i * 12, s.player.y, 40 + i, 'powiadomienia');
    e.mode = 'chase';
    return e;
  });
  return s;
}
const waiting = (s: ReturnType<typeof crowd>): number[] => s.enemies.filter((e) => rtOf(e).waits).map((e) => e.id);

describe('Kolejka: a crowd takes turns', () => {
  it('serves the nearest few; the rest wait, and somebody struck lets the next one in', () => {
    const s = crowd(9);
    const bus = createBus();
    callTurns(s, bus, () => false);
    expect(waiting(s)).toEqual([904, 905, 906, 907, 908]);
    s.enemies.splice(1, 1);
    callTurns(s, bus, () => false);
    expect(waiting(s)).toHaveLength(8 - servedAtOnce(s));
    expect(waiting(s)).not.toContain(904);
  });

  it('whoever is being served keeps the place unless another stands clearly closer', () => {
    const s = crowd(6);
    const bus = createBus();
    callTurns(s, bus, () => false);
    const next = s.enemies[4];
    const last = s.enemies[3];
    if (!next || !last) throw new Error('no crowd');
    next.x = last.x - TURNS.keep + 5;
    callTurns(s, bus, () => false);
    expect(waiting(s)).toContain(next.id);
    next.x = last.x - TURNS.keep - 5;
    callTurns(s, bus, () => false);
    expect(waiting(s)).not.toContain(next.id);
  });

  it('a boss, a shooter, a sleeper and whoever has not noticed the hero do not queue; the queue is remarked upon once', () => {
    const s = crowd(10);
    const bus = createBus();
    const notes: string[] = [];
    bus.on('footnote', (e) => notes.push(e.text));
    const [boss, shooter, idle, asleep] = s.enemies;
    if (!boss || !shooter || !idle || !asleep) throw new Error('no crowd');
    boss.boss = true;
    idle.mode = 'wander';
    rtOf(asleep).asleep = true;
    for (let i = 0; i < 3; i++) callTurns(s, bus, (e) => e === shooter);
    expect(servedAtOnce(s)).toBe(TURNS.served - 1);
    for (const e of [boss, shooter, idle, asleep]) expect(rtOf(e).waits).toBe(false);
    expect(waiting(s)).toHaveLength(3);
    expect(notes).toHaveLength(1);
  });

  it('the ring is as wide as the view: up to it, back out of it, or stand', () => {
    expect(waitStep(TURNS.rx * 1.5, 0)).toBe(1);
    expect(waitStep(TURNS.rx * 0.5, 0)).toBe(-1);
    expect(waitStep(0, TURNS.ry)).toBe(0);
  });
});
