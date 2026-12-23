import { describe, expect, it } from 'vitest';
import { LONG_HOLD_MS, LONG_NOTE, WAITING, createPace, readTime } from './notePace';

/** A slip with a clock turned by hand. */
function slip() {
  const printed: number[] = [];
  let now = 0;
  let due: { at: number; done: () => void } | null = null;
  const pace = createPace(
    (x) => printed.push(x.n),
    (ms, done) => {
      const mine = { at: now + ms, done };
      due = mine;
      return () => {
        if (due === mine) due = null;
      };
    },
  );
  let n = 0;
  return {
    printed,
    pace,
    say: (text = 'x'.repeat(50)) => pace.add({ n: ++n, text }),
    wait(ms: number) {
      const end = now + ms;
      while (due && due.at <= end) {
        const d = due;
        due = null;
        now = d.at;
        d.done();
      }
      now = end;
    },
  };
}

describe('the pace of the footnotes', () => {
  it('prints a lone note at once', () => {
    const s = slip();
    s.say();
    expect(s.printed).toEqual([1]);
    s.wait(60000);
    s.say();
    expect(s.printed).toEqual([1, 2]);
  });
  it('gives each its time to be read, and lets the oldest that wait go to the history', () => {
    const s = slip();
    for (let i = 0; i < 6; i++) s.say();
    expect(s.printed).toEqual([1]);
    expect(s.pace.waiting).toBe(WAITING);
    s.wait(readTime(50) - 1);
    expect(s.printed).toEqual([1]);
    s.wait(1);
    expect(s.printed).toEqual([1, 5]);
    s.wait(readTime(50));
    expect(s.printed).toEqual([1, 5, 6]);
  });
  it('a long note waits for nothing and nothing said during it is lost', () => {
    const s = slip();
    s.say();
    s.say();
    s.say('x'.repeat(LONG_NOTE + 1));
    expect(s.printed).toEqual([1, 3]);
    for (let i = 0; i < 4; i++) s.say();
    s.wait(LONG_HOLD_MS - 1);
    expect(s.printed).toEqual([1, 3]);
    s.wait(60000);
    expect(s.printed).toEqual([1, 3, 4, 5, 6, 7]);
  });
  it('a new slip starts empty', () => {
    const s = slip();
    s.say();
    s.say();
    s.pace.reset();
    s.wait(60000);
    expect(s.printed).toEqual([1]);
    s.say();
    expect(s.printed).toEqual([1, 3]);
  });
});
