import { describe, expect, it } from 'vitest';
import { createPace, LOOK_FRAMES } from './setup';

const run = (ms: (i: number) => number, frames = LOOK_FRAMES * 3): number => {
  const p = createPace();
  let steps = 0;
  for (let i = 0; i < frames; i++) if (p.next(ms(i))) steps++;
  return steps;
};

describe('a phone that does not keep up', () => {
  it('is painted for a step coarser at a time, and one that does is left alone', () => {
    expect(run(() => 16.7)).toBe(0);
    expect(run(() => 8.3)).toBe(0);
    expect(run((i) => (i % 10 === 0 ? 33 : 16.7))).toBe(0); // one late frame in ten is no reason
    expect(run(() => 33.4)).toBe(3);
  });
  it('does not take a return from the background for a slow frame', () => {
    expect(run((i) => (i % 2 === 0 ? 5000 : 16.7))).toBe(0);
  });
});
