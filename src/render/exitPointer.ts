/**
 * The way out: while nothing disputes the hero's case and the folded corner is off the screen, a red arrow stands at the edge of the
 * screen in its direction. While a gate shuts the corner the arrow leads to what opens the gate and says so with a small mark
 * (a folder, a title). It steps aside for the pads and the notes like any other print, and leaves when a phenomenon comes near.
 */
import { type WayKind, wayOn } from '../world/gate';
import { alongRoute, routeTo } from '../world/route';
import type { RunState } from '../world/run';
import { type Camera, freeViewRect, keepOutBlocks } from './camera';
import { avoidBoxes } from './keepOut';
import { el, n2 } from './svg';

/** No arrow with a phenomenon nearer than this (world units): first the argument, then the road. */
export const CALM_DIST = 360;
const R = 24;
/** How far along the road the arrow looks (world units), and a distance surely off any screen. */
const LOOK_AHEAD = 260;
const FAR = 4000;
/** The corner counts as on the screen this far past its edge. */
const SEEN = 70;

/** The mark by the arrow: what it leads to when that is not the way out itself. */
const MARKS: Record<WayKind, string> = {
  exit: '',
  teczka: 'M-7 6V-6H-2L0 -3.5H7V6ZM-7 -1H7',
  elite: 'M-7 6H7V3H-7ZM-7 1L-6 -6L-2.5 -2L0 -7L2.5 -2L6 -6L7 1Z',
};

/** The arrow's place on the edge of `view`, or null when `at` is on the screen. Pure. */
export function pointerAt(view: { x0: number; y0: number; x1: number; y1: number }, at: { x: number; y: number }, margin = R + 14): { x: number; y: number; deg: number } | null {
  // the fold is large: a part of it on the screen is enough
  if (at.x > view.x0 - SEEN && at.x < view.x1 + SEEN && at.y > view.y0 - SEEN && at.y < view.y1 + SEEN) return null;
  const cx = (view.x0 + view.x1) / 2;
  const cy = (view.y0 + view.y1) / 2;
  const dx = at.x - cx;
  const dy = at.y - cy;
  const hw = Math.max(1, (view.x1 - view.x0) / 2 - margin);
  const hh = Math.max(1, (view.y1 - view.y0) / 2 - margin);
  const k = Math.min(hw / Math.max(1e-6, Math.abs(dx)), hh / Math.max(1e-6, Math.abs(dy)), 1);
  return { x: cx + dx * k, y: cy + dy * k, deg: (Math.atan2(dy, dx) * 180) / Math.PI };
}

export function createExitPointer(layer: () => SVGGElement, camera: Camera): { frame(s: RunState): void } {
  let g: SVGGElement | null = null;
  let arrow: SVGGElement | null = null;
  let badge: SVGGElement | null = null;
  let mark: SVGPathElement | null = null;
  let kind: WayKind = 'exit';
  let on = false;
  let page: object | null = null;
  let asked = 0;
  let ahead = { x: 0, y: 0 };
  const show = (v: boolean): void => {
    if (v === on) return;
    on = v;
    if (g) g.style.opacity = v ? '1' : '0';
  };
  return {
    frame(s) {
      const exit = wayOn(s);
      const p = s.player;
      if (s.phase !== 'run' || !exit || s.turning || s.enemies.some((e) => Math.hypot(e.x - p.x, e.y - p.y) < CALM_DIST)) {
        show(false);
        return;
      }
      const view = freeViewRect(camera);
      const seen = pointerAt(view, exit) === null;
      // the arrow shows the road, not the bird's way: through the doors, a good step ahead (thought over twice a second)
      if (!seen && (s.page !== page || exit.kind !== kind || Math.abs(s.time - asked) > 0.5)) {
        page = s.page;
        asked = s.time;
        ahead = alongRoute(p, routeTo(s.page, p, exit, p.r), LOOK_AHEAD);
      }
      const k = FAR / Math.max(1, Math.hypot(ahead.x - p.x, ahead.y - p.y));
      const at = seen ? null : pointerAt(view, { x: p.x + (ahead.x - p.x) * k, y: p.y + (ahead.y - p.y) * k });
      if (!at) {
        show(false);
        return;
      }
      if (!g || !arrow) {
        arrow = el('g', {}, [el('path', { d: 'M-14 0H10M1 -10L13 0L1 10', class: 'exit-pointer-arrow' })]);
        mark = el('path', { d: '', class: 'exit-pointer-sign' });
        badge = el('g', { class: 'exit-pointer-badge', transform: `translate(${R - 5} ${-R + 5})` }, [el('circle', { r: 14 }), mark]);
        g = el('g', { class: 'exit-pointer' }, [el('circle', { r: R }), arrow, badge]);
        kind = 'exit';
        badge.style.display = 'none';
      }
      if (exit.kind !== kind) {
        kind = exit.kind;
        mark?.setAttribute('d', MARKS[kind]);
        if (badge) badge.style.display = kind === 'exit' ? 'none' : '';
      }
      const l = layer();
      if (g.parentNode !== l) l.append(g);
      const box = { x0: at.x - R - 4, y0: at.y - R - 4, x1: at.x + R + 4, y1: at.y + R + 4 };
      const [dx, dy] = avoidBoxes(box, freeViewRect(camera), keepOutBlocks(camera, 4));
      g.setAttribute('transform', `translate(${n2(at.x + dx)} ${n2(at.y + dy)})`);
      arrow.setAttribute('transform', `rotate(${Math.round(at.deg)})`);
      show(true);
    },
  };
}
