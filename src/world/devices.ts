/**
 * Office devices (DESIGN 4 "Urządzenia"): things in the rooms that take part in the dispute. The hero only has to walk up; a device works
 * when there is somebody for it to work on, so none is wasted. Each works once a page, except the pneumatic post.
 *  - regal: a shelf of files that falls on whoever stands behind it.
 *  - numerkomat: hands out numbers; everybody near stands in one line and waits.
 *  - ksero: two copies of the applicant, true to the original, for a while.
 *  - niszczarka: a shredder that draws in and shreds whatever is near.
 *  - poczta: two ends of one tube; walking into one comes out of the other.
 * Pure state; the drawings are render/devices.ts.
 */
import { applyStatus } from '../combat/status';
import type { Bus } from '../core/events';
import type { Rng } from '../core/rng';
import { dist, type Vec } from '../core/vec';
import { createSummon } from '../entities/factory';
import type { Enemy } from '../entities/types';
import { t } from '../i18n';
import { applyDamage } from '../systems/combat';
import { isDormant } from '../systems/dormancy';
import { resolveMove, type Page } from './pages';
import { nextId, type RunState } from './run';
import { flood, reached } from './zones';

export const DEVICE_IDS = ['regal', 'numerkomat', 'ksero', 'niszczarka', 'poczta'] as const;
export type DeviceId = (typeof DEVICE_IDS)[number];

export interface Device {
  /** Unique on its page. */
  id: number;
  kind: DeviceId;
  x: number;
  y: number;
  seed: number;
  state: 'ready' | 'active' | 'used';
  /** Seconds since it started to work. */
  t: number;
  /** regal, numerkomat: the way it falls, the way the line stands (a unit vector). */
  dir?: Vec;
  /** poczta: the other end. */
  to?: Vec;
  /** numerkomat: who stands in the line, in order. */
  line?: { id: number; x: number; y: number }[];
}

export const DEVICE = {
  /** Room kept free round a device. */
  r: 58,
  /** The hero sets it off from this near. */
  reach: 74,
  regalLen: 250,
  regalHalf: 72,
  regalFall: 0.3,
  regalStun: 1.8,
  lineR: 400,
  lineMax: 9,
  lineGap: 54,
  lineS: 4.5,
  lineElite: 2.2,
  lineWalk: 0.45,
  copyR: 460,
  copies: 2,
  copyS: 14,
  copyMul: 0.6,
  shredR: 290,
  shredNear: 96,
  shredS: 3.4,
  shredPull: 230,
  shredEvery: 0.35,
  tubeR: 40,
  /** Room kept free round an end of the tube, so it can be walked round on either side (world/route.ts MOUTH + a body + a grid cell). */
  tubeRoom: 92,
} as const;
/** Shares of an enemy's full racja a device takes. */
export const DEVICE_SHARE = { regal: { common: 0.75, elite: 0.28, boss: 0.05 }, niszczarka: { common: 0.11, elite: 0.045, boss: 0.007 } } as const;
/** Devices on an ordinary page, and on the boss's. */
export const DEVICES_PER_PAGE = 3;
export const DEVICES_BOSS = 2;

const shareOf = (kind: keyof typeof DEVICE_SHARE, e: Enemy): number => DEVICE_SHARE[kind][e.boss ? 'boss' : e.elite ? 'elite' : 'common'];
export const devicesOf = (page: Page): Device[] => page.devices ?? [];

// ---------- placement ----------

/** Lay `count` more devices on a page, from its own stream: clear of everything, in the rooms the route goes through, no kind twice while another is left. */
export function placeDevices(r: Rng, page: Page, count: number, kinds: readonly DeviceId[] = DEVICE_IDS): void {
  const out = (page.devices ??= []);
  const rooms = page.zones.filter((z) => z.order > 0 || z.kind === 'side');
  const sites = rooms.length > 0 ? rooms : [{ x: 0, y: 0, w: page.w, h: page.h }];
  const solid = page.obstacles.flatMap((o) => o.colliders);
  const can = flood(solid, page.w, page.h, page.inset, page.entry);
  const kept: Vec[] = [...(page.content ?? []).flatMap((c) => (c.kind === 'zdarzenie' && c.to ? [c, c.to] : [c])), ...(page.stop ? [page.stop] : []), ...out.flatMap((d) => (d.to ? [d, d.to] : [d]))];
  const find = (room: number, far?: Vec): Vec | null => {
    for (let i = 0; i < 90; i++) {
      const z = r.pick(sites);
      const p = { x: r.range(z.x + 130, z.x + z.w - 130), y: r.range(z.y + 170, z.y + z.h - 120) };
      if (dist(p, page.entry) < 300 || (page.exit && dist(p, page.exit) < 300) || (far && dist(p, far) < 900)) continue;
      if (kept.some((k) => dist(k, p) < 190) || solid.some((c) => dist(c, p) < c.r + room) || !reached(can, p)) continue;
      return p;
    }
    return null;
  };
  let bag = kinds.filter((k) => !out.some((d) => d.kind === k));
  for (let n = 0; n < count; n++) {
    if (bag.length === 0) bag = kinds.filter((k) => k !== 'poczta');
    const kind = r.pick(bag);
    bag = bag.filter((k) => k !== kind);
    const room = kind === 'poczta' ? DEVICE.tubeRoom : DEVICE.r;
    const at = find(room);
    if (!at) continue;
    const d: Device = { id: page.index * 100 + 60 + out.length, kind, x: at.x, y: at.y, seed: r.int(1, 1e6), state: 'ready', t: 0 };
    kept.push(at);
    if (kind === 'poczta') {
      const to = find(room, at);
      if (!to) continue;
      kept.push(to);
      d.to = to;
    }
    out.push(d);
  }
}

/** The devices of a whole ticket. */
export function installDevices(pages: readonly Page[], rng: Rng): void {
  const r = rng.fork('devices');
  pages.forEach((page, i) => {
    const last = i === pages.length - 1;
    placeDevices(r.fork(String(i)), page, last ? DEVICES_BOSS : DEVICES_PER_PAGE, last ? ['regal', 'ksero', 'niszczarka'] : DEVICE_IDS);
  });
}

// ---------- work ----------

const awake = (s: RunState, at: Vec, r: number): Enemy[] => s.enemies.filter((e) => e.hp > 0 && !isDormant(e) && dist(e, at) <= r + e.r);

function toward(from: Vec, list: readonly Vec[]): Vec {
  const cx = list.reduce((n, p) => n + p.x, 0) / list.length - from.x;
  const cy = list.reduce((n, p) => n + p.y, 0) / list.length - from.y;
  const d = Math.hypot(cx, cy);
  return d < 1 ? { x: 1, y: 0 } : { x: cx / d, y: cy / d };
}

/** Whether `p` lies in the strip a shelf at `at` falling along `dir` covers. Pure. */
export function underShelf(at: Vec, dir: Vec, p: Vec, r = 0): boolean {
  const along = (p.x - at.x) * dir.x + (p.y - at.y) * dir.y;
  const across = Math.abs((p.y - at.y) * dir.x - (p.x - at.x) * dir.y);
  return along > -r && along < DEVICE.regalLen + r && across < DEVICE.regalHalf + r;
}

/** The way a shelf falls: at the nearest enemy it can reach that is not on the hero's own side. Null when it would hit nobody. */
export function shelfWay(d: Vec, hero: Vec, list: readonly Enemy[]): Vec | null {
  const near = [...list].sort((a, b) => dist(a, d) - dist(b, d));
  let best: Vec | null = null;
  let most = 0;
  for (const e of near) {
    const k = dist(e, d) || 1;
    const dir = { x: (e.x - d.x) / k, y: (e.y - d.y) / k };
    if (underShelf(d, dir, hero, 6)) continue;
    const n = near.filter((o) => underShelf(d, dir, o, o.r * 0.5)).length;
    if (n > most) {
      most = n;
      best = dir;
    }
  }
  return best;
}

function start(s: RunState, bus: Bus, d: Device): void {
  d.state = 'active';
  d.t = 0;
  bus.emit('device:used', { id: d.id, kind: d.kind, x: d.x, y: d.y });
  const told = (s.devicesTold ??= []);
  if (!told.includes(d.kind)) {
    told.push(d.kind);
    bus.emit('footnote', { text: t(`world.device.${d.kind}.note`) });
  }
}

function finish(bus: Bus, d: Device): void {
  d.state = 'used';
  bus.emit('device:changed', { id: d.id });
}

/** Set the device off if there is somebody to work on. True when it started. */
export function useDevice(s: RunState, bus: Bus, d: Device): boolean {
  if (d.state !== 'ready' || s.law.botTime) return false;
  const p = s.player;
  switch (d.kind) {
    case 'regal': {
      const dir = shelfWay(d, p, awake(s, d, DEVICE.regalLen - 20));
      if (!dir) return false;
      d.dir = dir;
      break;
    }
    case 'numerkomat': {
      const all = awake(s, d, DEVICE.lineR).filter((e) => !e.boss);
      if (all.length < 2) return false;
      const dir = toward(d, all);
      d.dir = dir;
      const list = all.sort((a, b) => dist(a, d) - dist(b, d)).slice(0, DEVICE.lineMax);
      d.line = list.map((e) => ({ id: e.id, x: e.x, y: e.y }));
      for (const e of list) applyStatus(e, 'zablokowany', e.elite ? DEVICE.lineElite : DEVICE.lineS, null);
      break;
    }
    case 'ksero': {
      if (awake(s, d, DEVICE.copyR).length === 0) return false;
      for (let i = 0; i < DEVICE.copies; i++) {
        const a = Math.PI * (0.2 + 0.6 * i);
        const m = createSummon(nextId(s), d.x + Math.cos(a) * 54, d.y + Math.sin(a) * 54, {
          variant: 'copy',
          heroId: p.heroId,
          ttl: DEVICE.copyS,
          damageType: p.damageType,
          attackRange: Math.max(130, p.attackRange),
          attackCooldown: p.attackCooldown,
          damageMul: DEVICE.copyMul,
          r: p.r,
          speed: p.speed * 0.95,
          facing: p.facing,
        });
        resolveMove(s.page, m, m.r);
        s.summons.push(m);
      }
      break;
    }
    case 'niszczarka':
      if (awake(s, d, DEVICE.shredR).length === 0) return false;
      break;
    case 'poczta':
      return false;
  }
  start(s, bus, d);
  return true;
}

function work(s: RunState, bus: Bus, d: Device, dt: number): void {
  const before = d.t;
  d.t += dt;
  switch (d.kind) {
    case 'regal':
      if (d.t < DEVICE.regalFall || !d.dir) return;
      for (const e of [...s.enemies]) {
        if (!underShelf(d, d.dir, e, e.r * 0.5)) continue;
        if (!e.boss) applyStatus(e, 'zablokowany', DEVICE.regalStun, null);
        applyDamage(s, bus, e, Math.max(1, Math.round(e.hpMax * shareOf('regal', e))), false);
      }
      finish(bus, d);
      return;
    case 'numerkomat': {
      const k = Math.min(1, d.t / DEVICE.lineWalk);
      if (before < DEVICE.lineWalk && d.dir && d.line) {
        for (const [i, q] of d.line.entries()) {
          const e = s.enemies.find((x) => x.id === q.id);
          if (!e) continue;
          const far = 78 + i * DEVICE.lineGap;
          e.x = q.x + (d.x + d.dir.x * far - q.x) * k;
          e.y = q.y + (d.y + d.dir.y * far - q.y) * k;
          e.facing = d.x > e.x ? 1 : -1;
          resolveMove(s.page, e, e.r);
        }
      }
      if (d.t >= DEVICE.lineS) finish(bus, d);
      return;
    }
    case 'ksero':
      if (d.t >= 0.9) finish(bus, d);
      return;
    case 'niszczarka':
      for (const e of awake(s, d, DEVICE.shredR)) {
        if (e.boss) continue;
        const k = dist(e, d);
        if (k < 26) continue;
        const pull = Math.min(k - 20, DEVICE.shredPull * (e.elite ? 0.5 : 1) * dt);
        e.x += ((d.x - e.x) / k) * pull;
        e.y += ((d.y - e.y) / k) * pull;
        resolveMove(s.page, e, e.r);
      }
      if (Math.floor(d.t / DEVICE.shredEvery) !== Math.floor(before / DEVICE.shredEvery)) {
        for (const e of awake(s, d, DEVICE.shredNear)) applyDamage(s, bus, e, Math.max(1, Math.round(e.hpMax * shareOf('niszczarka', e))), false);
      }
      if (d.t >= DEVICE.shredS) finish(bus, d);
      return;
    case 'poczta':
      // the hero has to step off the end he came out of before the tube takes him again
      if (d.to && dist(s.player, d) > DEVICE.tubeR + 34 && dist(s.player, d.to) > DEVICE.tubeR + 34) {
        d.state = 'ready';
        d.t = 0;
      }
      return;
  }
}

/** Per step in the run. */
export function tickDevices(s: RunState, bus: Bus, dt: number): void {
  const p = s.player;
  for (const d of devicesOf(s.page)) {
    if (d.state === 'used') continue;
    if (d.state === 'active') {
      work(s, bus, d, dt);
      continue;
    }
    if (p.suspended) continue;
    if (d.kind === 'poczta') {
      const from = dist(p, d) < DEVICE.tubeR ? d : d.to && dist(p, d.to) < DEVICE.tubeR ? d.to : null;
      const to = from === d ? d.to : d;
      if (!from || !to || s.page.meeting?.phase === 'on') continue;
      const at = { x: to.x, y: to.y + 30 };
      p.x = at.x;
      p.y = at.y;
      p.target = null;
      resolveMove(s.page, p, p.r);
      start(s, bus, d);
      bus.emit('device:posted', { id: d.id, x: from.x, y: from.y, x2: p.x, y2: p.y });
    } else if (dist(p, d) <= DEVICE.reach) useDevice(s, bus, d);
  }
}
