import type { Side } from '../core/events';
import type { Rng } from '../core/rng';
import { dist, type Vec } from '../core/vec';
import type { BasePageInfo, StationId } from './base';
import type { PageGate } from './gate';
import type { LocationType } from './campaign';
import { locationSpec, propColliders, propSpec, type PropSpec } from './planets/locations';
import { LEVEL_GEN } from '../balance/level';
import { generateLevelPage, sheetZone } from './levelPage';
import type { Device } from './devices';
import type { Meeting } from './meeting';
import type { WallRun, Zone } from './zones';
import { CONTENT, EVENT_IDS, SEAL_IDS, type EventId, type PageContent } from './contentKinds';

export const PAGE_W = 1200;
export const PAGE_H = 1600;
/** The paper ends here: the wall is this far inside the page rectangle. */
export const PAGE_INSET = 18;

export interface Circle {
  x: number;
  y: number;
  r: number;
}

export type ObstacleKind = 'blot' | 'ring' | 'torn' | 'note' | 'qr' | 'sticky' | 'clip' | 'kiosk' | 'gate' | 'prop';

export interface Obstacle {
  kind: ObstacleKind;
  x: number;
  y: number;
  /** Nominal radius (blot, ring), note half-length or torn leg length. */
  size: number;
  /** Radians. */
  rot: number;
  /** Seeds the hand-drawn irregularity (render only). */
  seed: number;
  colliders: Circle[];
  /** Base page only: this obstacle is the collider of a station or a prop (world/base.ts); the page drawing skips it. */
  station?: StationId | 'prop';
  /** Kind 'prop' only: the id of the location prop (world/planets/locations.ts); `size` is its width. */
  variant?: string;
  /** Generation 2: part of a zone border; drawn as its run (`Page.walls`), not on its own. */
  wall?: boolean;
}

export type Corner = 'tl' | 'tr' | 'bl' | 'br';

/** The folded corner that turns to the next page: a dog-ear at `corner`; x, y is the frame corner. */
export interface PageExit {
  /** The horizontal edge the corner is on ('t' or 'b'). */
  side: Side;
  corner: Corner;
  x: number;
  y: number;
}

/** A przystanek na żądanie (world/stops.ts): a timetable post standing at (x, y); `registered` when the character has walked over it. */
export interface PageStop {
  x: number;
  y: number;
  /** Seeds the hand-drawn irregularity (render only). */
  seed: number;
  registered: boolean;
}

export interface Page {
  w: number;
  h: number;
  inset: number;
  /** Where the player stands when the page is entered (same as `entry`). */
  spawn: Vec;
  obstacles: Obstacle[];
  /** 0-based position in the run. */
  index: number;
  /** Where the player is placed on entering this page. */
  entry: Vec;
  /** Edge the player came in from (page 0: the bottom). */
  entrySide: Side;
  /** The corner the player arrived from (null on page 0). */
  entryCorner: Corner | null;
  /** The corner that is torn off (obstacle kind 'torn'). */
  torn: Corner;
  /** Null on the last page (the boss page has no way on). */
  exit: PageExit | null;
  /** True on the one page that carries the paczkomat. */
  hasKiosk: boolean;
  /** Only the walkable base page of a planet has this (world/base.ts): layout, stations, props, the hole's place. */
  base?: BasePageInfo;
  /** The location type this page is drawn as (a planet's `locations`); absent = the generic obstacles. */
  location?: LocationType;
  /** A story lock on the exit corner (world/gate.ts): the obstacle of kind 'gate' stays until its condition holds. */
  gate?: PageGate;
  /** Teczki, pieczęcie and the event of this page (world/contentKinds.ts); placed from the seed, mutated by world/content.ts. Absent on the base page. */
  content?: PageContent[];
  /** Office devices that take part in a fight (world/devices.ts); absent on the base page. */
  devices?: Device[];
  /** The table of a narada (world/meeting.ts). */
  meeting?: Meeting;
  /** The stop of this page (DESIGN 4.1 Przystanki), set by `installStops` for a campaign ticket; absent on the base page, the finale and plan-less runs. */
  stop?: PageStop;
  /** Layout generation (balance/level.ts): 1 = the old 1200x1600 sheet (boss page, finale, base, tunnel), 2 = zones on a route. */
  gen: number;
  /** The zones of the page (world/zones.ts); a generation-1 page has one route zone covering the sheet. */
  zones: Zone[];
  /** Generation 2: the zone borders as continuous runs, for the drawing (render/walls.ts); the wall obstacles keep the colliders. */
  walls?: readonly WallRun[];
}

/** What generatePage needs to know about the page's place in the run. */
export interface PagePlan {
  index: number;
  count: number;
  /** The corner the player arrives from; null for page 0 (bottom middle). */
  entryCorner: Corner | null;
  /** The location type of the page (see `pickLocations`); absent = generic obstacles. */
  location?: LocationType;
  /** Layout generation (balance/level.ts LEVEL_GEN): 2 = a 2400x3000 page of zones on a route; default LEVEL_GEN for every page but the last (the boss page stays 1). */
  gen?: number;
}

/** The player turns the page when this close to the folded corner. */
export const EXIT_RADIUS = 100;
/** Size of the folded-corner flap (leg length along the frame). */
export const FOLD = 70;
export const CORNERS: readonly Corner[] = ['tl', 'tr', 'bl', 'br'];

export function colliders(o: Pick<Obstacle, 'kind' | 'x' | 'y' | 'size' | 'rot' | 'variant'>): Circle[] {
  switch (o.kind) {
    case 'prop':
      return propColliders(o.variant, o.x, o.y, o.size);
    case 'blot':
      return [{ x: o.x, y: o.y, r: o.size * 0.85 }];
    case 'ring':
      return [{ x: o.x, y: o.y, r: o.size * 0.92 }];
    case 'note': {
      const half = o.size * 0.5;
      const dx = Math.cos(o.rot) * half;
      const dy = Math.sin(o.rot) * half;
      return [
        { x: o.x - dx, y: o.y - dy, r: o.size * 0.36 },
        { x: o.x + dx, y: o.y + dy, r: o.size * 0.36 },
      ];
    }
    case 'qr': {
      const q = o.size * 0.25;
      return [-q, q].flatMap((dx) => [-q, q].map((dy) => ({ x: o.x + dx, y: o.y + dy, r: o.size * 0.36 })));
    }
    case 'sticky': {
      const half = o.size * 0.3;
      const dx = Math.cos(o.rot) * half;
      const dy = Math.sin(o.rot) * half;
      return [
        { x: o.x - dx, y: o.y - dy, r: o.size * 0.4 },
        { x: o.x + dx, y: o.y + dy, r: o.size * 0.4 },
      ];
    }
    case 'clip': {
      const half = o.size * 0.5;
      const dx = Math.cos(o.rot) * half;
      const dy = Math.sin(o.rot) * half;
      return [
        { x: o.x - dx, y: o.y - dy, r: 9 },
        { x: o.x, y: o.y, r: 9 },
        { x: o.x + dx, y: o.y + dy, r: 9 },
      ];
    }
    case 'kiosk':
      return [
        { x: o.x, y: o.y - o.size * 0.3, r: o.size * 0.42 },
        { x: o.x, y: o.y + o.size * 0.28, r: o.size * 0.42 },
      ];
    case 'gate': {
      // a barrier arc across the exit corner (o.x, o.y), o.size the radius, from one wall to the other
      const fx = o.x < PAGE_W / 2 ? 1 : -1;
      const fy = o.y < PAGE_H / 2 ? 1 : -1;
      return [0, 1, 2, 3, 4].map((i) => {
        const a = (i / 4) * (Math.PI / 2);
        return { x: o.x + fx * Math.cos(a) * o.size, y: o.y + fy * Math.sin(a) * o.size, r: 28 };
      });
    }
    case 'torn': {
      const fx = o.x <= 0 ? 1 : -1;
      const fy = o.y <= 0 ? 1 : -1;
      return [
        { x: o.x + fx * o.size * 0.28, y: o.y + fy * o.size * 0.28, r: o.size * 0.4 },
        { x: o.x + fx * o.size * 0.62, y: o.y + fy * o.size * 0.1, r: o.size * 0.2 },
        { x: o.x + fx * o.size * 0.1, y: o.y + fy * o.size * 0.62, r: o.size * 0.2 },
      ];
    }
  }
}

const OPPOSITE_CORNER: Record<Corner, Corner> = { tl: 'br', tr: 'bl', bl: 'tr', br: 'tl' };

/** The frame corner a dog-ear sits in. */
export function cornerPoint(c: Corner, w = PAGE_W, h = PAGE_H): Vec {
  return { x: c[1] === 'l' ? PAGE_INSET : w - PAGE_INSET, y: c[0] === 't' ? PAGE_INSET : h - PAGE_INSET };
}

/** Where the player stands after arriving through `c` (diagonally inward from it). */
export function arrivalPoint(c: Corner | null, w = PAGE_W, h = PAGE_H): Vec {
  if (c === null) return { x: w / 2, y: h - 180 };
  const p = cornerPoint(c, w, h);
  return { x: p.x + (c[1] === 'l' ? 210 : -210), y: p.y + (c[0] === 't' ? 210 : -210) };
}

/** Exit corner for a page entered through `entry`: mostly the far one, never the one we came in by. */
export function pickExitCorner(r: Rng, entry: Corner | null): Corner {
  if (entry === null) return r.pick(['tl', 'tr'] as const);
  const far = OPPOSITE_CORNER[entry];
  const pool: Corner[] = [far, far, far, ...CORNERS.filter((c) => c !== entry && c !== far)];
  return r.pick(pool);
}

const DEFAULT_PLAN: PagePlan = { index: 0, count: 1, entryCorner: null };

/**
 * One page: 6-10 inked obstacles (a torn corner always), an entry, and (unless it is the last page)
 * an exit drawn as a folded corner at least 700 units from the entry. The kiosk page also carries a paczkomat.
 */
export function generatePage(rng: Rng, plan: PagePlan = DEFAULT_PLAN): Page {
  const last = plan.index >= plan.count - 1;
  if ((plan.gen ?? (last ? 1 : LEVEL_GEN)) >= 2 && !last) return generateLevelPage(rng, plan);
  const r = rng.fork(`page:${plan.index}`);
  const entry = arrivalPoint(plan.entryCorner);
  let exit: PageExit | null = null;
  let exitCorner: Corner | null = null;
  if (!last) {
    exitCorner = pickExitCorner(r, plan.entryCorner);
    const p = cornerPoint(exitCorner);
    exit = { side: exitCorner[0] === 't' ? 't' : 'b', corner: exitCorner, x: p.x, y: p.y };
  }
  const free = CORNERS.filter((c) => c !== plan.entryCorner && c !== exitCorner);
  const torn = r.pick(free);
  const hasKiosk = plan.count >= 3 && plan.index === Math.floor(plan.count / 2);
  const obstacles: Obstacle[] = [];
  const add = (o: Obstacle): void => {
    o.colliders = colliders(o);
    obstacles.push(o);
  };
  const tp = { x: torn[1] === 'l' ? 0 : PAGE_W, y: torn[0] === 't' ? 0 : PAGE_H };
  add({ kind: 'torn', x: tp.x, y: tp.y, size: 150, rot: 0, seed: r.int(1, 1e6), colliders: [] });

  const clearOf = (o: Obstacle, margin: number): boolean =>
    o.colliders.every(
      (c) =>
        dist(c, entry) > c.r + 160 &&
        (!exit || dist(c, exit) > c.r + 190) &&
        obstacles.every((p) => p.colliders.every((d) => dist(c, d) > c.r + d.r + margin)),
    );

  if (hasKiosk) {
    for (let tries = 0; tries < 200; tries++) {
      const k: Obstacle = {
        kind: 'kiosk',
        x: r.range(240, PAGE_W - 240),
        y: r.range(PAGE_H * 0.3, PAGE_H * 0.7),
        size: 120,
        rot: 0,
        seed: r.int(1, 1e6),
        colliders: [],
      };
      k.colliders = colliders(k);
      if (clearOf(k, 120)) {
        obstacles.push(k);
        break;
      }
    }
  }

  const spec = locationSpec(plan.location);
  if (spec) {
    // a location page: flat marks first (under everything), then props along the type's streets or aisles, a few plain blots and rings between
    for (const id of spec.flat) {
      const p = propSpec(id);
      if (!p) continue;
      for (let i = 0; i < 2; i++) {
        const o: Obstacle = { kind: 'prop', variant: id, x: r.range(220, PAGE_W - 220), y: r.range(260, PAGE_H - 260), size: r.range(p.size[0], p.size[1]), rot: 0, seed: r.int(1, 1e6), colliders: [] };
        obstacles.unshift(o);
      }
    }
    const wallProp = propSpec(spec.wall);
    if (wallProp && spec.layout === 'corridors') {
      // narrow parallel corridors: four columns of tall props with cross-cuts (gaps) where a column breaks off
      const half = Math.max(...wallProp.body.map(([, dy, rr]) => Math.abs(dy) + rr));
      for (const x of [230, 450, 750, 970]) {
        let y = 150;
        while (y < PAGE_H - 150) {
          const size = r.range(wallProp.size[0], wallProp.size[1]);
          const o: Obstacle = { kind: 'prop', variant: wallProp.id, x: x + r.range(-6, 6), y: y + half * size, size, rot: 0, seed: r.int(1, 1e6), colliders: [] };
          o.colliders = colliders(o);
          if (r.chance(0.28)) y += r.range(150, 210);
          else {
            if (clearOf(o, 30)) obstacles.push(o);
            y += 2 * half * size + r.range(90, 150);
          }
        }
      }
    }
    if (spec.layout === 'rooms') {
      // rooms cut by partitions: horizontal runs with two doorways (a gap where a segment is left out), vertical walls with one; the boss page
      // is an open-plan hall (one run along its lower edge), its middle kept clear. Desks stand in rows; the rest are scattered with room to pass.
      const wallH = propSpec(spec.wall);
      const wallV = propSpec(spec.wallSide);
      const deskP = propSpec(spec.row);
      const mk = (p: PropSpec, x: number, y: number, size?: number): Obstacle => {
        const o: Obstacle = { kind: 'prop', variant: p.id, x, y, size: size ?? r.range(p.size[0], p.size[1]), rot: 0, seed: r.int(1, 1e6), colliders: [] };
        o.colliders = colliders(o);
        return o;
      };
      const lines = last ? [1200] : [r.int(520, 600), r.int(1040, 1120)];
      if (wallH) {
        for (const ly of lines) {
          const n = 7;
          const seg = (PAGE_W - 120) / n;
          const doors = new Set<number>();
          while (doors.size < 2) doors.add(r.int(1, n - 2));
          for (let i = 0; i < n; i++) {
            if (doors.has(i)) continue;
            const o = mk(wallH, 60 + (i + 0.5) * seg, ly + r.range(-4, 4), seg + 4);
            if (clearOf(o, 20)) obstacles.push(o);
          }
        }
      }
      if (wallV) {
        const bounds = last ? [1200, PAGE_H - 50] : [50, ...lines, PAGE_H - 50];
        for (let b = 0; b + 1 < bounds.length; b++) {
          if (!last && b > 0 && r.chance(0.25)) continue;
          const top = (bounds[b] ?? 0) + 30;
          const span = (bounds[b + 1] ?? 0) - 30 - top;
          const count = Math.max(1, Math.round(span / 150));
          const door = count >= 3 ? r.int(0, count - 1) : -1;
          const x = r.range(380, 820);
          for (let i = 0; i < count; i++) {
            if (i === door) continue;
            const o = mk(wallV, x + r.range(-5, 5), top + ((i + 0.5) * span) / count, r.range(wallV.size[0], wallV.size[1]));
            if (clearOf(o, 20)) obstacles.push(o);
          }
        }
      }
      // props may stand here: everywhere on a room page; on the boss page only the strip above the partition and the lower room and the side bands
      const allowed = (x: number, y: number): boolean => !last || y > 1045 || x < 235 || x > 965;
      const rowsAt = last ? [1070, 1340] : [r.range(250, 400), r.range(700, 850), r.range(1200, 1350)];
      if (deskP) {
        for (const ry of rowsAt) {
          if (!last && r.chance(0.3)) continue;
          const x0 = r.range(150, 700);
          const m = r.int(2, 3);
          for (let i = 0; i < m; i++) {
            const o = mk(deskP, x0 + i * 125, ry + r.range(-6, 6), r.range(deskP.size[0], deskP.size[1]));
            if (allowed(o.x, o.y) && clearOf(o, 25)) obstacles.push(o);
          }
        }
      }
      const solid = spec.props.filter((q) => q.id !== spec.wall && q.id !== spec.wallSide && q.id !== spec.row);
      const target = obstacles.length + (last ? r.int(5, 7) : r.int(9, 12));
      let placed = 0;
      for (let guard = 0; obstacles.length < target && guard++ < 700; ) {
        const q = solid[(placed + plan.index * 4) % solid.length];
        if (!q) break;
        const o = mk(q, r.range(110, PAGE_W - 110), r.range(110, PAGE_H - 110));
        if (allowed(o.x, o.y) && clearOf(o, 100)) {
          obstacles.push(o);
          placed++;
        }
      }
    }
    // corridors: small things stand in the two side corridors only; the middle one (the boss's) is kept clear
    const solid = spec.props.filter((p) => !spec.flat.includes(p.id) && p.id !== spec.wall);
    const lanes = spec.layout === 'rows' ? [330, 620, 910, 1200] : spec.layout === 'corridors' ? [340, 860] : [270, 600, 930];
    const target = obstacles.length + (spec.layout === 'corridors' ? r.int(4, 6) : r.int(7, 10));
    let placed = 0;
    for (let guard = 0; spec.layout !== 'rooms' && obstacles.length < target && guard++ < 600; ) {
      const lane = r.pick(lanes);
      const at = spec.layout === 'rows' ? { x: r.range(110, PAGE_W - 110), y: lane + r.range(-40, 40) } : { x: lane + r.range(-36, 36), y: r.range(110, PAGE_H - 110) };
      const p = r.chance(0.2) ? undefined : (solid[(placed + plan.index * 4) % solid.length] ?? r.pick(solid));
      const ring = r.chance(0.4);
      const o: Obstacle = p
        ? { kind: 'prop', variant: p.id, ...at, size: r.range(p.size[0], p.size[1]), rot: 0, seed: r.int(1, 1e6), colliders: [] }
        : { kind: ring ? 'ring' : 'blot', ...at, size: ring ? r.range(56, 70) : r.range(26, 46), rot: r.range(-0.5, 0.5), seed: r.int(1, 1e6), colliders: [] };
      o.colliders = colliders(o);
      if (clearOf(o, 70)) {
        obstacles.push(o);
        if (p) placed++;
      }
    }
  }
  const kinds: ObstacleKind[] = ['ring', 'qr', 'note', 'sticky', 'blot', 'clip', 'blot', 'blot', 'ring', 'blot'];
  const want = spec ? 0 : r.int(6, 9) + (hasKiosk ? 1 : 0);
  let guard = 0;
  let n = 0;
  while (obstacles.length < want && guard++ < 500) {
    const kind = r.chance(0.8) ? (kinds[n % kinds.length] ?? 'blot') : r.pick(kinds);
    const size =
      kind === 'blot'
        ? r.range(26, 52)
        : kind === 'ring'
          ? r.range(56, 74)
          : kind === 'qr'
            ? r.range(92, 116)
            : kind === 'sticky'
              ? r.range(78, 96)
              : kind === 'clip'
                ? r.range(70, 96)
                : r.range(84, 110);
    const o: Obstacle = {
      kind,
      x: r.range(110, PAGE_W - 110),
      y: r.range(110, PAGE_H - 110),
      size,
      rot: kind === 'clip' ? r.range(-1.4, 1.4) : r.range(-0.5, 0.5),
      seed: r.int(1, 1e6),
      colliders: [],
    };
    o.colliders = colliders(o);
    if (clearOf(o, 70)) {
      obstacles.push(o);
      n++;
    }
  }
  const content = placeContent(r.fork('content'), { index: plan.index, last, obstacles, entry, exit });
  return {
    gen: 1,
    zones: [sheetZone(PAGE_W, PAGE_H)],
    w: PAGE_W,
    h: PAGE_H,
    inset: PAGE_INSET,
    spawn: { ...entry },
    obstacles,
    index: plan.index,
    entry,
    entrySide: plan.entryCorner ? (plan.entryCorner[0] === 't' ? 't' : 'b') : 'b',
    entryCorner: plan.entryCorner,
    torn,
    exit,
    hasKiosk,
    content,
    ...(spec && plan.location ? { location: plan.location } : {}),
  };
}

// ---------- page content (world/contentKinds.ts) ----------

/** Chance of 0 / 1 / 2 teczki on a page. */
export const TECZKI_ODDS: readonly [number, number, number] = [0.3, 0.5, 0.2];
/** Chance of a seal on a page. */
export const PIECZEC_CHANCE = 0.35;
/** Chance of an event on a page that is neither the first nor the boss page. */
export const EVENT_CHANCE = 0.3;
/** Keep content this far from the entry and the exit. */
const CONTENT_KEEP = 260;
/** Edge of the paper content keeps off (also clear of the header). */
const CONTENT_EDGE = 150;

export interface ContentSite {
  index: number;
  last: boolean;
  obstacles: Obstacle[];
  entry: Vec;
  exit: PageExit | null;
  /** Page size (default the generation-1 sheet). */
  w?: number;
  h?: number;
  /** Generation 2: content prefers these zones (the side zones), then `zones`; never outside them. */
  prefer?: readonly Zone[];
  zones?: readonly Zone[];
  /** Generation 2: whether the body can walk to a spot (the page's flood fill). */
  reach?: (p: Vec) => boolean;
}

/**
 * Teczki (0-2), a seal (0-1) and an event (0-1) for one page, from its own stream so that the obstacles do not move.
 * Every object stands clear of the obstacles' colliders, of the entry and exit and of the others; the lost delivery's
 * addressee stands at least 600 units from the parcel. No event on the first page or on the boss page.
 */
export function placeContent(r: Rng, site: ContentSite): PageContent[] {
  const out: PageContent[] = [];
  const spots: Circle[] = [];
  const free = (x: number, y: number, rad: number): boolean =>
    site.obstacles.every((o) => o.colliders.every((c) => dist(c, { x, y }) > c.r + rad + 24)) &&
    dist({ x, y }, site.entry) > CONTENT_KEEP + rad &&
    (!site.exit || dist({ x, y }, site.exit) > CONTENT_KEEP + rad) &&
    spots.every((c) => dist(c, { x, y }) > c.r + rad + 50);
  const W = site.w ?? PAGE_W;
  const H = site.h ?? PAGE_H;
  const inZone = (z: Zone): Vec => ({ x: r.range(z.x + CONTENT_EDGE, z.x + z.w - CONTENT_EDGE), y: r.range(z.y + CONTENT_EDGE, z.y + z.h - CONTENT_EDGE) });
  const find = (rad: number, near?: { x: number; y: number; min: number }): Vec | null => {
    const prefer = site.prefer ?? [];
    const zones = site.zones ?? [];
    for (let tries = 0; tries < 160; tries++) {
      const { x, y } =
        prefer.length > 0 && tries < 80
          ? inZone(r.pick(prefer))
          : zones.length > 0
            ? inZone(r.pick(zones))
            : { x: r.range(CONTENT_EDGE, W - CONTENT_EDGE), y: r.range(CONTENT_EDGE + 40, H - CONTENT_EDGE) };
      if (near && dist({ x, y }, near) < near.min) continue;
      if (free(x, y, rad) && (!site.reach || site.reach({ x, y }))) return { x, y };
    }
    return null;
  };
  let n = 0;
  const nextId = (): number => site.index * 100 + ++n;

  const roll = r.next();
  const teczki = roll < TECZKI_ODDS[0] ? 0 : roll < TECZKI_ODDS[0] + TECZKI_ODDS[1] ? 1 : 2;
  for (let i = 0; i < teczki; i++) {
    const at = find(CONTENT.teczkaR);
    if (!at) break;
    spots.push({ ...at, r: CONTENT.teczkaR });
    out.push({ kind: 'teczka', id: nextId(), x: at.x, y: at.y, seed: r.int(1, 1e6), opened: false });
  }
  if (r.chance(PIECZEC_CHANCE)) {
    const at = find(CONTENT.pieczecR);
    if (at) {
      spots.push({ ...at, r: CONTENT.pieczecR });
      out.push({ kind: 'pieczec', id: nextId(), x: at.x, y: at.y, seed: r.int(1, 1e6), seal: r.pick(SEAL_IDS), used: false });
    }
  }
  if (site.index >= 1 && !site.last && r.chance(EVENT_CHANCE)) {
    const event: EventId = r.pick(EVENT_IDS);
    const rad = event === 'formularz' ? CONTENT.formR * 0.6 : event === 'audyt' ? 80 : 50;
    const at = find(rad);
    if (at) {
      const z: PageContent = { kind: 'zdarzenie', id: nextId(), x: at.x, y: at.y, seed: r.int(1, 1e6), event, phase: 'idle', progress: 0 };
      if (event === 'przesylka') {
        spots.push({ ...at, r: rad });
        const to = find(CONTENT.addresseeR * 0.7, { ...at, min: 600 });
        if (to) {
          z.to = to;
          out.push(z);
        }
      } else out.push(z);
    }
  }
  return out;
}

/**
 * The location type of each page of a run on a planet whose types are `locations` (from `PlanetDef.locations`), by seed: the
 * first page is the first type, the boss page the last, the pages between draw from the list (the first type twice as often),
 * and a type no page drew is put on the middle page, so every type of the planet is seen on a run. Own stream: no other roll moves.
 */
export function pickLocations(rng: Rng, count: number, locations: readonly LocationType[], split?: number | readonly number[]): LocationType[] {
  const first = locations[0];
  const lastType = locations[locations.length - 1];
  if (!first || !lastType || count < 1) return [];
  // a planet that fixes the order (`PlanetDef.locationSplit`): the first `split` pages are the first type, the rest the last
  if (typeof split === 'number') return Array.from({ length: count }, (_, i) => (i < split ? first : lastType));
  // several cuts: page i is the type of the first cut it is below, else the last type
  if (split !== undefined) return Array.from({ length: count }, (_, i) => locations[split.findIndex((cut) => i < cut)] ?? lastType);
  const r = rng.fork('locations');
  const pool: LocationType[] = [...locations, first];
  const out: LocationType[] = Array.from({ length: count }, (_, i) => (i === 0 ? first : i === count - 1 ? lastType : r.pick(pool)));
  const middle = Math.floor(count / 2);
  for (const type of locations) {
    if (out.includes(type) || count < locations.length) continue;
    const at = middle > 0 && middle < count - 1 ? middle : 1;
    out[at] = type;
  }
  return out;
}

/** All pages of a run, linked: page i+1 is entered through the corner opposite to page i's exit. */
export function generateRunPages(rng: Rng, count: number, locations?: readonly LocationType[], split?: number | readonly number[]): Page[] {
  const pages: Page[] = [];
  let entryCorner: Corner | null = null;
  const where = locations ? pickLocations(rng, count, locations, split) : [];
  for (let i = 0; i < count; i++) {
    const location = where[i];
    const page = generatePage(rng, { index: i, count, entryCorner, ...(location ? { location } : {}) });
    pages.push(page);
    if (page.exit) entryCorner = OPPOSITE_CORNER[page.exit.corner];
  }
  return pages;
}

/** Within this distance of the corner the dog-ear is drawn in for everyone; the Kartograf sees it from the start. */
export const EXIT_SIGHT = 400;

/** Whether the exit dog-ear is on the paper yet: always for the Kartograf, else once the player is near. */
export function exitVisible(page: Page, pos: Vec, revealsPage: boolean): boolean {
  if (!page.exit) return false;
  return revealsPage || dist(pos, page.exit) <= EXIT_SIGHT;
}

/** True when `pos` stands in the exit's folded corner. */
export function atExit(page: Page, pos: Vec): boolean {
  return page.exit !== null && dist(pos, page.exit) < EXIT_RADIUS;
}

/**
 * Push a circle out of obstacles and keep it inside the page walls. Mutates `pos`.
 * Returns the wall that was hit, if any (used for the "margines" note).
 */
/** Beyond the rooms there is no page: whoever leaps or is thrown over a wall into the void is set down in the nearest room. */
function backInside(page: Page, pos: Vec, r: number): void {
  let best: Vec | null = null;
  let bestD = Infinity;
  for (const z of page.zones) {
    if (pos.x >= z.x && pos.x <= z.x + z.w && pos.y >= z.y && pos.y <= z.y + z.h) return;
    const m = r + 24;
    const x = Math.max(z.x + m, Math.min(z.x + z.w - m, pos.x));
    const y = Math.max(z.y + m, Math.min(z.y + z.h - m, pos.y));
    const d = dist(pos, { x, y });
    if (d < bestD) [best, bestD] = [{ x, y }, d];
  }
  if (best) {
    pos.x = best.x;
    pos.y = best.y;
  }
}

/** Colliders of a page bucketed in COLLIDE_CELL cells (a page of zones has hundreds); rebuilt when the obstacle list changes. */
interface CollideGrid {
  obstacles: readonly Obstacle[];
  count: number;
  all: Circle[];
  maxR: number;
  cols: number;
  rows: number;
  cells: number[][];
}
const COLLIDE_CELL = 200;
const collideGrids = new WeakMap<Page, CollideGrid>();
function collideGrid(page: Page): CollideGrid {
  const g = collideGrids.get(page);
  if (g && g.obstacles === page.obstacles && g.count === page.obstacles.length) return g;
  const all = page.obstacles.flatMap((o) => o.colliders);
  const cols = Math.max(1, Math.ceil(page.w / COLLIDE_CELL));
  const rows = Math.max(1, Math.ceil(page.h / COLLIDE_CELL));
  const cells: number[][] = Array.from({ length: cols * rows }, () => []);
  let maxR = 0;
  all.forEach((c, i) => {
    maxR = Math.max(maxR, c.r);
    const cx = Math.min(cols - 1, Math.max(0, Math.floor(c.x / COLLIDE_CELL)));
    const cy = Math.min(rows - 1, Math.max(0, Math.floor(c.y / COLLIDE_CELL)));
    cells[cy * cols + cx]?.push(i);
  });
  const made = { obstacles: page.obstacles, count: page.obstacles.length, all, maxR, cols, rows, cells };
  collideGrids.set(page, made);
  return made;
}

/** Every collider of the page; `key` is a new object whenever they change (world/route.ts keeps its grid by it). */
export function pageColliders(page: Page): { key: object; all: readonly Circle[] } {
  const g = collideGrid(page);
  return { key: g, all: g.all };
}

/** Indices (in page order) of the colliders that may touch a body of radius `r` at `pos`. */
function nearColliders(g: CollideGrid, pos: Vec, r: number, out: number[]): number[] {
  out.length = 0;
  const reach = g.maxR + r;
  const x0 = Math.max(0, Math.floor((pos.x - reach) / COLLIDE_CELL));
  const x1 = Math.min(g.cols - 1, Math.floor((pos.x + reach) / COLLIDE_CELL));
  const y0 = Math.max(0, Math.floor((pos.y - reach) / COLLIDE_CELL));
  const y1 = Math.min(g.rows - 1, Math.floor((pos.y + reach) / COLLIDE_CELL));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (const i of g.cells[y * g.cols + x] ?? []) out.push(i);
  return out.sort((a, b) => a - b);
}
const nearBuf: number[] = [];

export function resolveMove(page: Page, pos: Vec, r: number): Side | null {
  const grid = collideGrid(page);
  for (let pass = 0; pass < 2; pass++) {
    for (const i of nearColliders(grid, pos, r, nearBuf)) {
      {
        const c = grid.all[i];
        if (!c) continue;
        const dx = pos.x - c.x;
        const dy = pos.y - c.y;
        const d = Math.hypot(dx, dy);
        const min = c.r + r;
        if (d >= min) continue;
        if (d < 1e-6) {
          pos.y = c.y + min;
        } else {
          pos.x = c.x + (dx / d) * min;
          pos.y = c.y + (dy / d) * min;
        }
      }
    }
  }
  if (page.gen >= 2 && page.zones.length > 1) backInside(page, pos, r);
  let hit: Side | null = null;
  const lo = page.inset + r;
  if (pos.x < lo) {
    pos.x = lo;
    hit = 'l';
  } else if (pos.x > page.w - lo) {
    pos.x = page.w - lo;
    hit = 'r';
  }
  if (pos.y < lo) {
    pos.y = lo;
    hit = 't';
  } else if (pos.y > page.h - lo) {
    pos.y = page.h - lo;
    hit = 'b';
  }
  return hit;
}
