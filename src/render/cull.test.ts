import { describe, expect, it } from 'vitest';
import { boxOutsideView, CULL_MARGIN, outsideView } from './view';
import { bucketBoxes, visibleIn } from './staticCull';
import { viewRect } from './camera';

const view = { x0: 1000, y0: 1000, x1: 1390, y1: 1844 };

describe('culling', () => {
  it('a point is outside only beyond the view + margin', () => {
    expect(outsideView(1200, 1200, view)).toBe(false);
    expect(outsideView(1000 - CULL_MARGIN + 1, 1200, view)).toBe(false);
    expect(outsideView(1000 - CULL_MARGIN - 1, 1200, view)).toBe(true);
    expect(outsideView(1200, 1844 + CULL_MARGIN + 5, view)).toBe(true);
  });

  it('a box is outside only when wholly beyond the margin', () => {
    expect(boxOutsideView({ x0: 600, y0: 1100, x1: 850, y1: 1200 }, view)).toBe(false);
    expect(boxOutsideView({ x0: 500, y0: 1100, x1: 790, y1: 1200 }, view)).toBe(true);
  });

  it('the static grid returns what lies in the cells the view touches', () => {
    const items = [
      { item: 'near', box: { x0: 1100, y0: 1100, x1: 1150, y1: 1150 } },
      { item: 'far', box: { x0: 2200, y0: 2800, x1: 2300, y1: 2900 } },
      { item: 'wide', box: { x0: 0, y0: 1300, x1: 900, y1: 1320 } },
    ];
    const grid = bucketBoxes(items, 2400, 3000);
    const seen = visibleIn(grid, view);
    expect(seen.has('near')).toBe(true);
    expect(seen.has('wide')).toBe(true);
    expect(seen.has('far')).toBe(false);
  });
});

describe('camera bounds on a 2400 x 3000 page', () => {
  const page = { w: 2400, h: 3000 };
  it('portrait scrolls over the whole page and stops at its edges', () => {
    const mid = viewRect(1200, 1500, 390, 844, page);
    expect(mid.x0).toBeCloseTo(1005);
    expect(mid.y0).toBeCloseTo(1078);
    const far = viewRect(5000, 5000, 390, 844, page);
    expect(far.x1).toBeLessThanOrEqual(2400 + 60 + 0.01);
    expect(far.y1).toBeLessThanOrEqual(3000 + 60 + 0.01);
    expect(far.x1).toBeGreaterThan(2400);
    const near = viewRect(-500, -500, 390, 844, page);
    expect(near.x0).toBeGreaterThanOrEqual(-60);
    expect(near.y0).toBeGreaterThanOrEqual(-60);
  });
  it('landscape no longer shows the whole width: it scrolls sideways', () => {
    const left = viewRect(0, 1500, 1125, 520, page);
    const right = viewRect(2400, 1500, 1125, 520, page);
    expect(right.x0 - left.x0).toBeGreaterThan(1200);
    expect(right.x1).toBeGreaterThan(2400);
    expect(viewRect(1200, 5000, 1125, 520, page).y1).toBeLessThanOrEqual(3000 + 150 + 0.01);
  });
});
