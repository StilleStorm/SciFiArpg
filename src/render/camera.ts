import { clamp, type Vec } from '../core/vec';
import { cssToWorld, screenLayout, type Box } from './keepOut';

/**
 * The view always shows at least MIN_VIEW_W wide and a minimum height that depends on the orientation (1 unit =
 * 1 css px at 390 px width). `preserveAspectRatio` is "slice", so the viewBox must have the window's aspect.
 * Portrait shows 390 wide and at least 700 tall (390 x 844 -> 390 x 844 units). Landscape (window wider than tall,
 * the same rule as `ui/layout.ts` `orientationOf`) shows at least 520 tall and the window's width at that scale
 * (844 x 390 -> about 1125 x 520 units), so the 1200-unit page fills the width and the figures read a third larger.
 */
export const MIN_VIEW_W = 350;
export const MIN_VIEW_H = 640;
export const MIN_VIEW_H_LANDSCAPE = 450;

/** World size of the view for a window of vw x vh css px: at least MIN_VIEW_W x the orientation's minimum height. */
export function viewSizeFor(vw: number, vh: number, least = 0, leastW = 0): { w: number; h: number } {
  const w = Math.max(1, vw);
  const h = Math.max(1, vh);
  const minH = Math.max(least, w > h ? MIN_VIEW_H_LANDSCAPE : MIN_VIEW_H);
  const k = Math.max(MIN_VIEW_W / w, minH / h, w > h ? leastW / w : 0);
  return { w: w * k, h: h * k };
}

let viewSize = { w: MIN_VIEW_W, h: MIN_VIEW_H };
/** css px per world unit right now (1 in portrait on a 390 px phone, 0.75 in landscape on the same phone). */
let zoom = 1;

/** How many css px one world unit covers at the moment (set by `camera.resize()`). */
export function viewZoom(): number {
  return zoom;
}

/**
 * A world-text size in units that reads at least `minPx` css px at the zoom now (landscape shows a unit as 0.75 px on a
 * phone): `units` when that is already enough, otherwise scaled up, in half units. Pure but for the zoom.
 */
export function readableUnits(units: number, minPx = 11): number {
  return Math.max(units, Math.ceil((minPx / zoom) * 2) / 2);
}

/** Set what `viewZoom()` reports (tests). */
export function setViewZoom(z: number): void {
  zoom = z > 0 ? z : 1;
}

/** The world size the camera shows right now (set by `camera.resize()`); used to place the entry wave. */
export function currentViewSize(): { w: number; h: number } {
  return viewSize;
}

/** Set the size `currentViewSize()` reports (`camera.resize()` does this from the window; tests call it directly). */
export function setViewSize(size: { w: number; h: number }): void {
  viewSize = size;
}
/** How much blank paper may show beyond the page edge. */
const OVERSCAN = 60;
/**
 * Landscape only: the pad column (or the left-handed mirror of it) covers the last ~150 css px beside the page edge, so the
 * view may slide that much further past the left and right edges and a corner exit or a gate can be brought out from under it.
 */
const OVERSCAN_SIDE_LANDSCAPE = 240;
/** Whether the pad column is on the left (the left-handed mirror, `.lefty` on #ui); read once per call, no layout. */
const padsLeft = (): boolean => typeof document !== 'undefined' && document.getElementById('ui')?.classList.contains('lefty') === true;
/** Landscape only: the footnote band covers the bottom of the view, so the page may slide this far up past its bottom edge. */
const OVERSCAN_BOTTOM_LANDSCAPE = 150;
/**
 * Landscape only: the HUD is a box in the top corner (~75 units tall at the landscape view height), so the page may slide this far
 * down past its top edge and an exit in a top corner of a 2400x3000 page of zones comes out from under it.
 */
const OVERSCAN_TOP_LANDSCAPE = 170;
/** Blank paper the ground sheet carries beyond the page on every side: more than any overscan below lets the view show. */
export const GROUND_MARGIN = 280;
/** Camera lag: bigger = snappier. */
const FOLLOW_RATE = 5;

export interface Camera {
  /** Center of the view in world units. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The page the view is clamped to (kept in step with the page shown). */
  readonly bounds: { w: number; h: number };
  /** The least height the view shows on this page (the base shows its whole street), 0 for the usual; the next `resize()` takes it. */
  least: number;
  /** The same for the width, landscape only. */
  leastW: number;
  /** Where the view comes to rest when the walk ends (game.ts leans it ahead meanwhile); null = where it is. */
  rest: Vec | null;
  resize(): void;
  /** The rectangle in world units the camera shows at its current centre, clamped to the page like `apply()`. */
  viewRect(): { x0: number; y0: number; x1: number; y1: number };
  follow(tx: number, ty: number, dtSec: number): void;
  snap(tx: number, ty: number): void;
  /** Write the view to the DOM. */
  apply(): void;
  screenToWorld(clientX: number, clientY: number): Vec;
  worldToScreen(x: number, y: number): Vec;
  /** The view as it was last applied: its corner in world units (set on whole device pixels) and css px per unit. */
  readonly view: { readonly x: number; readonly y: number; readonly k: number };
  /** While this says so the stage shows nothing of its own (the easel does), and moving its `viewBox` would only make the browser lay it out for nobody. */
  idle: () => boolean;
}

const n3 = (v: number): string => String(Math.round(v * 1000) / 1000);

export function createCamera(
  svg: SVGSVGElement,
  bounds: { w: number; h: number },
  ground?: SVGSVGElement,
): Camera {
  let lastView = '';
  let shownView = '';
  const now = { x: 0, y: 0, k: 1 };
  let lastSheet = '';
  /** The window as it was at the last `resize()`: asking for `innerWidth` in the frame makes the browser lay the screen out at once. */
  let winW = Math.max(1, typeof window === 'undefined' ? MIN_VIEW_W : window.innerWidth);
  let dpr = 1;
  /** A length in css px, moved to the nearest whole device pixel. */
  const toDevice = (v: number): number => Math.round(v * dpr) / dpr;

  const cam: Camera = {
    x: bounds.w / 2,
    y: bounds.h / 2,
    w: MIN_VIEW_W,
    h: MIN_VIEW_H,
    least: 0,
    leastW: 0,
    rest: null,
    bounds,
    view: now,
    idle: () => false,
    resize() {
      setViewSize(viewSizeFor(window.innerWidth, window.innerHeight, cam.least, cam.leastW));
      winW = Math.max(1, window.innerWidth);
      dpr = window.devicePixelRatio || 1;
      setViewZoom(winW / viewSize.w);
      cam.w = viewSize.w;
      cam.h = viewSize.h;
    },
    viewRect() {
      return viewRect(cam.x, cam.y, cam.w, cam.h, bounds);
    },
    follow(tx, ty, dt) {
      const a = 1 - Math.exp(-FOLLOW_RATE * dt);
      cam.x += (tx - cam.x) * a;
      cam.y += (ty - cam.y) * a;
    },
    snap(tx, ty) {
      cam.x = tx;
      cam.y = ty;
    },
    apply() {
      const left = axisX(cam.x, cam.w, bounds.w, cam.h);
      const top = axis(cam.y, cam.h, bounds.h, cam.w > cam.h ? OVERSCAN_TOP_LANDSCAPE : OVERSCAN, cam.w > cam.h ? OVERSCAN_BOTTOM_LANDSCAPE : OVERSCAN);
      // css px per unit, and the view set on whole device pixels: the sheet and the figures move in the same steps
      const k = winW / cam.w;
      const [px, py] = [toDevice(left * k), toDevice(top * k)];
      const view = `${n3(px / k)} ${n3(py / k)} ${cam.w.toFixed(1)} ${cam.h.toFixed(1)}`;
      now.x = px / k;
      now.y = py / k;
      now.k = k;
      if (view !== shownView && !cam.idle()) {
        shownView = view;
        svg.setAttribute('viewBox', view);
      }
      if (view !== lastView) {
        lastView = view;
        if (ground) ground.style.transform = `translate(${n3(-GROUND_MARGIN * k - px)}px, ${n3(-GROUND_MARGIN * k - py)}px)`;
      }
      const sheet = `${bounds.w} ${bounds.h} ${k}`;
      if (ground && sheet !== lastSheet) {
        lastSheet = sheet;
        const [w, h] = [bounds.w + 2 * GROUND_MARGIN, bounds.h + 2 * GROUND_MARGIN];
        ground.setAttribute('viewBox', `${-GROUND_MARGIN} ${-GROUND_MARGIN} ${w} ${h}`);
        ground.style.width = `${n3(w * k)}px`;
        ground.style.height = `${n3(h * k)}px`;
      }
    },
    screenToWorld(clientX, clientY) {
      return { x: now.x + clientX / now.k, y: now.y + clientY / now.k };
    },
    worldToScreen(x, y) {
      return { x: (x - now.x) * now.k, y: (y - now.y) * now.k };
    },
  };
  return cam;
}

/**
 * The horizontal span of the page the camera shows now, when the view is portrait (taller than wide); undefined in landscape,
 * where the whole page width is on screen. Text printed on the page in portrait (the clause header) is set inside it.
 */
export function portraitSpan(cam: Pick<Camera, 'w' | 'h' | 'viewRect'>): { x0: number; x1: number } | undefined {
  if (cam.h <= cam.w) return undefined;
  const r = cam.viewRect();
  return { x0: r.x0, x1: r.x1 };
}

/**
 * The part of the view not covered by the HUD form (top) and the footnote band (bottom), in world units: where claim
 * bubbles and stamps are kept (render/bubbleFocus, render/bindings). The bands are measured from the DOM (render/keepOut);
 * before the first measurement (tests) the insets below, in css px, stand in. What covers only part of the width (pads,
 * margin notes, a corner HUD) is in `keepOutBlocks`.
 */
const FREE_INSET = {
  bubble: { portrait: { top: 70, bottom: 110 }, landscape: { top: 58, bottom: 62 } },
  // a stamp is nearly as wide as a phone held upright, so in portrait it also keeps above the pads (the stamp pad tops them at ~330 px from the bottom)
  stamp: { portrait: { top: 70, bottom: 330 }, landscape: { top: 58, bottom: 62 } },
};
export function freeViewRect(cam: Pick<Camera, 'w' | 'h' | 'viewRect'>, use: 'bubble' | 'stamp' = 'bubble'): Box {
  const r = cam.viewRect();
  const z = viewZoom();
  const l = screenLayout();
  if (l) return { x0: r.x0, y0: r.y0 + l.top / z, x1: r.x1, y1: r.y0 + l.bottom / z };
  const ins = cam.h > cam.w ? FREE_INSET[use].portrait : FREE_INSET[use].landscape;
  return { x0: r.x0, y0: r.y0 + ins.top / z, x1: r.x1, y1: r.y1 - ins.bottom / z };
}

/** The part of a free view that is on the screen now and will still be when the view has come to rest: where a print that stays put belongs. */
export function steadyRect(cam: Pick<Camera, 'x' | 'y' | 'w' | 'h' | 'viewRect' | 'bounds' | 'rest'>, v: Box): Box {
  if (!cam.rest) return v;
  const now = cam.viewRect();
  const then = viewRect(cam.rest.x, cam.rest.y, cam.w, cam.h, cam.bounds);
  const dx = then.x0 - now.x0;
  const dy = then.y0 - now.y0;
  // a view on a long way (a leap, a page turn) shares nothing with its rest: then the present counts
  if (Math.abs(dx) > cam.w * 0.3 || Math.abs(dy) > cam.h * 0.3) return v;
  return { x0: v.x0 + Math.max(0, dx), y0: v.y0 + Math.max(0, dy), x1: v.x1 + Math.min(0, dx), y1: v.y1 + Math.min(0, dy) };
}

/** The pads, margin notes and other partial covers in world units at the camera's view now, grown by `margin` units. */
export function keepOutBlocks(cam: Pick<Camera, 'viewRect'>, margin = 0): Box[] {
  const l = screenLayout();
  if (!l) return [];
  const r = cam.viewRect();
  const z = viewZoom();
  return l.blocks.map((b) => {
    const w = cssToWorld(b, r, z);
    return { x0: w.x0 - margin, y0: w.y0 - margin, x1: w.x1 + margin, y1: w.y1 + margin };
  });
}

/** Where the printed header's band ends, page units: the HUD box is carried down to here. */
const HEADER_BAND = 130;

/**
 * Where the margin-note row can stand over the top of the page, in page units: the row measured on screen, carried over
 * every left edge the camera can take while the page top is in view (the header is printed once for the page and the
 * camera then pans under the screen-fixed row; in portrait that leaves no room beside the row, so the header goes below it).
 */
export function headerKeepOut(cam: Pick<Camera, 'w' | 'h' | 'viewRect' | 'bounds'>): Box[] | undefined {
  const l = screenLayout();
  if (!l) return undefined;
  const z = viewZoom();
  const top = viewRect(0, -1e9, cam.w, cam.h, cam.bounds).y0;
  const lo = viewRect(-1e9, 0, cam.w, cam.h, cam.bounds).x0;
  const hi = viewRect(1e9, 0, cam.w, cam.h, cam.bounds).x0;
  // landscape: the camera pans only a little under the screen-fixed furniture, so it is carried at the middle of its range (carrying
  // it over both extremes leaves no column between the HUD and the note row); portrait keeps every left edge the camera can take
  const land = cam.h <= cam.w;
  const mid = (lo + hi) / 2;
  const carry = (b: Box): Box => ({ x0: (land ? mid : lo) + b.x0 / z, x1: (land ? mid : hi) + b.x1 / z, y0: top + b.y0 / z, y1: top + b.y1 / z });
  const out: Box[] = [];
  // in landscape the HUD is a box in the top-left corner and hides the start of the header line: the header is set to the right of it
  // (the camera pans under the screen-fixed HUD, so over the page it covers the header's band whatever the view's top is)
  if (cam.h <= cam.w && l.hud) out.push({ ...carry(l.hud), y0: -1000, y1: HEADER_BAND });
  if (l.row) out.push(cam.h <= cam.w ? { ...carry(l.row), y0: -1000, y1: HEADER_BAND } : carry(l.row));
  return out.length > 0 ? out : undefined;
}

/** The rectangle the camera shows when it is centred on (cx, cy), clamped like `apply()` does. */
export function viewRect(cx: number, cy: number, w: number, h: number, bounds: { w: number; h: number }): { x0: number; y0: number; x1: number; y1: number } {
  const x0 = axisX(cx, w, bounds.w, h);
  const y0 = axis(cy, h, bounds.h, w > h ? OVERSCAN_TOP_LANDSCAPE : OVERSCAN, w > h ? OVERSCAN_BOTTOM_LANDSCAPE : OVERSCAN);
  return { x0, y0, x1: x0 + w, y1: y0 + h };
}

/** The horizontal axis: in landscape the side with the pad column may slide `OVERSCAN_SIDE_LANDSCAPE` past the page edge, the other side the usual overscan. */
function axisX(center: number, size: number, extent: number, height: number): number {
  if (size <= height) return axis(center, size, extent, OVERSCAN);
  const left = padsLeft();
  return axis(center, size, extent, left ? OVERSCAN_SIDE_LANDSCAPE : OVERSCAN, left ? OVERSCAN : OVERSCAN_SIDE_LANDSCAPE);
}

/** Top-left of the view along one axis, keeping the view inside page +- overscan. */
function axis(center: number, size: number, extent: number, overscan: number, overscanEnd = overscan): number {
  const lo = -overscan;
  const hi = extent + overscanEnd - size;
  if (hi < lo) return extent / 2 - size / 2;
  return clamp(center - size / 2, lo, hi);
}

/** How the page header is set for this camera: inside the portrait span (`portraitSpan`) and clear of the note row (`headerKeepOut`). */
export function headerFrame(cam: Pick<Camera, 'w' | 'h' | 'viewRect' | 'bounds'>): { view?: { x0: number; x1: number }; avoid?: Box[] } {
  const view = portraitSpan(cam);
  const avoid = headerKeepOut(cam);
  return { ...(view ? { view } : {}), ...(avoid ? { avoid } : {}) };
}
