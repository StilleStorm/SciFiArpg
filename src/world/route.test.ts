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
    const last = s.page.zones.find((z) => z.kind === 'route' && z.order === 2);
    const prop = s.page.obstacles.find((o) => !o.wall && o.colliders.length > 0 && last && o.x > last.x && o.x < last.x + last.w && o.y > last.y && o.y < last.y + last.h);
    const c = prop?.colliders[0];
    if (!c) throw new Error('no prop in the third room');
    const way = routeTo(s.page, a, { x: c.x, y: c.y }, 13);
    way.reduce((from, to) => {
      expect(clearWay(s.page, from, to, 13)).toBe(true);
      return to;
    }, a);
    const end = { ...(way[way.length - 1] ?? a) };
    expect(Math.hypot(end.x - c.x, end.y - c.y)).toBeLessThan(c.r + 120);
    const was = { ...end };
    resolveMove(s.page, end, 13);
    expect(Math.hypot(end.x - was.x, end.y - was.y)).toBeLessThan(1);
  });
  it('sets down in a room whoever leaps over a wall into the void', () => {
    const s = createRun(2, {});
    const p = { x: 2000, y: 200 };
    resolveMove(s.page, p, 13);
    expect(s.page.zones.some((z) => p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h)).toBe(true);
  });
});
