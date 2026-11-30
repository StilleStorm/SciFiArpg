import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { LEVEL_PAGE_H, LEVEL_PAGE_W, ROUTE_MAX, ROUTE_MIN, SIDE_MAX, SIDE_MIN } from '../balance/level';
import { generatePage, generateRunPages, PAGE_H, PAGE_W, type Corner } from './pages';
import { flood, inSight, reached, reachedNear, zoneReach } from './zones';
import type { LocationType } from './campaign';

const LOCATION_TYPES_FOR_TEST: LocationType[] = ['przedmiescie', 'magazyn', 'serwerownia', 'biuro', 'miasto', 'centrum', 'archiwum', 'jaskinia', 'rownina', 'wyzyna'];
const corners: (Corner | null)[] = [null, 'tl', 'tr', 'bl', 'br'];

describe('generation-2 pages (zones on a route)', () => {
  it('every layout kind: exit and every zone reachable for 200 seeds, 4-6 route zones, 1-2 side zones, exit out of sight', () => {
    const types: (LocationType | undefined)[] = [undefined, ...LOCATION_TYPES_FOR_TEST];
    let worst = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const location = types[seed % types.length];
      const entryCorner = corners[seed % corners.length] ?? null;
      const t0 = performance.now();
      const p = generatePage(createRng(seed), { index: 1, count: 4, entryCorner, ...(location ? { location } : {}) });
      worst = Math.max(worst, performance.now() - t0);
      expect(p.gen).toBe(2);
      expect(p.w).toBe(LEVEL_PAGE_W);
      expect(p.h).toBe(LEVEL_PAGE_H);
      const route = p.zones.filter((z) => z.kind === 'route');
      const sides = p.zones.filter((z) => z.kind === 'side');
      expect(route.length).toBeGreaterThanOrEqual(ROUTE_MIN);
      expect(route.length).toBeLessThanOrEqual(ROUTE_MAX);
      expect(sides.length).toBeGreaterThanOrEqual(SIDE_MIN);
      expect(sides.length).toBeLessThanOrEqual(SIDE_MAX);
      expect(route.map((z) => z.order)).toEqual(route.map((_, i) => i));
      const first = route[0];
      expect(first && first.x <= p.entry.x && p.entry.x <= first.x + first.w && first.y <= p.entry.y && p.entry.y <= first.y + first.h).toBe(true);
      const exit = p.exit;
      expect(exit).not.toBeNull();
      if (!exit) continue;
      const lastZ = route[route.length - 1];
      expect(lastZ && lastZ.x <= exit.x && exit.x <= lastZ.x + lastZ.w && lastZ.y <= exit.y && exit.y <= lastZ.y + lastZ.h).toBe(true);
      const cs = p.obstacles.flatMap((o) => o.colliders);
      const f = flood(cs, p.w, p.h, p.inset, p.entry);
      expect(reachedNear(f, exit, 90), `seed ${seed} exit`).toBe(true);
      for (const z of p.zones) expect(zoneReach(f, z), `seed ${seed} zone ${z.id}`).toBeGreaterThan(0.25);
      // the walls hold: a cell no zone uses is not reached
      const cw = p.w / 3;
      const ch = p.h / 4;
      for (let c = 0; c < 3; c++)
        for (let rr = 0; rr < 4; rr++) {
          if (p.zones.some((z) => z.x === c * cw && z.y === rr * ch)) continue;
          expect(zoneReach(f, { id: -1, x: c * cw + 60, y: rr * ch + 60, w: cw - 120, h: ch - 120, kind: 'side', order: 0 }), `seed ${seed} sealed ${c},${rr}`).toBe(0);
        }
      expect(inSight(cs, p.entry, exit), `seed ${seed} sight`).toBe(false);
      for (const c of p.content ?? []) expect(reached(f, c), `seed ${seed} content ${c.kind}`).toBe(true);
    }
    console.log(`worst page generation ${worst.toFixed(1)} ms`);
    expect(worst).toBeLessThan(120); // ~30 ms on a quiet core; the bound is loose for a shared test runner
  });

  it('is deterministic: same seed and plan, same page', () => {
    const plan = { index: 2, count: 5, entryCorner: 'bl' as const, location: 'biuro' as LocationType };
    expect(generatePage(createRng(77), plan)).toEqual(generatePage(createRng(77), plan));
    expect(generateRunPages(createRng(5), 5, ['magazyn', 'serwerownia'])).toEqual(generateRunPages(createRng(5), 5, ['magazyn', 'serwerownia']));
  });

  it('the boss page stays a 1200x1600 generation-1 sheet with one zone', () => {
    const pages = generateRunPages(createRng(3), 4);
    const boss = pages[3];
    expect(boss?.gen).toBe(1);
    expect(boss?.w).toBe(PAGE_W);
    expect(boss?.h).toBe(PAGE_H);
    expect(boss?.zones).toEqual([{ id: 0, x: 0, y: 0, w: PAGE_W, h: PAGE_H, kind: 'route', order: 0 }]);
    expect(pages.slice(0, 3).every((p) => p.gen === 2)).toBe(true);
  });

  it('a generation-1 page can still be asked for', () => {
    const p = generatePage(createRng(9), { index: 1, count: 4, entryCorner: 'tl', gen: 1 });
    expect(p.gen).toBe(1);
    expect(p.w).toBe(PAGE_W);
  });
});
