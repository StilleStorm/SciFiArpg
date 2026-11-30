import { describe, expect, it } from 'vitest';
import { EXIT_SEEN_R, exitSeen, visitZones, zonesOf, type PlanZone } from './pagePlan';
import type { RunState } from '../world/run';

const zones: PlanZone[] = [
  { id: 1, x: 0, y: 2400, w: 1200, h: 600, kind: 'route', order: 0 },
  { id: 2, x: 0, y: 1400, w: 1200, h: 1000, kind: 'route', order: 1 },
  { id: 3, x: 1200, y: 1400, w: 1200, h: 800, kind: 'side', order: 2 },
];

describe('plan strony', () => {
  it('marks a zone visited once, when the hero stands in it', () => {
    const seen = new Set<number>();
    expect(visitZones(zones, seen, 600, 2700)).toBe(true);
    expect([...seen]).toEqual([1]);
    expect(visitZones(zones, seen, 610, 2710)).toBe(false);
    expect(visitZones(zones, seen, 1800, 1500)).toBe(true);
    expect(seen.has(3)).toBe(true);
    expect(seen.has(2)).toBe(false);
  });
  it('the exit corner shows within the radius, or at once for a hero who reveals the page', () => {
    const exit = { x: 2300, y: 100 };
    expect(exitSeen(exit, 2300, 100 + EXIT_SEEN_R - 1, false)).toBe(true);
    expect(exitSeen(exit, 1200, 1500, false)).toBe(false);
    expect(exitSeen(exit, 1200, 1500, true)).toBe(true);
    expect(exitSeen(undefined, 0, 0, true)).toBe(false);
  });
  it('a page without zones has none', () => {
    expect(zonesOf({} as RunState['page'])).toEqual([]);
    expect(zonesOf({ zones } as unknown as RunState['page'])).toHaveLength(3);
    expect(zonesOf({ zones: zones.slice(0, 1) } as unknown as RunState['page'])).toEqual([]);
  });
});
