/**
 * The easel set up over the page (see easel.ts). `#rysunki` in the address leaves the drawings to the browser, as they were before the
 * easel: the picture the easel is compared with (scripts/easel-diff.mjs). In a scripted browser the drawings stay laid out under the
 * canvas, unseen, so that a test can ask where a figure or a bubble stands; `#plotno` leaves that out too, as on a player's phone.
 */
import { asked } from '../../core/address';
import { setBoxSource } from '../boxes';
import type { Camera } from '../camera';
import type { Stage } from '../stage';
import { createEasel, type Easel } from './easel';

/** Device pixels per css px the figures are painted at, at most: on the densest phones more is not seen, only paid for. */
const DENSITY_MAX = 2.5;
/** A phone that does not keep up paints them a step coarser, down to the last of these. */
const COARSER = [2, 1.5];
/** Frames that are looked at together, and how many of them may come late (over two of the screen's 60ths) before the next step. */
export const LOOK_FRAMES = 240;
export const LATE_SHARE = 0.2;
const LATE_MS = 24;
/** A gap this long is not a slow frame: the app was away, or a page was being made. */
const AWAY_MS = 250;

/** Pure: watches how the frames come in and says when to paint coarser. `next(dtMs)` is true once per step. */
export function createPace(): { next(dtMs: number): boolean } {
  let n = 0;
  let late = 0;
  return {
    next(dtMs) {
      if (dtMs > AWAY_MS || dtMs <= 0) return false;
      n++;
      if (dtMs > LATE_MS) late++;
      if (n < LOOK_FRAMES) return false;
      const slow = late / n > LATE_SHARE;
      n = 0;
      late = 0;
      return slow;
    },
  };
}

export interface EaselSet {
  readonly easel: Easel;
  frame(): void;
  resize(): void;
}

export function setUpEasel(stage: Stage, camera: Camera): EaselSet | null {
  const root = document.documentElement;
  if (asked('rysunki')) return null;
  const measured = navigator.webdriver && !asked('plotno');
  let easel: Easel;
  try {
    easel = createEasel([stage.under, stage.world, stage.fx]);
  } catch {
    return null; // no canvas to be had: the browser shows the drawings itself
  }
  stage.svg.before(easel.el);
  root.dataset['easel'] = measured ? 'measured' : 'on';
  if (!measured) camera.idle = () => stage.svg.lastElementChild === stage.fx; // but for the old sheet of a page turn, which is laid over everything
  setBoxSource((n) => easel.boxOf(n));
  let density = Math.min(DENSITY_MAX, window.devicePixelRatio || 1);
  const resize = (): void => easel.resize(window.innerWidth, window.innerHeight, density);
  resize();
  const pace = createPace();
  let at = 0;
  // what the drawings take their colours from: the edition (day, night) and the ground of the place
  const inks = (): string => `${root.dataset['theme'] ?? ''}|${['--ground-day', '--shade-day', '--ts'].map((v) => root.style.getPropertyValue(v)).join('|')}`;
  let was = inks();
  new MutationObserver(() => {
    const now = inks();
    if (now === was) return; // the height of a footnote, say
    was = now;
    easel.restyle();
  }).observe(root, { attributes: true, attributeFilter: ['data-theme', 'style'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => easel.restyle());
  document.fonts.addEventListener('loadingdone', () => easel.restyle());
  return {
    easel,
    resize,
    frame() {
      const now = performance.now();
      if (!measured && pace.next(now - at)) {
        const next = COARSER.find((d) => d < density);
        if (next !== undefined) {
          density = next;
          resize();
        }
      }
      at = now;
      const v = camera.view;
      easel.paint({ x: v.x, y: v.y, k: v.k * easel.density });
    },
  };
}
