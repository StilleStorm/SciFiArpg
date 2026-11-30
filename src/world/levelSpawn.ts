/**
 * Encounters of a generation-2 page (DESIGN 4 "Pages as levels", balance/level.ts): packs, not a scatter. The entrance zone is
 * quiet (a few stragglers), each later route zone holds one or two packs of PACK_SIZE_MIN..PACK_SIZE_MAX of the planet's family
 * mix, the side zones hold the points of interest (a pack guarding a teczka, the elite pack). The total is about LEVEL_DENSITY
 * times the old page's `planWaves` count. The gate's named elite stands in the last third of the route. Rolls: `s.rngs.spawn`.
 */
import type { Rng } from '../core/rng';
import type { Vec } from '../core/vec';
import type { FamilyId } from '../enemies/ids';
import { spawnElite, spawnGateElite, spawnWave } from '../enemies/spawn';
import { LEVEL_DENSITY, PACK_SIZE_MAX, PACK_SIZE_MIN, PACKS_PER_ZONE_MAX, QUIET_MAX, QUIET_MIN, SIDE_ELITE_CHANCE } from '../balance/level';
import type { Page } from './pages';
import type { RunState } from './run';
import type { Zone } from './zones';

export interface Wave {
  family: FamilyId;
  count: number;
}

export interface Pack {
  zone: number;
  family: FamilyId;
  count: number;
  /** An elite leads it (its minions count against `count`). */
  elite: boolean;
  /** It guards this spot (a teczka) instead of standing at a random place in its zone. */
  guard?: Vec;
}

export interface LevelEncounters {
  quiet: number;
  packs: Pack[];
}

const inZone = (z: Zone, p: Vec): boolean => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h;

/** The packs of a generation-2 page for the old page's waves (pure: same rng, same plan). */
export function planEncounters(r: Rng, page: Pick<Page, 'zones' | 'content'>, waves: readonly Wave[]): LevelEncounters {
  const route = page.zones.filter((z) => z.kind === 'route' && z.order > 0).sort((a, b) => a.order - b.order);
  const sides = page.zones.filter((z) => z.kind === 'side');
  const old = waves.reduce((n, w) => n + w.count, 0);
  const total = Math.round(old * LEVEL_DENSITY);
  const quiet = Math.min(r.int(QUIET_MIN, QUIET_MAX), Math.max(0, total - PACK_SIZE_MIN * route.length));
  // where the packs go: one per later route zone, one per side zone with a point of interest, then route zones up to two each
  const slots: { zone: Zone; guard?: Vec; elite: boolean }[] = route.map((zone) => ({ zone, elite: false }));
  // side packs only while the page's count can pay for them (a guarded teczka first)
  const side = sides.map((zone) => {
    const teczka = (page.content ?? []).find((c) => c.kind === 'teczka' && inZone(zone, c));
    return { zone, elite: r.chance(SIDE_ELITE_CHANCE), ...(teczka ? { guard: { x: teczka.x, y: teczka.y } } : {}) };
  });
  side.sort((a, b) => (b.guard ? 1 : 0) - (a.guard ? 1 : 0));
  for (const s of side) if ((s.guard || s.elite) && total - quiet >= (slots.length + 1) * PACK_SIZE_MIN) slots.push(s);
  const want = Math.max(slots.length, Math.round((total - quiet) / ((PACK_SIZE_MIN + PACK_SIZE_MAX) / 2)));
  const extra = route.flatMap((zone) => Array.from({ length: PACKS_PER_ZONE_MAX - 1 }, () => zone));
  while (slots.length < want && extra.length > 0) {
    const zone = extra.splice(r.int(0, extra.length - 1), 1)[0];
    if (zone) slots.push({ zone, elite: false });
  }
  // sizes: the rest spread evenly, each within the pack bounds
  const n = Math.max(1, slots.length);
  const rest = Math.max(0, total - quiet);
  const base = Math.floor(rest / n);
  let over = rest - base * n;
  // families: each pack takes the family with the most left of the old mix (scaled)
  const left = new Map<FamilyId, number>(waves.map((w) => [w.family, w.count * LEVEL_DENSITY]));
  const packs: Pack[] = slots.map((s) => {
    let count = base + (over > 0 ? 1 : 0);
    if (over > 0) over--;
    count = Math.min(PACK_SIZE_MAX, Math.max(PACK_SIZE_MIN, count));
    let family: FamilyId = waves[0]?.family ?? 'urzadzenia';
    let most = -Infinity;
    for (const [f, c] of left) {
      if (c > most) {
        most = c;
        family = f;
      }
    }
    left.set(family, (left.get(family) ?? 0) - count);
    return { zone: s.zone.id, family, count, elite: s.elite, ...(s.guard ? { guard: s.guard } : {}) };
  });
  return { quiet, packs };
}

/** A point inside zone `z`, `pad` from its walls, at least `away` from `p`. */
function spotIn(r: Rng, z: Zone, pad: number, p: Vec, away: number): Vec | null {
  for (let tries = 0; tries < 24; tries++) {
    const q = { x: r.range(z.x + pad, z.x + z.w - pad), y: r.range(z.y + pad, z.y + z.h - pad) };
    if (Math.hypot(q.x - p.x, q.y - p.y) >= away) return q;
  }
  return null;
}

/** Fill a generation-2 page: the gate's elite in the last zone, the quiet stragglers, the packs. */
export function populateLevel(s: RunState, waves: readonly Wave[]): void {
  const r = s.rngs.spawn;
  const page = s.page;
  const plan = planEncounters(r, page, waves);
  const route = page.zones.filter((z) => z.kind === 'route').sort((a, b) => a.order - b.order);
  const lastZ = route[route.length - 1];
  // the named elite of an 'elite' gate: in the last third of the route (the zone of the exit)
  if (lastZ) spawnGateElite(s, { x0: lastZ.x, y0: lastZ.y, x1: lastZ.x + lastZ.w, y1: lastZ.y + lastZ.h });
  const entryZ = route[0];
  const dominant = waves[0]?.family ?? s.ticket.family;
  for (let i = 0; entryZ && i < plan.quiet; i++) {
    const at = spotIn(r, entryZ, 140, s.player, 320);
    if (at) spawnWave(s, dominant, 1, at, { minRadius: 0, maxRadius: 30, minPlayer: 300 });
  }
  for (const [n, p] of plan.packs.entries()) {
    const z = page.zones.find((q) => q.id === p.zone);
    if (!z) continue;
    const first = s.enemies.length;
    const at = p.guard ?? spotIn(r, z, 190, s.player, 420);
    if (!at) continue;
    let count = p.count;
    if (p.elite) {
      const before = s.enemies.length;
      spawnElite(s, p.family, at, undefined, { pack: true });
      count = Math.max(0, count - (s.enemies.length - before));
    }
    if (count > 0) spawnWave(s, p.family, count, at, p.guard ? { minRadius: 110, maxRadius: 180 } : { minRadius: 40, maxRadius: 170 });
    for (const e of s.enemies.slice(first)) e.pack = n + 1; // wakes together (systems/dormancy.ts)
  }
}
