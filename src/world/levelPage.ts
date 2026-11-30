/**
 * A generation-2 run page (DESIGN 4 "Pages as levels", balance/level.ts): LEVEL_PAGE_W x LEVEL_PAGE_H, zones on a winding route
 * (world/zones.ts) walled by the location's props (blots on a generic page) with doors, the location's props as clutter and
 * landmarks inside the zones, the exit in the last route zone, content preferring the side zones. A flood fill proves the exit and
 * every zone walkable; a failing layout loses clutter by the doors, then re-rolls its doors (never the seed).
 */
import type { Rng } from '../core/rng';
import { dist, type Vec } from '../core/vec';
import { DOOR_W, LEVEL_PAGE_H, LEVEL_PAGE_W } from '../balance/level';
import type { LocationType } from './campaign';
import { locationSpec, propSpec, type PropSpec } from './planets/locations';
import {
  arrivalPoint,
  colliders,
  cornerPoint,
  CORNERS,
  pickExitCorner,
  placeContent,
  PAGE_INSET,
  type Circle,
  type Corner,
  type Obstacle,
  type Page,
  type PageExit,
  type PagePlan,
} from './pages';
import { blockedSpan, borderPoint, flood, inSight, planZones, reached, reachedNear, rerollDoors, zoneReach, type Border, type Reach, type WallRun, type WallStyle, type Zone, type ZonePlan } from './zones';

/** The one zone of a generation-1 sheet: the whole page, the route's start. */
export function sheetZone(w: number, h: number): Zone {
  return { id: 0, x: 0, y: 0, w, h, kind: 'route', order: 0 };
}

/** Least share of a zone's flood cells that must be reachable. */
const ZONE_REACH_MIN = 0.25;
/** Clutter keeps this far from a door's middle (plus its own radius). */
const DOOR_KEEP = 170;

type PickProp = () => PropSpec | undefined;

function spanOf(b: Border, cs: readonly Circle[]): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const c of cs) {
    const s = blockedSpan(b, c);
    if (!s) continue;
    lo = Math.min(lo, s[0]);
    hi = Math.max(hi, s[1]);
  }
  return lo <= hi ? [lo, hi] : null;
}

/** One wall along `b`: props end to end (blots on a generic page), the door left open, every other gap filled with a blot. */
function buildWall(r: Rng, b: Border, pick: PickProp): Obstacle[] {
  const out: Obstacle[] = [];
  const door: [number, number] | null = b.door === null ? null : [b.door - DOOR_W / 2, b.door + DOOR_W / 2];
  const at = (p: PropSpec, t: number, size: number): Obstacle => {
    const q = borderPoint(b, t);
    const o: Obstacle = { kind: 'prop', variant: p.id, x: q.x, y: q.y, size, rot: 0, seed: r.int(1, 1e6), colliders: [] };
    o.colliders = colliders(o);
    return o;
  };
  let t = b.t0;
  for (let guard = 0; guard < 80 && t < b.t1; guard++) {
    const p = pick();
    if (!p) break;
    const size = r.range(p.size[0], p.size[1]);
    let o = at(p, t, size);
    const s0 = spanOf(b, o.colliders);
    if (!s0) break;
    const shift = t - s0[0];
    o = at(p, t + shift, size);
    const lo = s0[0] + shift;
    const hi = s0[1] + shift;
    if (door && hi > door[0] && lo < door[1]) {
      if (t >= door[1]) break;
      t = door[1];
      continue;
    }
    if (hi > b.t1 + 30) break;
    out.push(o);
    t = hi - 6;
  }
  // fill what the props left: blots, kept out of the door
  const spans = out.flatMap((o) => o.colliders.map((c) => blockedSpan(b, c)).filter((s): s is [number, number] => s !== null));
  if (door) spans.push(door);
  spans.sort((x, y) => x[0] - y[0]);
  const gaps: [number, number][] = [];
  let edge = b.t0;
  for (const s of spans) {
    if (s[0] > edge) gaps.push([edge, s[0]]);
    edge = Math.max(edge, s[1]);
  }
  if (edge < b.t1) gaps.push([edge, b.t1]);
  for (const [g0, g1] of gaps) {
    const n = Math.max(1, Math.ceil((g1 - g0) / 120));
    const piece = (g1 - g0) / n;
    for (let i = 0; i < n; i++) {
      const a = g0 + i * piece;
      const size = Math.max(26, (piece / 2 + 4 - 30) / 0.85);
      const half = size * 0.85 + 30;
      let c = a + piece / 2;
      if (door && a >= door[1] - 1) c = Math.max(c, door[1] + half);
      if (door && a + piece <= door[0] + 1) c = Math.min(c, door[0] - half);
      const q = borderPoint(b, c);
      const o: Obstacle = { kind: 'blot', x: q.x, y: q.y, size, rot: r.range(-0.5, 0.5), seed: r.int(1, 1e6), colliders: [] };
      o.colliders = colliders(o);
      out.push(o);
    }
  }
  return out;
}

function buildWalls(r: Rng, plan: ZonePlan, pickH: PickProp, pickV: PickProp): Obstacle[] {
  return plan.borders.flatMap((b) => buildWall(r, b, b.axis === 'h' ? pickH : pickV));
}

/** What each location's zone borders are built of: its own partitions, shelving, racks, fences, rock; a generic sheet has shelves of binders. */
const WALL_STYLE: Partial<Record<LocationType, WallStyle>> = {
  przedmiescie: 'plot',
  magazyn: 'regal',
  serwerownia: 'rack',
  biuro: 'scianka',
  miasto: 'mur',
  centrum: 'paczki',
  archiwum: 'regal',
  jaskinia: 'skala',
  rownina: 'plot',
  wyzyna: 'skala',
};
/** The drawn wall stops this far short of the door's walkable edge (the blocking circles end a body's radius before it). */
const JAMB = 24;

/** The borders as drawn runs: a border without a door is one run, with a door two (a jamb at each side of the door). No rng: the seed is the run's place. */
function wallRuns(plan: ZonePlan, walls: readonly Obstacle[], style: WallStyle): WallRun[] {
  const cs = walls.flatMap((o) => o.colliders);
  const out: WallRun[] = [];
  for (const b of plan.borders) {
    const parts: [number, number, boolean, boolean][] =
      b.door === null
        ? [[b.t0, b.t1, false, false]]
        : [
            [b.t0, b.door - DOOR_W / 2 - JAMB, false, true],
            [b.door + DOOR_W / 2 + JAMB, b.t1, true, false],
          ];
    for (const [t0, t1, jamb0, jamb1] of parts) {
      if (t1 - t0 < 20) continue;
      let sum = 0;
      let n = 0;
      for (const c of cs) {
        const along = b.axis === 'h' ? c.x : c.y;
        const perp = Math.abs((b.axis === 'h' ? c.y : c.x) - b.at);
        if (perp < c.r && along > t0 - 5 && along < t1 + 5) {
          sum += c.r;
          n++;
        }
      }
      const half = Math.round(Math.max(18, Math.min(44, n > 0 ? (sum / n) * 0.8 : 24)));
      out.push({ axis: b.axis, at: b.at, t0, t1, half, style, jamb0, jamb1, seed: Math.round(b.at * 7 + t0 * 13 + (b.axis === 'h' ? 1 : 2)) });
    }
  }
  return out;
}

const doorPoints = (plan: ZonePlan): Vec[] => plan.borders.flatMap((b) => (b.door === null ? [] : [borderPoint(b, b.door)]));

/** The flood fill passes: the exit and every zone are reached from the entry. */
function walkable(f: Reach, plan: ZonePlan, exit: Vec): boolean {
  return reachedNear(f, exit, 90) && plan.zones.every((z) => zoneReach(f, z) >= ZONE_REACH_MIN);
}

/** Generation-2 page (see the file comment). Same seed and plan, same page. */
export function generateLevelPage(rng: Rng, plan: PagePlan): Page {
  const W = LEVEL_PAGE_W;
  const H = LEVEL_PAGE_H;
  const r = rng.fork(`page:${plan.index}`);
  const entry = arrivalPoint(plan.entryCorner, W, H);
  const exitCorner = pickExitCorner(r, plan.entryCorner);
  const ep = cornerPoint(exitCorner, W, H);
  const exit: PageExit = { side: exitCorner[0] === 't' ? 't' : 'b', corner: exitCorner, x: ep.x, y: ep.y };
  const torn: Corner = r.pick(CORNERS.filter((c) => c !== plan.entryCorner && c !== exitCorner));
  const hasKiosk = plan.count >= 3 && plan.index === Math.floor(plan.count / 2);
  const zp = planZones(r.fork('zones'), entry, exit, W, H);
  const spec = locationSpec(plan.location);

  // the walls: the location's partitions (its wall props, else its solid props in turn), blots on a generic page
  const solid = spec ? spec.props.filter((p) => p.body.length > 0 && p.id !== spec.wall && p.id !== spec.wallSide && p.id !== spec.row) : [];
  const wr = r.fork('walls');
  let k = 0;
  const cycle: PickProp = () => solid[k++ % Math.max(1, solid.length)];
  const wallH = propSpec(spec?.wall);
  const wallV = propSpec(spec?.wallSide) ?? wallH;
  const pickH: PickProp = spec ? (wallH ? () => wallH : cycle) : () => undefined;
  const pickV: PickProp = spec ? (wallV ? () => wallV : cycle) : () => undefined;
  let walls = buildWalls(wr, zp, pickH, pickV);
  for (let tries = 0; tries < 10 && inSight(walls.flatMap((o) => o.colliders), entry, exit); tries++) {
    rerollDoors(wr, zp);
    walls = buildWalls(wr, zp, pickH, pickV);
  }

  // clutter: flat marks, the kiosk, a landmark at each zone's middle, props (or inked marks) about it
  const cr = r.fork('clutter');
  const tp = { x: torn[1] === 'l' ? 0 : W, y: torn[0] === 't' ? 0 : H };
  const tornO: Obstacle = { kind: 'torn', x: tp.x, y: tp.y, size: 150, rot: 0, seed: cr.int(1, 1e6), colliders: [] };
  tornO.colliders = colliders(tornO);
  const flats: Obstacle[] = [];
  const clutter: Obstacle[] = [];
  const doors = doorPoints(zp);
  const clearOf = (o: Obstacle, margin: number): boolean =>
    o.colliders.every(
      (c) =>
        dist(c, entry) > c.r + 160 &&
        dist(c, exit) > c.r + 190 &&
        doors.every((d) => dist(c, d) > c.r + DOOR_KEEP) &&
        [tornO, ...walls, ...clutter].every((p) => p.colliders.every((d) => dist(c, d) > c.r + d.r + margin)),
    );
  const inner = (z: Zone, pad: number): Vec => ({ x: cr.range(z.x + pad, z.x + z.w - pad), y: cr.range(z.y + pad, z.y + z.h - pad) });
  const mkProp = (p: PropSpec, at: Vec, size?: number): Obstacle => {
    const o: Obstacle = { kind: 'prop', variant: p.id, x: at.x, y: at.y, size: size ?? cr.range(p.size[0], p.size[1]), rot: 0, seed: cr.int(1, 1e6), colliders: [] };
    o.colliders = colliders(o);
    return o;
  };
  const kinds = ['ring', 'qr', 'note', 'sticky', 'blot', 'clip', 'blot', 'ring'] as const;
  const mkMark = (at: Vec): Obstacle => {
    const kind = cr.pick(kinds);
    const size = kind === 'blot' ? cr.range(26, 52) : kind === 'ring' ? cr.range(56, 74) : kind === 'qr' ? cr.range(92, 116) : kind === 'sticky' ? cr.range(78, 96) : kind === 'clip' ? cr.range(70, 96) : cr.range(84, 110);
    const o: Obstacle = { kind, x: at.x, y: at.y, size, rot: kind === 'clip' ? cr.range(-1.4, 1.4) : cr.range(-0.5, 0.5), seed: cr.int(1, 1e6), colliders: [] };
    o.colliders = colliders(o);
    return o;
  };
  if (hasKiosk) {
    const mid = zp.zones.find((z) => z.kind === 'route' && z.order === Math.floor(zp.zones.filter((q) => q.kind === 'route').length / 2));
    for (let tries = 0; mid && tries < 120; tries++) {
      const at = inner(mid, 200);
      const o: Obstacle = { kind: 'kiosk', x: at.x, y: at.y, size: 120, rot: 0, seed: cr.int(1, 1e6), colliders: [] };
      o.colliders = colliders(o);
      if (clearOf(o, 120)) {
        clutter.push(o);
        break;
      }
    }
  }
  for (const z of zp.zones) {
    // flat marks first (under everything)
    if (spec && spec.flat.length > 0 && cr.chance(0.7)) {
      const p = propSpec(cr.pick(spec.flat));
      if (p) flats.push({ kind: 'prop', variant: p.id, ...inner(z, 160), size: cr.range(p.size[0], p.size[1]), rot: 0, seed: cr.int(1, 1e6), colliders: [] });
    }
    // the landmark: a row of the type's row prop (desks), else its largest solid prop, else a large inked mark
    const centre = { x: z.x + z.w / 2 + cr.range(-60, 60), y: z.y + z.h / 2 + cr.range(-60, 60) };
    const rowP = propSpec(spec?.row);
    if (rowP) {
      const m = cr.int(2, 3);
      for (let i = 0; i < m; i++) {
        const o = mkProp(rowP, { x: centre.x + (i - (m - 1) / 2) * 125, y: centre.y });
        if (clearOf(o, 25)) clutter.push(o);
      }
    } else if (solid.length > 0) {
      const big = solid[(z.id + plan.index) % solid.length];
      if (big) {
        const o = mkProp(big, centre, big.size[1]);
        if (clearOf(o, 70)) clutter.push(o);
      }
    } else {
      const o = mkMark(centre);
      if (clearOf(o, 70)) clutter.push(o);
    }
    // the rest, with room to pass
    const want = clutter.length + cr.int(3, 5);
    for (let guard = 0; clutter.length < want && guard < 120; guard++) {
      const at = inner(z, 110);
      const p = spec && solid.length > 0 && !cr.chance(0.2) ? solid[(guard + z.id * 3 + plan.index * 4) % solid.length] : undefined;
      const o = p ? mkProp(p, at) : mkMark(at);
      if (clearOf(o, 70)) clutter.push(o);
    }
  }

  // prove it: the exit and every zone reached by a body of radius 30; else drop clutter by the doors, then everywhere, then re-roll doors
  const all = (): Circle[] => [tornO, ...walls, ...clutter].flatMap((o) => o.colliders);
  let f = flood(all(), W, H, PAGE_INSET, entry);
  for (let fix = 0; fix < 8 && !walkable(f, zp, exit); fix++) {
    if (fix === 0) {
      const near = (o: Obstacle): boolean => o.kind !== 'kiosk' && o.colliders.some((c) => doors.some((d) => dist(c, d) < c.r + 260));
      for (let i = clutter.length - 1; i >= 0; i--) if (clutter[i] && near(clutter[i] as Obstacle)) clutter.splice(i, 1);
    } else if (fix === 1) {
      clutter.splice(0, clutter.length, ...clutter.filter((o) => o.kind === 'kiosk'));
    } else {
      rerollDoors(wr, zp);
      walls = buildWalls(wr, zp, pickH, pickV);
      doors.splice(0, doors.length, ...doorPoints(zp));
    }
    f = flood(all(), W, H, PAGE_INSET, entry);
  }

  for (const o of walls) o.wall = true;
  const obstacles: Obstacle[] = [...flats, tornO, ...walls, ...clutter];
  const sides = zp.zones.filter((z) => z.kind === 'side');
  const content = placeContent(r.fork('content'), {
    index: plan.index,
    last: false,
    obstacles,
    entry,
    exit,
    w: W,
    h: H,
    prefer: sides,
    zones: zp.zones.filter((z) => z.order > 0 || z.kind === 'side'),
    reach: (p) => reached(f, p),
  });
  return {
    gen: 2,
    zones: zp.zones,
    w: W,
    h: H,
    inset: PAGE_INSET,
    spawn: { ...entry },
    obstacles,
    index: plan.index,
    entry,
    entrySide: plan.entryCorner ? (plan.entryCorner[0] === 't' ? 't' : 'b') : 'b',
    entryCorner: plan.entryCorner,
    torn,
    exit,
    hasKiosk: hasKiosk && clutter.some((o) => o.kind === 'kiosk'),
    content,
    ...(spec && plan.location ? { location: plan.location } : {}),
    walls: wallRuns(zp, walls, (spec && plan.location ? WALL_STYLE[plan.location] : undefined) ?? 'akta'),
  };
}
