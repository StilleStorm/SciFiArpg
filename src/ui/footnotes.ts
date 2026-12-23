import { t } from '../i18n';
import { tween } from '../render/tween';
import { h } from './dom';
import { openPopup, type Popup } from './popup';

const VISIBLE = 3;
const HISTORY = 10;
/** A note longer than this (characters) is shown whole: the slip grows upward for it until the next note (only the finale's closing note is). */
export const LONG_NOTE = 200;
/**
 * How long a long note is alone on the slip (ms): notes printed meanwhile (the unique picked up after the finale's stamp) wait and
 * are printed after it, so the long one is read whole and last. They are in the history sheet at once.
 */
export const LONG_HOLD_MS = 12000;
/** A click this soon after the history opened is the tail of the tap that opened it. */
const OPEN_GUARD_MS = 350;

/** A note stays this long, and this much longer per character, ms. */
const REST_MS = 3500;
const REST_PER_CHAR = 55;

/**
 * The slip has a reading pace: a note has it to itself this long, and this much longer per character, before the next one is printed, ms.
 * What comes meanwhile waits; when more than `WAITING` wait, the oldest of them goes straight to the history. Before, six notes in ten
 * seconds of a first fight pushed one another off the slip unread.
 */
const READ_MS = 1300;
const READ_PER_CHAR = 24;
export const WAITING = 2;
export const readTime = (chars: number): number => READ_MS + chars * READ_PER_CHAR;

export interface Footnotes {
  el: HTMLElement;
  /** Add a footnote; returns its number (continuous within a run). */
  add(text: string): number;
  reset(): void;
  /** Close the history sheet if it is open. */
  closeHistory(): void;
  /** Open the last ten notes as a sheet (a tap on the slip). False when there is nothing to show. */
  openHistory(): boolean;
  /** The slip is on screen and covers client point (x, y): joystick mode routes its quick taps here (the slip lets pointers through). */
  hits(clientX: number, clientY: number): boolean;
  /** Strike out the last note (on the slip and in the history); false when there is none or it is already struck. */
  retract(): boolean;
  /** The most recent notes, oldest first; `struck` marks a retracted one. */
  recent(n?: number): { n: number; text: string; struck?: boolean }[];
  readonly count: number;
}

let instance: Footnotes | null = null;

/**
 * The bottom of the page: numbered notes, newest at the bottom, at most three visible, older ones slide off.
 * Tapping the area opens the last ten as a sheet. In joystick mode the slip lets pointers through to the stage (a thumb
 * that lands on it steers) and the quick tap reaches `openHistory` through the input instead (ui/landscape.css, main.ts).
 */
export function createFootnotes(root: HTMLElement): Footnotes {
  const el = h('div', 'foot paper');
  // the notes sit in their own box under the slip's short rule, so an older note pushed out of the top is clipped below the
  // rule and never shows through it (a line through a note would read as struck out)
  const list = h('div', 'fn-list');
  el.append(list);
  const log: { n: number; text: string; struck?: boolean }[] = [];
  let count = 0;
  let sheet: Popup | null = null;
  /** The last note is being read until this tween (render frames, no game state) lets the next one through; its cancel. */
  let held: (() => void) | null = null;
  /** The note being read is a long one (the finale's): nothing that waits for it is let go. */
  let long = false;
  const waiting: { n: number; text: string }[] = [];

  let rest: (() => void) | null = null;

  const line = (n: number, text: string, struck = false): HTMLElement => {
    const p = h('p', struck ? 'fn struck' : 'fn');
    p.append(h('sup', '', String(n)), document.createTextNode(text));
    return p;
  };

  /**
   * Only whole notes stay on the slip: an older one that no longer fits is taken off, never shown cut in half (the list is
   * bottom-aligned, so an overflowing note sticks out of its top edge). Measured once on the next frame, when the new
   * note is laid out; never per frame.
   */
  let pruneQueued = false;
  /**
   * A long note grows the slip above the band the pads stand on: the pads (portrait) are lifted by the excess, so the slip's top rule
   * and its first line never touch the pad labels while it is held (style.css `--note-h`, ui/landscape.css). Not needed while it is short.
   */
  const syncLift = (): void => {
    const root = document.documentElement;
    if (el.classList.contains('fn-long')) root.style.setProperty('--note-h', `${el.offsetHeight}px`);
    else root.style.removeProperty('--note-h');
  };
  const prune = (): void => {
    pruneQueued = false;
    syncLift();
    const top = list.getBoundingClientRect().top;
    while (list.children.length > 1 && (list.firstElementChild?.getBoundingClientRect().top ?? top) < top - 1) list.firstElementChild?.remove();
  };
  const queuePrune = (): void => {
    if (pruneQueued) return;
    pruneQueued = true;
    requestAnimationFrame(prune);
  };
  // a note can grow after it was printed: the serif arrives late on the first notes, a rotation narrows the slip
  document.fonts.addEventListener('loadingdone', queuePrune);
  window.addEventListener('resize', queuePrune);
  // the print size (settings) zooms the list and grows the slip: refit then too
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(queuePrune).observe(list);

  const show = (n: number, text: string): void => {
    const p = line(n, text);
    p.classList.add('fresh');
    p.addEventListener('animationend', queuePrune, { once: true }); // measured again once the note has settled
    long = text.length > LONG_NOTE;
    el.classList.toggle('fn-long', long);
    if (long) {
      list.replaceChildren(p); // alone, whole, and the last thing read
    } else {
      list.append(p);
      while (list.children.length > VISIBLE) list.firstElementChild?.remove();
    }
    held = tween(1, () => undefined, { delay: long ? LONG_HOLD_MS : readTime(text.length), done: next });
    queuePrune();
    // in landscape a read slip leaves the page (ui/poster.css): it stays as long as it takes to read
    el.classList.remove('rest');
    rest?.();
    rest = tween(1, () => undefined, { delay: REST_MS + text.length * REST_PER_CHAR, done: () => el.classList.toggle('rest', document.documentElement.dataset['orient'] === 'landscape') });
  };
  /** The note has been read: print the one that has waited longest. */
  function next(): void {
    held = null;
    const w = waiting.shift();
    if (w) show(w.n, w.text);
  }

  const fn: Footnotes = {
    el,
    add(text) {
      count++;
      log.push({ n: count, text });
      if (log.length > 60) log.shift();
      // one is being read: this waits its turn; it is in the history at once. A long one (the finale's) does not wait
      if (held === null || text.length > LONG_NOTE) {
        held?.();
        waiting.length = 0;
        show(count, text);
      } else {
        waiting.push({ n: count, text });
        if (!long && waiting.length > WAITING) waiting.shift();
      }
      return count;
    },
    reset() {
      count = 0;
      log.length = 0;
      list.replaceChildren();
      el.classList.remove('fn-long');
      syncLift();
      held?.();
      held = null;
      waiting.length = 0;
      sheet?.close();
    },
    closeHistory() {
      sheet?.close();
    },
    openHistory() {
      if (log.length === 0) return false;
      sheet?.close();
      const body = h('div', 'fn-history');
      for (const e of fn.recent()) body.append(line(e.n, e.text, e.struck === true));
      sheet = openPopup(root, { title: t('ui.notes.history'), className: 'pop-history', body: [body], tapToClose: true, onClose: () => (sheet = null) });
      // opened by a quick tap through the stage (joystick mode), the same tap's click lands on the sheet: it must not close it
      const openedAt = performance.now();
      sheet.el.addEventListener(
        'click',
        (ev) => {
          if (performance.now() - openedAt < OPEN_GUARD_MS) ev.stopImmediatePropagation();
        },
        { capture: true },
      );
      return true;
    },
    hits(x, y) {
      if (el.classList.contains('hidden') || log.length === 0) return false;
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    },
    retract() {
      // the last line that was printed; the ones that wait for it are not on the slip to be withdrawn
      const nodes = list.querySelectorAll('.fn');
      const shown = nodes[nodes.length - 1];
      const last = shown ? log.find((e) => String(e.n) === shown.querySelector('sup')?.textContent) : log[log.length - 1];
      if (!last || last.struck) return false;
      last.struck = true;
      shown?.classList.add('struck');
      return true;
    },
    recent(n = HISTORY) {
      return log.slice(-n);
    },
    get count() {
      return count;
    },
  };

  el.addEventListener('click', () => void fn.openHistory());

  root.append(el);
  instance = fn;
  return fn;
}

/** Add a footnote to the page that was created last. No-op before the UI exists. */
export function addFootnote(text: string): number {
  return instance?.add(text) ?? 0;
}
