import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { movePlayer } from '../systems/movement';
import { resolveMove } from './pages';
import { clearWay, routeTo } from './route';
import { createRun } from './run';

describe('the way round things', () => {
  it.each([1, 2, 3, 5, 8, 13])('walks from the entry to the exit on one click (seed %i)', (seed) => {
    const s = createRun(seed, {});
    s.enemies.length = 0;
    const exit = s.page.exit;
    if (!exit) throw new Error('no exit');
    const bus = createBus();
    s.player.target = { x: exit.x, y: exit.y };
    for (let i = 0; i < 60 * 60 && s.player.target; i++) movePlayer(s, bus, 1 / 60);
    expect(Math.hypot(s.player.x - exit.x, s.player.y - exit.y)).toBeLessThan(100);
  });
  it('is a straight line where nothing stands', () => {
    const s = createRun(5, {});
    s.page.obstacles = [];
    expect(routeTo(s.page, { x: 100, y: 100 }, { x: 900, y: 700 }, 13)).toEqual([{ x: 900, y: 700 }]);
  });
  it('has every leg clear of colliders, and a point inside one ends beside it', () => {
    const s = createRun(5, {});
    const a = { x: s.player.x, y: s.player.y };
    const c = s.page.obstacles.flatMap((o) => o.colliders).find((o) => Math.hypot(o.x - a.x, o.y - a.y) > 700);
    if (!c) throw new Error('no collider');
    const way = routeTo(s.page, a, { x: c.x, y: c.y }, 13);
    let at = a;
    for (const p of way.slice(1)) {
      expect(clearWay(s.page, way[0] === p ? a : at === a ? (way[0] ?? a) : at, p, 13)).toBe(true);
      at = p;
    }
    const end = { ...(way[way.length - 1] ?? a) };
    const was = { ...end };
    resolveMove(s.page, end, 13);
    expect(Math.hypot(end.x - was.x, end.y - was.y)).toBeLessThan(1);
  });
});
