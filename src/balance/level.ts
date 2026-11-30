/**
 * Pages as levels (DESIGN 4 "Pages as levels", reports/LEVEL-direction.md): the numbers of a generation-2 run page.
 * Run pages other than the boss page are LEVEL_GEN pages of LEVEL_PAGE_W x LEVEL_PAGE_H with zones on a route;
 * the boss page, the finale, the base and the tunnel stay generation 1 at 1200x1600.
 */

/** The page layout generation new run pages are made with (a bookmark stores it). */
export const LEVEL_GEN = 2;
/** Size of a generation-2 run page (world units). */
export const LEVEL_PAGE_W = 2400;
export const LEVEL_PAGE_H = 3000;
/** Grid of cells the zones are cut from: columns x rows. */
export const LEVEL_COLS = 3;
export const LEVEL_ROWS = 4;
/** Route zones from the entrance to the exit, inclusive. */
export const ROUTE_MIN = 4;
export const ROUTE_MAX = 6;
/** Dead-end side zones hanging off the route. */
export const SIDE_MIN = 1;
export const SIDE_MAX = 2;
/** Width of a door in a zone wall (walkable gap, units). At least 140. */
export const DOOR_W = 220;
/** Radius of the body the flood fill proves the route for. */
export const FLOOD_BODY = 30;
/** Flood-fill cell size (units). */
export const FLOOD_CELL = 20;

/** Enemy count of a generation-2 page against the old page's `planWaves` total. */
export const LEVEL_DENSITY = 1.7;
/** Commons of one pack. */
export const PACK_SIZE_MIN = 4;
export const PACK_SIZE_MAX = 7;
/** Packs in one route zone (after the quiet entrance zone). */
export const PACKS_PER_ZONE_MIN = 1;
export const PACKS_PER_ZONE_MAX = 2;
/** Stragglers in the quiet entrance zone. */
export const QUIET_MIN = 0;
export const QUIET_MAX = 3;
/** Chance a side zone holds the elite pack (an elite leading its minions). */
export const SIDE_ELITE_CHANCE = 0.5;

/** Kill xp of a common on a generation-2 page (elites, named, bosses unchanged). */
export const LEVEL_XP_MUL = 0.75;
/** Common-drop chance on a generation-2 page (elites, named, bosses and teczki unchanged). */
export const LEVEL_DROP_MUL = 0.8;

/** Enemies farther than this from the player are dormant (systems; read by the runtime builder). */
export const DORMANT_RADIUS = 900;

/** True when the enemy tier counts as a common for the level multipliers. */
const isCommon = (tier: string | undefined): boolean => tier === undefined || tier === 'common';

/** The kill-xp multiplier of `tier` on a page of generation `gen`. */
export function levelXpMul(gen: number | undefined, tier: string | undefined): number {
  return (gen ?? 1) >= LEVEL_GEN && isCommon(tier) ? LEVEL_XP_MUL : 1;
}

/** The drop-chance multiplier of `tier` on a page of generation `gen`. */
export function levelDropMul(gen: number | undefined, tier: string | undefined): number {
  return (gen ?? 1) >= LEVEL_GEN && isCommon(tier) ? LEVEL_DROP_MUL : 1;
}
