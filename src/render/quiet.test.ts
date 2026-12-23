import { afterEach, describe, expect, it } from 'vitest';
import { overlaps } from './keepOut';
import { coverCost, quietSpot, setFloor, settle } from './quiet';

const free = { x0: 0, y0: 0, x1: 600, y1: 400 };
const box = (at: { x: number; y: number }, w: number, h: number) => ({ x0: at.x - w / 2, y0: at.y - h / 2, x1: at.x + w / 2, y1: at.y + h / 2 });

describe('room to speak', () => {
  afterEach(() => setFloor(null));
  it('stays where it was asked to when nothing is there', () => {
    expect(quietSpot(300, 200, 100, 30, { free, blocks: [], taken: [] })).toMatchObject({ x: 300, y: 200 });
  });
  it('steps off the reply, never under the furniture, and stays inside the page', () => {
    const reply = { x0: 200, y0: 140, x1: 400, y1: 260, weight: 4 };
    const pad = { x0: 420, y0: 0, x1: 600, y1: 400 };
    const at = quietSpot(300, 200, 120, 40, { free, blocks: [pad], taken: [reply] });
    const b = box(at, 120, 40);
    expect(overlaps(b, reply)).toBe(false);
    expect(overlaps(b, pad)).toBe(false);
    expect(b.x0).toBeGreaterThanOrEqual(0);
    expect(b.y1).toBeLessThanOrEqual(400);
  });
  it('covers the lighter thing when it must cover one', () => {
    const heavy = { x0: 0, y0: 0, x1: 600, y1: 200, weight: 4 };
    const light = { x0: 0, y0: 200, x1: 600, y1: 400, weight: 1 };
    expect(quietSpot(300, 60, 200, 60, { free, blocks: [], taken: [heavy, light] }).y).toBeGreaterThan(200);
    expect(coverCost({ x0: 0, y0: 0, x1: 10, y1: 10 }, [heavy])).toBeCloseTo(4);
  });
  it('without a floor, or with no room at all, a print lands where it was asked to', () => {
    expect(settle(5, 6, 100, 20)).toEqual({ x: 5, y: 6 });
    setFloor(() => ({ free, blocks: [free], taken: [] }));
    expect(settle(5, 6, 100, 20)).toEqual({ x: 5, y: 6 });
  });
});
