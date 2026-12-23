import { describe, expect, it } from 'vitest';
import { overlaps } from '../render/keepOut';
import { patchShows, slipSpot, joinWindows } from './lesson';

describe('Pouczenie', () => {
  const view = { w: 844, h: 390 };
  const box = (s: { x: number; y: number }) => ({ x0: s.x, y0: s.y, x1: s.x + 350, y1: s.y + 150 });
  it('lies in the lower left corner when nothing is there', () => {
    expect(slipSpot(350, 150, view, [])).toEqual({ x: 14, y: 226 });
  });
  it('teaches the dodge on a blow whose red patch is not behind the hero', () => {
    const hero = { x: 500, y: 500 };
    expect(patchShows({ x: 505, y: 440 }, hero)).toBe(false);
    expect(patchShows({ x: 560, y: 470 }, hero)).toBe(true);
    expect(patchShows({ x: 500, y: 550 }, hero)).toBe(true);
  });
  it('keeps off the windows and the pad', () => {
    const hero = { x0: 300, y0: 180, x1: 420, y1: 330 };
    const pad = { x0: 740, y0: 270, x1: 844, y1: 390 };
    const at = box(slipSpot(350, 150, view, [hero, pad]));
    expect(overlaps(at, hero) || overlaps(at, pad)).toBe(false);
    expect(at.x0).toBeGreaterThanOrEqual(0);
    expect(at.x1).toBeLessThanOrEqual(view.w);
  });
});

describe('the windows of the held sheet', () => {
  const box = (x0: number, y0: number, x1: number, y1: number) => ({ x0, y0, x1, y1 });
  it('keeps windows that stand apart', () => {
    expect(joinWindows([box(0, 0, 10, 10), box(20, 0, 30, 10)])).toHaveLength(2);
  });
  it('makes one of windows that touch, also through a third', () => {
    expect(joinWindows([box(0, 0, 10, 10), box(18, 0, 30, 10), box(8, 2, 20, 8)])).toEqual([box(0, 0, 30, 10)]);
  });
});
