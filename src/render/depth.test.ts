import { describe, expect, it } from 'vitest';
import { depthKey, depthMoves } from './view';

function apply(keys: number[], moves: [number, number][]): number[] {
  const out = [...keys];
  for (const [from, to] of moves) {
    const [k] = out.splice(from, 1);
    if (k !== undefined) out.splice(to, 0, k);
  }
  return out;
}

describe('depth order of figures', () => {
  it('leaves an ordered layer alone', () => {
    expect(depthMoves([10, 20, 20.5, 30], [], 4, 1.5)).toEqual([]);
  });
  it('does not swap neighbours within the slack', () => {
    expect(depthMoves([20, 19, 30], [], 4, 1.5)).toEqual([]);
  });
  it('moves a figure that walked behind its neighbours up the layer', () => {
    const keys = [10, 20, 30, 5];
    expect(apply(keys, depthMoves(keys, [], 4, 1.5))).toEqual([5, 10, 20, 30]);
  });
  it('moves at most `max` nodes per check and never a fixed one', () => {
    const keys = [50, 40, 30, 20, 10, 0];
    expect(depthMoves(keys, [], 2, 1.5)).toHaveLength(2);
    expect(depthMoves([50, 10], [false, true], 4, 1.5)).toEqual([]);
  });
  it('ranks a speaking figure above every silent one', () => {
    expect(depthKey(0, 30, 1)).toBeGreaterThan(depthKey(5000, 60, 0));
  });
});
