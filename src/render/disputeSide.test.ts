import { describe, expect, it } from 'vitest';
import { balloonCost } from './dispute';

const box = { x0: 0, y0: 0, x1: 300, y1: 150 };
const at = (x: number, y: number, arguing = false) => ({ x, y, r: 26, arguing });

describe('the side a riposte is written on', () => {
  it('costs nothing over an empty floor and more with every figure it hides', () => {
    expect(balloonCost(box, 0, [])).toBe(0);
    expect(balloonCost(box, 0, [at(900, 900)])).toBe(0);
    const one = balloonCost(box, 0, [at(150, 100)]);
    expect(one).toBeGreaterThan(0);
    expect(balloonCost(box, 0, [at(150, 100), at(60, 80)])).toBe(one * 2);
  });
  it('a standing claim weighs more, and hiding three figures is worse than leaning a little over the hero', () => {
    expect(balloonCost(box, 0, [at(150, 160, true)])).toBeGreaterThan(balloonCost(box, 0, [at(150, 160)]));
    expect(balloonCost(box, 0, [at(50, 100), at(150, 100), at(250, 100)])).toBeGreaterThan(balloonCost(box, 40, []));
  });
});
