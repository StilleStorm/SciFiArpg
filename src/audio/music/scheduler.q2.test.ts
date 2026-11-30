/**
 * Q2 bug hunt (audio): the look-ahead scheduler after a short stall. scheduler.ts:42 only skips missed steps after a stall
 * longer than 0.5 s; a frame gap between the look-ahead (0.1 s) and 0.5 s (a GC pause, a page turn rebuilding the SVG,
 * a desktop window occluded for a moment) hands the engine steps whose time is already past. AudioBufferSourceNode.start(t)
 * with t < currentTime plays at once, so those notes come late and together (with the boss tempo, 0.26 s steps, two at once).
 */
import { describe, expect, it } from 'vitest';
import { createScheduler } from './scheduler';

describe('Q2 scheduler after a short stall', () => {
  it.fails('Q2-410 a 0.45 s frame gap schedules no step in the past', () => {
    const s = createScheduler();
    for (let now = 0; now <= 1; now += 0.025) s.run(now, () => 0.26, () => undefined);
    const now = 1 + 0.45; // the next frame comes 450 ms late
    const times: number[] = [];
    s.run(now, () => 0.26, (t) => times.push(t));
    expect(times.length).toBeGreaterThan(0); // setup: something is due
    for (const t of times) expect(t).toBeGreaterThanOrEqual(now - 1e-9); // actual: 1.30 (past by 0.15 s; 1.04 went out in the frame at 1.0)
  });
});
