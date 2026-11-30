import { describe, expect, it } from 'vitest';
import { recoilDir } from './bindings';

describe('recoilDir (the hero recoils away from the last striker)', () => {
  it('points from the foe to the struck figure, as a unit vector', () => {
    const [ux, uy] = recoilDir(10, 0, { x: 0, y: 0 });
    expect(ux).toBeCloseTo(1);
    expect(uy).toBeCloseTo(0);
    const [vx, vy] = recoilDir(0, 0, { x: 3, y: 4 });
    expect(vx).toBeCloseTo(-0.6);
    expect(vy).toBeCloseTo(-0.8);
  });
  it('gives no direction without a foe, on top of the figure or from too far', () => {
    expect(recoilDir(0, 0, null)).toEqual([0, 0]);
    expect(recoilDir(0, 0, { x: 0.5, y: 0 })).toEqual([0, 0]);
    expect(recoilDir(0, 0, { x: 5000, y: 0 })).toEqual([0, 0]);
  });
});
