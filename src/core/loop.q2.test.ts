/** Q2 bug hunt: the loop's timers. `it.fails` = a defect still present (fails on its own assertion). */
import { describe, expect, it } from 'vitest';
import { createTimers } from './loop';

describe('Q2 loop timers', () => {
  // Q2-204: update() collects every due timer before running any, so a timer cancelled by another one due in the same step
  // still fires. Latent: nothing calls loop.after today.
  it.fails('Q2-204 a timer cancelled by another timer due in the same step does not fire', () => {
    const t = createTimers();
    const hits: string[] = [];
    let cancelB = (): void => undefined;
    t.after(0.1, () => {
      hits.push('a');
      cancelB();
    });
    cancelB = t.after(0.1, () => hits.push('b'));
    t.update(0.2);
    expect(hits).toEqual(['a']); // actual: ['a', 'b']
  });
});
