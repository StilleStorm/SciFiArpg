/**
 * The reading pace of the footnote slip (DESIGN 9.3): a note has the slip to itself long enough to be read, what comes meanwhile
 * waits, and when more than `WAITING` wait, the oldest of them goes straight to the history. A long note (the finale's closing one)
 * does not wait for anything, sweeps away what does, and holds the slip until it is read; what comes meanwhile is all printed after it.
 * No DOM here: `ui/footnotes.ts` prints, a tween measures the time.
 */

/** A note longer than this (characters) is shown whole: the slip grows upward for it until the next note (only the finale's closing note is). */
export const LONG_NOTE = 200;
export const LONG_HOLD_MS = 12000;
const READ_MS = 1300;
const READ_PER_CHAR = 24;
export const WAITING = 2;
export const readTime = (chars: number): number => (chars > LONG_NOTE ? LONG_HOLD_MS : READ_MS + chars * READ_PER_CHAR);

export interface Note {
  n: number;
  text: string;
}

export interface NotePace {
  add(note: Note): void;
  reset(): void;
  readonly waiting: number;
}

/** `print` puts a note on the slip; `after` calls back when so many ms have passed and returns its cancel. */
export function createPace(print: (note: Note) => void, after: (ms: number, done: () => void) => () => void): NotePace {
  let queue: Note[] = [];
  let cancel: (() => void) | null = null;
  let long = false;

  const show = (note: Note): void => {
    long = note.text.length > LONG_NOTE;
    print(note);
    cancel = after(readTime(note.text.length), () => {
      cancel = null;
      const next = queue.shift();
      if (next) show(next);
    });
  };

  return {
    add(note) {
      if (cancel && note.text.length <= LONG_NOTE) {
        queue.push(note);
        if (!long && queue.length > WAITING) queue.shift();
        return;
      }
      cancel?.();
      queue = [];
      show(note);
    },
    reset() {
      cancel?.();
      cancel = null;
      queue = [];
    },
    get waiting() {
      return queue.length;
    },
  };
}
