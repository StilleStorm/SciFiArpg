/**
 * The base of a planet (DESIGN 4.1): a small walkable page, about one screen, with the stations of the ticket system
 * drawn as objects, no enemies and an exit that stays locked until a ticket is accepted.
 *
 * Pure rules and data. The page is generated from the planet seed: one of three layouts (lądowisko, wioska,
 * miasteczko) arranges the same four stations differently and adds a few drawn props. The run state is in the `base`
 * field of `RunState` while `phase` is 'base'; the drawings are `render/stations.ts`, the sheets are `ui/*.ts` and the
 * wiring is `main.ts`.
 *
 * The page's pages (`RunState.pages`) are the run's pages, as always; the base is not one of them. `RunState.pageIndex`
 * is the run page the exit leads to (0, or the bookmarked page when a ticket is being resumed).
 */
import type { Bus } from '../core/events';
import { createRng } from '../core/rng';
import { dist, type Vec } from '../core/vec';
import { t } from '../i18n';
import type { Bookmark } from '../save/bookmark';
import { planetDef } from './campaign';
import { atExit, colliders, PAGE_INSET, type Circle, type Corner, type Obstacle, type ObstacleKind, type Page } from './pages';
import { inRoom } from './route';
import { isOpen } from './features';
import type { RunState } from './run';

/** The base page is one street, about one landscape screen. */
export const BASE_W = 1240;
export const BASE_H = 600;
/** Every station must be reachable on foot to within this many world units (the reachability checks; walking up opens nothing). */
export const LABEL_RANGE = 90;
/** The tap target of a station is at least this many css pixels across and high. */
export const TAP_PX = 44;
/** The station labels are set in this type size on the screen, whatever the zoom (css px). */
export const LABEL_PX = 14;
/** Collision radius used for the reachability checks (the player's). */
export const WALK_R = 13;

export type BaseLayout = 'ladowisko' | 'wioska' | 'miasteczko';
export const BASE_LAYOUTS: readonly BaseLayout[] = ['ladowisko', 'wioska', 'miasteczko'];
/** The stations that open a sheet. The tunnel is a hole, not a station: the player walks into it. */
export type TappableStation = 'biurko' | 'kiosk' | 'tablica' | 'paczkomat' | 'urzednik' | 'przystanek';
export type StationId = TappableStation | 'tunel';
export const STATIONS: readonly TappableStation[] = ['biurko', 'kiosk', 'tablica', 'paczkomat', 'urzednik', 'przystanek'];

/** The stations in the order they stand along the street, left to right (the base menu lists them so). */
export const STATIONS_IN_ORDER: readonly TappableStation[] = ['tablica', 'biurko', 'kiosk', 'paczkomat', 'urzednik', 'przystanek'];

/** The stands that are open to this file now, in the order of the street; all of them where no list is kept. */
export const standsOf = (s: Pick<RunState, 'opened'> | null): readonly TappableStation[] => STATIONS_IN_ORDER.filter((id) => id === 'urzednik' || isOpen(s ?? {}, id));

export interface Station {
  id: TappableStation;
  x: number;
  y: number;
}

/** A rectangle relative to a station's centre, in world units. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The drawn object of each station (the extent of `render/stations.ts`), relative to its centre: the tap target. */
export const STATION_BOX: Record<TappableStation, Box> = {
  biurko: { x0: -68, y0: -52, x1: 68, y1: 52 },
  kiosk: { x0: -60, y0: -46, x1: 60, y1: 42 },
  tablica: { x0: -60, y0: -58, x1: 60, y1: 26 },
  paczkomat: { x0: -26, y0: -76, x1: 26, y1: 54 },
  // the clerk (world/npc.ts, render/npc.ts): a standing figure with a stack of forms and a raised stamp
  urzednik: { x0: -34, y0: -76, x1: 34, y1: 56 },
  // the stop board (render/stop.ts drawStopBoard): a post with three arrow plates and a struck-out timetable (S21a)
  przystanek: { x0: -40, y0: -92, x1: 40, y1: 14 },
};

/**
 * Where the plate of a station hangs: this far under its centre (world units), centred on it. The plates stand in one row between the
 * stations and the road, so the street reads like a list: who it is, and what one does there.
 */
export const LABEL_DY: Record<TappableStation, number> = { biurko: 67, kiosk: 57, tablica: 51, paczkomat: 67, urzednik: 69, przystanek: 29 };
/** The name takes this many css px per character (Space Mono at `LABEL_PX`); a plate is this high with one and with two lines under the name. */
export const LABEL_CHAR_PX = 8.6;
export const LABEL_H_PX = 38;
export const LABEL_H2_PX = 53;
/** Below this zoom (a phone) the stations stand closer than a line is long: what one does there is broken into two. */
export const TWO_LINES_ZOOM = 0.9;
/** On the smallest screens the labels are printed smaller, so that the neighbours in the row do not touch; never under 11 px. */
export const labelScale = (zoom: number): number => Math.min(1, Math.max(0.8, zoom / 0.62));
/** The line under the name (what one does there), px per character of the serif at 14 px. */
export const LABEL_SUB_CHAR_PX = 6.1;

export type PropKind = 'leg' | 'flag' | 'scorch' | 'hut' | 'square' | 'house';

/** A drawn extra of the layout (a landing leg, a flag, a hut, a square, a house front). */
export interface BaseProp {
  kind: PropKind;
  x: number;
  y: number;
  /** Seeds the hand-drawn irregularity (render only). */
  seed: number;
  rot: number;
}

/** What the base page knows about itself (`Page.base`). */
export interface BasePageInfo {
  layout: BaseLayout;
  stations: Station[];
  /** The stands a new file has not been given yet (world/opening.ts): a marked-out lot in the street, nothing to tap. */
  shut?: Station[];
  props: BaseProp[];
  /** Where the open service tunnel's hole is cut when a run is held (the base end of the tunnel). */
  hole: Vec;
}

/** The base part of the run state (`RunState.base`, present while `phase` is 'base'). */
export interface BaseState {
  layout: BaseLayout;
  /** A bookmarked ticket the exit leads back into: the page index is `RunState.pageIndex`, the clock is restored on entry. */
  resume: Bookmark | null;
}

// ---------- layouts ----------

interface Anchor {
  x: number;
  y: number;
}

interface LayoutSpec {
  spawn: Anchor;
  exit: Corner;
  torn: Corner;
  hole: Anchor;
  stations: Record<TappableStation, Anchor>;
  props: { kind: PropKind; x: number; y: number }[];
}

/**
 * Every base is the same street, so it is learned once: the stations stand in one row on its far side, always in the same order and
 * place, the player arrives at its left end and the road runs right into the exit corner. A layout only changes the scenery behind.
 */
const STREET: Omit<LayoutSpec, 'props'> = {
  spawn: { x: 120, y: 440 },
  exit: 'br',
  torn: 'bl',
  hole: { x: 520, y: 505 },
  stations: {
    tablica: { x: 180, y: 262 },
    biurko: { x: 342, y: 246 },
    kiosk: { x: 504, y: 256 },
    paczkomat: { x: 652, y: 246 },
    urzednik: { x: 803, y: 244 },
    przystanek: { x: 964, y: 284 },
  },
};
/** The road: its far and near edge at the left end; it leads to the exit corner (render/stations.ts draws it). */
export const ROAD = { y0: 398, y1: 478 } as const;

const SPECS: Record<BaseLayout, LayoutSpec> = {
  // an open field: the capsule's foot by the landing spot, a flag nobody claims
  ladowisko: {
    ...STREET,
    props: [
      { kind: 'scorch', x: 250, y: 528 },
      { kind: 'leg', x: 250, y: 520 },
      { kind: 'flag', x: 780, y: 540 },
      { kind: 'flag', x: 1130, y: 200 },
    ],
  },
  // huts behind the street
  wioska: {
    ...STREET,
    props: [
      { kind: 'hut', x: 262, y: 134 },
      { kind: 'hut', x: 1130, y: 190 },
      { kind: 'hut', x: 250, y: 535 },
      { kind: 'hut', x: 800, y: 535 },
    ],
  },
  // a town: house fronts behind the street, a paved square under it
  miasteczko: {
    ...STREET,
    props: [
      { kind: 'square', x: 690, y: 430 },
      { kind: 'house', x: 262, y: 124 },
      { kind: 'house', x: 262, y: 528 },
      { kind: 'house', x: 1130, y: 180 },
    ],
  },
};

/** Which layout a planet seed gets: out of the planet's `baseLayouts` when the planet is known, else any of the three. */
export function layoutForSeed(seed: number, planet?: number): BaseLayout {
  const pool = planet === undefined ? BASE_LAYOUTS : planetDef(planet).baseLayouts;
  return createRng(seed).fork('base-layout').pick(pool.length > 0 ? pool : BASE_LAYOUTS);
}

/** Colliders of a station or a prop, relative to its centre. */
function stationBody(id: TappableStation): Circle[] {
  switch (id) {
    case 'biurko':
      return [{ x: -26, y: 4, r: 26 }, { x: 26, y: 4, r: 26 }];
    case 'kiosk':
      return [{ x: -28, y: 8, r: 24 }, { x: 0, y: 8, r: 24 }, { x: 28, y: 8, r: 24 }];
    case 'tablica':
      return [{ x: -38, y: 12, r: 12 }, { x: 0, y: 12, r: 10 }, { x: 38, y: 12, r: 12 }];
    case 'paczkomat':
      return [{ x: 0, y: -8, r: 22 }, { x: 0, y: 20, r: 20 }];
    case 'urzednik':
      return [{ x: 0, y: -42, r: 11 }, { x: 0, y: -4, r: 17 }, { x: 0, y: 34, r: 12 }];
    case 'przystanek':
      return [{ x: 0, y: 0, r: 11 }, { x: 0, y: -34, r: 8 }];
  }
}

function propBody(kind: PropKind): Circle[] {
  switch (kind) {
    case 'leg':
      return [{ x: -26, y: -4, r: 12 }, { x: 26, y: -4, r: 12 }];
    case 'flag':
      return [{ x: 0, y: 0, r: 7 }];
    case 'hut':
      return [{ x: 0, y: 8, r: 33 }];
    case 'house':
      return [{ x: 0, y: -18, r: 34 }, { x: 0, y: 26, r: 34 }];
    case 'scorch':
    case 'square':
      return []; // flat marks on the paper
  }
}

const cornerOf = (c: Corner, w: number, h: number): Vec => ({ x: c[1] === 'l' ? PAGE_INSET : w - PAGE_INSET, y: c[0] === 't' ? PAGE_INSET : h - PAGE_INSET });

/** A rectangle grown (never shrunk) to at least `TAP_PX` css pixels each way for a view that shows `zoom` css px per unit. */
function grown(b: Box, zoom: number): Box {
  const need = TAP_PX / Math.max(0.2, zoom);
  const gx = Math.max(0, (need - (b.x1 - b.x0)) / 2);
  const gy = Math.max(0, (need - (b.y1 - b.y0)) / 2);
  return { x0: b.x0 - gx, y0: b.y0 - gy, x1: b.x1 + gx, y1: b.y1 + gy };
}

/** The label of a station as printed (upper case, as the HUD labels are). */
export const labelText = (id: TappableStation): string => t(`screens.base.station.${id}`).toLocaleUpperCase('pl-PL');

/** What one does at the station: the second line of its label. */
export const labelSub = (id: TappableStation): string => t(`screens.base.what.${id}`);

/** The line under the name, broken into two of about the same length when `two` (and when there is a space to break at). Pure. */
export function subLines(text: string, two: boolean): string[] {
  if (!two || !text.includes(' ')) return [text];
  let best = text.indexOf(' ');
  for (let i = best; i >= 0; i = text.indexOf(' ', i + 1)) if (Math.max(i, text.length - i - 1) < Math.max(best, text.length - best - 1)) best = i;
  return [text.slice(0, best), text.slice(best + 1)];
}

/** The width of a plate, css px. */
export const plateWidthPx = (name: string, lines: readonly string[]): number => Math.max(name.length * LABEL_CHAR_PX, ...lines.map((l) => l.length * LABEL_SUB_CHAR_PX)) + 12;

/** The label's rectangle relative to the station's centre, for a view that shows `zoom` css px per unit. */
export function labelBox(id: TappableStation, zoom: number): Box {
  const z = Math.max(0.2, zoom) / labelScale(zoom);
  const lines = subLines(labelSub(id), zoom < TWO_LINES_ZOOM);
  const half = plateWidthPx(labelText(id), lines) / 2 / z;
  return { x0: -half, y0: LABEL_DY[id], x1: half, y1: LABEL_DY[id] + (lines.length > 1 ? LABEL_H2_PX : LABEL_H_PX) / z };
}

/** The tap target of the drawn object of a station (at least 44 x 44 css px), relative to its centre. */
export const stationBox = (st: Pick<Station, 'id'>, zoom: number): Box => grown(STATION_BOX[st.id], zoom);
/** The tap target of its label (the same size rule). */
export const stationLabelBox = (st: Pick<Station, 'id'>, zoom: number): Box => grown(labelBox(st.id, zoom), zoom);

// ---------- reachability (also used by the tests) ----------

/** True when a figure of radius `r` can stand at `p`: inside the walls and clear of every collider. */
export function walkableAt(page: Page, p: Vec, r = WALK_R): boolean {
  const lo = page.inset + r;
  if (p.x < lo || p.x > page.w - lo || p.y < lo || p.y > page.h - lo) return false;
  for (const o of page.obstacles) for (const c of o.colliders) if (Math.hypot(p.x - c.x, p.y - c.y) < c.r + r) return false;
  return true;
}

/** Every grid cell (centre) the player can walk to from `from`, on the floors of the rooms only, by an 8-neighbour flood fill on a grid of `step` units. */
export function reachableCells(page: Page, from: Vec, step = 10, r = WALK_R): Vec[] {
  const cols = Math.floor(page.w / step);
  const rows = Math.floor(page.h / step);
  const at = (c: number, rw: number): Vec => ({ x: c * step + step / 2, y: rw * step + step / 2 });
  // the blocked cells are rasterised once from the colliders (same test as walkableAt), so a 2400x3000 page of zones floods fast
  const open = new Uint8Array(cols * rows);
  const lo = page.inset + r;
  for (let rw = 0; rw < rows; rw++)
    for (let c = 0; c < cols; c++) {
      const px = c * step + step / 2;
      const py = rw * step + step / 2;
      open[rw * cols + c] = px < lo || px > page.w - lo || py < lo || py > page.h - lo || !inRoom(page, px, py) ? 0 : 1;
    }
  for (const o of page.obstacles)
    for (const q of o.colliders) {
      const span = q.r + r;
      const c0 = Math.max(0, Math.floor((q.x - span) / step) - 1);
      const c1 = Math.min(cols - 1, Math.floor((q.x + span) / step) + 1);
      const r0 = Math.max(0, Math.floor((q.y - span) / step) - 1);
      const r1 = Math.min(rows - 1, Math.floor((q.y + span) / step) + 1);
      for (let rw = r0; rw <= r1; rw++)
        for (let c = c0; c <= c1; c++) {
          const dx = c * step + step / 2 - q.x;
          const dy = rw * step + step / 2 - q.y;
          if (dx * dx + dy * dy < span * span) open[rw * cols + c] = 0;
        }
    }
  // depth-first with typed arrays; a cell already seen (or blocked) is not pushed, which keeps the visiting order of the plain version
  const seen = new Uint8Array(cols * rows);
  const out: Vec[] = [];
  const stack: number[] = [];
  const fc = Math.floor(from.x / step);
  const fr = Math.floor(from.y / step);
  if (fc >= 0 && fr >= 0 && fc < cols && fr < rows) stack.push(fr * cols + fc);
  while (stack.length) {
    const key = stack.pop() ?? 0;
    if (seen[key] || !open[key]) continue;
    seen[key] = 1;
    const c = key % cols;
    const rw = (key - c) / cols;
    out.push(at(c, rw));
    for (let dc = -1; dc <= 1; dc++)
      for (let dr = -1; dr <= 1; dr++) {
        if (!dc && !dr) continue;
        const nc = c + dc;
        const nr = rw + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        const k = nr * cols + nc;
        if (!seen[k] && open[k]) stack.push(k);
      }
  }
  return out;
}

/** What a base page must offer a player who stands at its spawn: every station within walking range, the exit, the hole. */
export function unreachableGoals(page: Page): string[] {
  const info = page.base;
  if (!info) return ['no base'];
  const cells = reachableCells(page, page.spawn);
  const near = (p: Vec, d: number): boolean => cells.some((c) => dist(c, p) <= d);
  const missing: string[] = [];
  for (const st of info.stations) if (!near(st, LABEL_RANGE - 8)) missing.push(st.id);
  if (page.exit && !cells.some((c) => atExit(page, c))) missing.push('exit');
  if (!near(info.hole, 14)) missing.push('tunel');
  return missing;
}

// ---------- generation ----------

/** The minimum free space left between two colliders of the decor (a figure is 26 units across). */
const DECOR_GAP = 74;

const DECOR_KINDS: readonly ObstacleKind[] = ['ring', 'blot', 'sticky', 'clip', 'blot', 'note', 'ring'];

/**
 * The base page of a planet. A pure function of the seed. Three to five inked obstacles of the usual kinds stand
 * between the stations, placed clear of them, of the landing spot, the exit and the hole; stations and props are
 * obstacles flagged with `station` (so the walls and colliders of `resolveMove` apply to them), which the drawing skips
 * and draws itself (`render/stations.ts`).
 */
export function generateBase(seed: number, planet?: number): Page {
  const layout = layoutForSeed(seed, planet);
  const spec = SPECS[layout];
  const r = createRng(seed).fork('base');
  const jit = r.fork('jitter');
  const move = (a: Anchor, d: number): Vec => ({ x: a.x + jit.range(-d, d), y: a.y + jit.range(-d, d) });

  const spawn = move(spec.spawn, 8);
  const hole = move(spec.hole, 6);
  const exitPt = cornerOf(spec.exit, BASE_W, BASE_H);
  const obstacles: Obstacle[] = [];
  const add = (o: Obstacle): void => {
    obstacles.push(o);
  };

  const tp = { x: spec.torn[1] === 'l' ? 0 : BASE_W, y: spec.torn[0] === 't' ? 0 : BASE_H };
  const torn: Obstacle = { kind: 'torn', x: tp.x, y: tp.y, size: 150, rot: 0, seed: r.int(1, 1e6), colliders: [] };
  torn.colliders = colliders(torn);
  add(torn);

  const stations: Station[] = STATIONS.map((id) => {
    const p = move(spec.stations[id], 3);
    return { id, x: p.x, y: p.y };
  });
  for (const st of stations) {
    add({
      kind: 'blot',
      x: st.x,
      y: st.y,
      size: 0,
      rot: 0,
      seed: r.int(1, 1e6),
      colliders: stationBody(st.id).map((c) => ({ x: st.x + c.x, y: st.y + c.y, r: c.r })),
      station: st.id,
    });
  }
  const props: BaseProp[] = spec.props.map((p) => {
    const q = move(p, 8);
    return { kind: p.kind, x: q.x, y: q.y, seed: r.int(1, 1e6), rot: r.range(-0.12, 0.12) };
  });
  for (const pr of props) {
    const body = propBody(pr.kind);
    if (body.length === 0) continue;
    add({ kind: 'blot', x: pr.x, y: pr.y, size: 0, rot: 0, seed: pr.seed, colliders: body.map((c) => ({ x: pr.x + c.x, y: pr.y + c.y, r: c.r })), station: 'prop' });
  }

  // decor: a few inked obstacles in the free places
  const decorRng = r.fork('decor');
  const keepOut: { p: Vec; r: number }[] = [
    { p: spawn, r: 150 },
    { p: hole, r: 120 },
    { p: exitPt, r: 210 },
    // the queue of the townsfolk (render/townsfolk.ts)
    { p: { x: 690, y: 520 }, r: 100 },
    // the margin-note labels of the stations hang under them (they stay clear of the decor)
    ...stations.map((st) => ({ p: { x: st.x, y: st.y + LABEL_DY[st.id] + 12 }, r: 48 })),
  ];
  const decor: Obstacle[] = [];
  const want = decorRng.int(1, 2);
  for (let guard = 0, n = 0; decor.length < want && guard < 400; guard++) {
    const kind = DECOR_KINDS[n % DECOR_KINDS.length] ?? 'blot';
    const size = kind === 'blot' ? decorRng.range(22, 34) : kind === 'ring' ? decorRng.range(44, 54) : decorRng.range(56, 70);
    const o: Obstacle = {
      kind,
      x: decorRng.range(90, BASE_W - 90),
      y: decorRng.range(ROAD.y1 + 20, BASE_H - 60),
      size,
      rot: kind === 'clip' ? decorRng.range(-1.4, 1.4) : decorRng.range(-0.5, 0.5),
      seed: decorRng.int(1, 1e6),
      colliders: [],
    };
    o.colliders = colliders(o);
    const inside = o.colliders.every((c) => c.x - c.r > PAGE_INSET + 30 && c.x + c.r < BASE_W - PAGE_INSET - 30 && c.y - c.r > ROAD.y1 && c.y + c.r < BASE_H - PAGE_INSET - 6);
    const clear =
      inside &&
      o.colliders.every(
        (c) =>
          keepOut.every((k) => dist(c, k.p) > c.r + k.r) &&
          obstacles.every((p) => p.colliders.every((d) => dist(c, d) > c.r + d.r + DECOR_GAP)) &&
          decor.every((p) => p.colliders.every((d) => dist(c, d) > c.r + d.r + DECOR_GAP)),
      );
    if (!clear) continue;
    decor.push(o);
    n++;
  }

  const page: Page = {
    gen: 1,
    zones: [{ id: 0, x: 0, y: 0, w: BASE_W, h: BASE_H, kind: 'route', order: 0 }],
    w: BASE_W,
    h: BASE_H,
    inset: PAGE_INSET,
    spawn: { ...spawn },
    obstacles: [...obstacles, ...decor],
    index: -1,
    entry: { ...spawn },
    entrySide: 'b',
    entryCorner: null,
    torn: spec.torn,
    exit: { side: spec.exit[0] === 't' ? 't' : 'b', corner: spec.exit, x: exitPt.x, y: exitPt.y },
    hasKiosk: false,
    base: { layout, stations, props, hole },
  };
  // a decor piece that would shut a way is dropped (the placement rules make this a safety net)
  while (unreachableGoals(page).length > 0 && decor.length > 0) {
    const gone = decor.pop();
    page.obstacles = page.obstacles.filter((o) => o !== gone);
  }
  return page;
}

/** The stands that are not open yet leave the street: what stays is the lot. The clerk is always there. */
export function shutStands(page: Page, opened: readonly string[]): void {
  const info = page.base;
  if (!info) return;
  const is = (id: string): boolean => id === 'urzednik' || opened.includes(id);
  info.shut = info.stations.filter((st) => !is(st.id));
  info.stations = info.stations.filter((st) => is(st.id));
  page.obstacles = page.obstacles.filter((o) => o.station === undefined || o.station === 'prop' || is(o.station));
}

// ---------- the state of the base ----------

export function createBaseState(layout: BaseLayout, resume: Bookmark | null): BaseState {
  return { layout, resume };
}

/**
 * The exit of the base is never locked: the base is entered with its ticket accepted. This (re)accepts the plan on the desk
 * (the form's button, a change of priority) or points the exit at a bookmark: with `resume` the exit leads to the
 * bookmarked page and the clock is restored on entry (`pageTurn.ts` `enterPage`); without, to the first page. False outside the base.
 */
export function acceptTicket(s: RunState, resume: Bookmark | null = s.base?.resume ?? null): boolean {
  const b = s.base;
  if (s.phase !== 'base' || !b) return false;
  b.resume = resume;
  s.pageIndex = resume ? Math.min(s.pages.length - 1, Math.max(0, resume.pageIndex)) : 0;
  return true;
}

/** The ticket may be written in the Historia and the bookmark only while the run proper goes on; a run whose boss fell is won, not bookmarked. */
export const bookmarkAllowed = (s: RunState): boolean => s.phase === 'run' && s.victoryAt === null;

// ---------- the stations ----------

const within = (b: Box, st: Pick<Station, 'x' | 'y'>, x: number, y: number): boolean => x >= st.x + b.x0 && x <= st.x + b.x1 && y >= st.y + b.y0 && y <= st.y + b.y1;

/**
 * The station tapped at the world point (x, y), if any: its drawn object or its label, each grown to at least 44 x 44 css px.
 * `zoom` is css px per world unit. A tap anywhere on the screen opens it at once; walking into one is harmless.
 */
export function stationAt(page: Page, x: number, y: number, zoom = 1): Station | null {
  let best: Station | null = null;
  let bestD = Infinity;
  for (const st of page.base?.stations ?? []) {
    if (!within(stationBox(st, zoom), st, x, y) && !within(stationLabelBox(st, zoom), st, x, y)) continue;
    const d = Math.hypot(x - st.x, y - st.y);
    if (d < bestD) {
      best = st;
      bestD = d;
    }
  }
  return best;
}

/** Per step in the base: watch the exit. No clock, no laws, no spawns. */
export function tickBase(s: RunState, bus: Bus, _dt: number): void {
  const b = s.base;
  if (s.phase !== 'base' || !b || s.turning) return;
  const page = s.page;
  if (!page.exit || !atExit(page, s.player)) return;
  leaveBase(s, bus);
}

/** Walk out of the base: through the exit corner, or by the menu's button, which spares the walk. */
export function leaveBase(s: RunState, bus: Bus): void {
  if (s.phase !== 'base' || s.turning || s.modal) return;
  s.turning = true;
  s.player.target = null;
  bus.emit('base:exit'); // main.ts settles a run held in the tunnel, as starting another ticket does
  bus.emit('page:turn', { from: -1, to: s.pageIndex });
}

// ---------- the Asystent's arrival note ----------

/** The i18n key of the arrival footnote: three variants per layout, chosen by the planet seed. */
export function arrivalKey(seed: number, layout: BaseLayout): string {
  return `screens.base.arrival.${layout}.${createRng(seed).fork('arrival').int(0, 2)}`;
}
