/**
 * The "plan strony" (LEVEL decision 5): a small ink thumbnail of the sheet in the HUD. Its rooms side by side, those
 * the hero has walked into in the colour of their floor, the hero as a dot, and the exit's folded corner once the hero came within
 * EXIT_SEEN_R of it (at once for a hero who reveals the page). No text, no tap. Shown only on pages that carry zones.
 * Built once per page; per frame only attributes change (the dot, a zone's fill, the corner's display).
 */
import { isOpen } from '../world/features';
import type { RunState } from '../world/run';
import { sheetOf } from './palette';
import { el } from './svg';

/** A zone of a generated page (world/pages.ts `Page.zones`, LEVEL decision 2). */
export interface PlanZone {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'route' | 'side';
  order: number;
}

/** The exit's corner appears on the plan once the hero has been this close to it (units). */
export const EXIT_SEEN_R = 500;
/** Css width of the thumbnail; the height follows the page's aspect. */
export const PLAN_CSS_W = 78;

/** The zones of `page` (world/pages.ts `Page.zones`), or none. */
export function zonesOf(page: Pick<RunState['page'], 'zones'>): readonly PlanZone[] {
  const z: readonly PlanZone[] = page.zones;
  // a generation-1 sheet carries one zone covering it (world/pages.ts): nothing to plan there
  return Array.isArray(z) && z.length > 1 ? z : [];
}

/** Mark the zone(s) holding (x, y) as visited; true when one was new. Pure but for `visited`. */
export function visitZones(zones: readonly PlanZone[], visited: Set<number>, x: number, y: number): boolean {
  let changed = false;
  for (const z of zones) {
    if (visited.has(z.id)) continue;
    if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h) {
      visited.add(z.id);
      changed = true;
    }
  }
  return changed;
}

/** Whether the exit has been seen from (x, y). Pure. */
export function exitSeen(exit: { x: number; y: number } | undefined | null, x: number, y: number, reveals: boolean): boolean {
  if (!exit) return false;
  return reveals || Math.hypot(exit.x - x, exit.y - y) <= EXIT_SEEN_R;
}

export interface PagePlan {
  readonly el: SVGSVGElement;
  frame(s: RunState): void;
  hide(): void;
}

export function createPagePlan(parent: HTMLElement): PagePlan {
  const svg = el('svg', { class: 'page-plan hidden', 'aria-hidden': 'true' });
  parent.append(svg);
  let page: RunState['page'] | null = null;
  let zones: readonly PlanZone[] = [];
  let visited = new Set<number>();
  let rects = new Map<number, SVGRectElement>();
  let dot: SVGCircleElement | null = null;
  let corner: SVGPathElement | null = null;
  let cornerShown = false;
  let dx = NaN;
  let dy = NaN;
  let hidden = true;

  const setHidden = (on: boolean): void => {
    if (on === hidden) return;
    hidden = on;
    svg.classList.toggle('hidden', on);
  };

  const build = (p: RunState['page']): void => {
    page = p;
    zones = zonesOf(p);
    visited = new Set();
    rects = new Map();
    cornerShown = false;
    dx = NaN;
    dy = NaN;
    svg.replaceChildren();
    dot = null;
    corner = null;
    if (zones.length === 0) return;
    const k = p.w / PLAN_CSS_W; // page units per css px
    const hCss = Math.round((p.h / k) * 10) / 10;
    svg.setAttribute('viewBox', `0 0 ${p.w} ${p.h}`);
    svg.setAttribute('width', String(PLAN_CSS_W));
    svg.setAttribute('height', String(hCss));
    svg.style.width = `${PLAN_CSS_W}px`;
    svg.style.height = `${hCss}px`;
    svg.append(el('rect', { x: k * 0.75, y: k * 0.75, width: p.w - 1.5 * k, height: p.h - 1.5 * k, class: 'plan-sheet', 'stroke-width': 1.5 * k }));
    const { hues } = sheetOf(p.location);
    for (const z of zones) {
      const r = el('rect', { x: z.x, y: z.y, width: z.w, height: z.h, class: 'plan-zone', 'stroke-width': 2 * k });
      r.style.setProperty('--room', hues[(z.id + p.index) % 4] ?? hues[0]); // the floor it has on the page (roomFloor.ts)
      rects.set(z.id, r);
      svg.append(r);
    }
    if (p.exit) {
      // the folded corner: a small triangle in the corner nearest the exit, like the dog-ear on the page
      const s = 17 * k;
      const ex = p.exit.x < p.w / 2 ? 0 : p.w;
      const ey = p.exit.y < p.h / 2 ? 0 : p.h;
      const fx = ex === 0 ? 1 : -1;
      const fy = ey === 0 ? 1 : -1;
      corner = el('path', {
        d: `M${ex + fx * s} ${ey}L${ex + fx * s} ${ey + fy * s}L${ex} ${ey + fy * s}Z`,
        class: 'plan-corner',
        'stroke-width': 1.2 * k,
      });
      corner.style.display = 'none';
      svg.append(corner);
    }
    dot = el('circle', { r: 4.6 * k, class: 'plan-dot', 'stroke-width': 1.8 * k });
    svg.append(dot);
  };

  return {
    el: svg,
    frame(s) {
      if (s.phase === 'base' || !isOpen(s, 'plan')) {
        setHidden(true);
        return;
      }
      if (s.page !== page) build(s.page);
      if (zones.length === 0 || !dot) {
        setHidden(true);
        return;
      }
      setHidden(false);
      const p = s.player;
      if (visitZones(zones, visited, p.x, p.y)) {
        for (const id of visited) {
          const r = rects.get(id);
          r?.classList.add('seen');
        }
      }
      const nx = Math.round(p.x / 30);
      const ny = Math.round(p.y / 30);
      if (nx !== dx || ny !== dy) {
        dx = nx;
        dy = ny;
        dot.setAttribute('cx', String(nx * 30));
        dot.setAttribute('cy', String(ny * 30));
      }
      if (!cornerShown && corner && exitSeen(s.page.exit, p.x, p.y, p.revealsPage)) {
        cornerShown = true;
        corner.style.display = '';
      }
    },
    hide() {
      setHidden(true);
    },
  };
}
