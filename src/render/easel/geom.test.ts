import { describe, expect, it } from 'vitest';
import { addBox, mul, noBox, parseTransform, pathBox, SAME, type Mat } from './geom';

const at = (m: Mat | null, x: number, y: number): [number, number] => {
  const k = m ?? SAME;
  return [k[0] * x + k[2] * y + k[4], k[1] * x + k[3] * y + k[5]].map((v) => Math.round(v * 1000) / 1000 + 0) as [number, number];
};

describe('the transforms of a drawing', () => {
  it('reads what the figures are moved with', () => {
    expect(parseTransform(null)).toBeNull();
    expect(parseTransform('')).toBeNull();
    expect(at(parseTransform('translate(3 -4)'), 1, 1)).toEqual([4, -3]);
    expect(at(parseTransform('translate(10 20) scale(-1 1)'), 5, 5)).toEqual([5, 25]);
    expect(at(parseTransform('scale(2)'), 3, 4)).toEqual([6, 8]);
    expect(at(parseTransform('rotate(90)'), 1, 0)).toEqual([0, 1]);
    expect(at(parseTransform('rotate(90 10 10)'), 10, 0)).toEqual([20, 10]);
    expect(at(parseTransform('matrix(1,0,0,1,5e0,-.5)'), 0, 0)).toEqual([5, -0.5]);
  });
  it('puts one inside the other in the order they are written', () => {
    const m = parseTransform('translate(100 0) rotate(90) scale(2)');
    expect(at(m, 1, 0)).toEqual([100, 2]);
    expect(at(mul([1, 0, 0, 1, 7, 0], m ?? SAME), 1, 0)).toEqual([107, 2]);
  });
});

describe('the box of path data', () => {
  it('follows lines, relative and absolute, and what comes after a close', () => {
    expect(pathBox('M1 2L5 9')).toEqual({ x0: 1, y0: 2, x1: 5, y1: 9 });
    expect(pathBox('M10 10h5v-4H2z l-1 -1')).toEqual({ x0: 2, y0: 6, x1: 15, y1: 10 });
    expect(pathBox('m2 2 3 0 0 3')).toEqual({ x0: 2, y0: 2, x1: 5, y1: 5 });
    expect(pathBox('M-5.5-5.5L5.5 5.5')).toEqual({ x0: -5.5, y0: -5.5, x1: 5.5, y1: 5.5 });
  });
  it('takes the bulge of an arc, however its flags are written', () => {
    for (const d of ['M-10 0a10 10 0 1 0 20 0a10 10 0 1 0 -20 0Z', 'M-10 0a10 10 0 1020 0a10 10 0 10-20 0Z']) {
      const b = pathBox(d);
      expect(b.x0).toBeCloseTo(-10, 0);
      expect(b.x1).toBeCloseTo(10, 0);
      expect(b.y0).toBeLessThan(-9.5);
      expect(b.y1).toBeGreaterThan(9.5);
    }
  });
  it('never comes out smaller than a curve', () => {
    expect(pathBox('M0 0Q5 10 10 0')).toEqual({ x0: 0, y0: 0, x1: 10, y1: 10 });
    expect(pathBox('M0 0C0 -8 10 -8 10 0')).toEqual({ x0: 0, y0: -8, x1: 10, y1: 0 });
  });
  it('is seen through a transform, grown by the pen', () => {
    const to = noBox();
    addBox(to, pathBox('M0 0L10 0'), [0, 1, -1, 0, 0, 0], 1);
    expect(to).toEqual({ x0: -1, y0: -1, x1: 1, y1: 11 });
  });
});
