import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { ripLine } from './tear';

describe('ripLine', () => {
  it('runs through the middle, from end to end, and is jagged on both sides', () => {
    const line = ripLine(createRng(3), 100, 50, 0, 60);
    expect(line[0]?.y).toBeCloseTo(-10);
    expect(line[line.length - 1]?.y).toBeCloseTo(110);
    expect(line.some((p) => p.x > 101)).toBe(true);
    expect(line.some((p) => p.x < 99)).toBe(true);
    expect(line.every((p) => Math.abs(p.x - 100) <= 5)).toBe(true);
  });
  it('is the same for the same seed', () => {
    expect(ripLine(createRng(9), 0, 0, 0.4, 40)).toEqual(ripLine(createRng(9), 0, 0, 0.4, 40));
  });
});
