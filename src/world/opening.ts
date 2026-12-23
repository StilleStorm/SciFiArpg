/**
 * Stopniowe udostępnianie (DESIGN 2.1): a new file does not meet the whole game at once. It begins with walking, the dodge and one
 * argument; everything else is opened one thing at a time, when there is something to do with it. What has been opened stays open: the
 * list lives on the character (`Character.opened`, world/features.ts).
 *
 * Pure rules on the run state. The words are ui/lesson.ts (the two arguments), narration/opening.ts (the notes) and the base's menu.
 */
import type { DamageType } from '../combat/damage';
import { staged } from '../combat/claims';
import type { Bus } from '../core/events';
import { createRng } from '../core/rng';
import { claimsFor } from '../enemies/families';
import { rtOf } from '../enemies/runtime';
import type { PadSlot } from '../heroes/defs';
import type { CampaignState } from './campaign';
import { FEATURES, isOpen, isTown, padOpen, type Feature, type TownFeature } from './features';
import type { RunState } from './run';

/** Kills after which the second argument is granted, and the third (from the second page on). */
export const SECOND_KILLS = 7;
export const THIRD_KILLS = 15;
/** Seconds of the run at least between the two arguments (and before the first of them). */
export const OPEN_GAP_S = 22;
/** An enemy this far away may still change its mind when a new argument is granted, units. */
export const FAR_ENOUGH = 330;
/** Answers in a row that carry the first case to a court (combat/instance.ts INSTANCE_AT), and the kills before the way back is shown. */
export const INSTANCE_AT_FIRST = 3;
export const TUNNEL_KILLS = 5;
/** From this level on the kiosk is worth a visit even when no ticket was closed yet. */
export const KIOSK_LEVEL = 3;

export const closedOf = (c: Pick<CampaignState, 'closed'> | undefined): number => c?.closed.length ?? 0;

/** What waits for the character when a visit or a ticket begins. */
export interface Waits {
  closed: number;
  level: number;
  /** Parcels at the base's paczkomat; posts registered. */
  parcels?: boolean;
  stops?: boolean;
}

/** What is open at the start of a ticket or of a visit to the base: what was, and what the closed tickets and the waiting things bring. Pure. */
export function openedAtStart(had: readonly Feature[], w: Waits): Feature[] {
  const now = new Set<Feature>(had);
  const add = (...list: Feature[]): void => list.forEach((f) => now.add(f));
  if (w.closed >= 1) add('skill2', 'skill3', 'bag', 'potw', 'plan', 'devices', 'kiosk', 'biurko');
  if (w.closed >= 2) add('office', 'stops', 'tablica');
  if (w.closed >= 3) add('paczkomat', 'przystanek');
  if (w.level >= KIOSK_LEVEL) add('kiosk');
  if (w.parcels) add('paczkomat');
  if (w.stops) add('przystanek');
  return FEATURES.filter((f) => now.has(f));
}

/** The stands of `now` that were not open before: marked in the street and in the menu until they are looked at. Pure. */
export const newStands = (had: readonly Feature[], now: readonly Feature[]): TownFeature[] => now.filter((f): f is TownFeature => isTown(f) && !had.includes(f));

/** What the run calls for now, in the order it is opened. Pure. */
export function dueNow(s: RunState): Feature[] {
  if (!s.opened || s.phase !== 'run') return [];
  const out: Feature[] = [];
  const last = s.pageIndex >= s.pageCount - 1;
  if (s.pageIndex >= 1) out.push('plan');
  if (s.player.inventory.length > 0) out.push('bag');
  if ((s.player.potwierdzenia ?? 0) > 0) out.push('potw');
  // the two arguments come one at a time, with room to try the last one out
  const rested = s.time - (s.openedAt ?? 0) >= OPEN_GAP_S;
  if (rested && (s.kills >= SECOND_KILLS || s.pageIndex >= 1)) out.push('skill2');
  if (rested && isOpen(s, 'skill2') && ((s.kills >= THIRD_KILLS && s.pageIndex >= 1) || s.pageIndex >= 2 || last)) out.push('skill3');
  if (closedOf(s.campaign) >= 1) {
    // the courts from the first row long enough to reach one; the way back once the ticket is under way
    if (s.dispute && s.time < s.dispute.until && s.dispute.streak >= INSTANCE_AT_FIRST) out.push('instance');
    if (s.pageIndex >= 1 || s.kills >= TUNNEL_KILLS) out.push('tunnel');
  }
  return out.filter((f) => !isOpen(s, f));
}

/** Open it. Returns false when it was open. */
export function openFeature(s: RunState, bus: Bus, f: Feature): boolean {
  const had = s.opened;
  if (!had || had.includes(f)) return false;
  s.opened = FEATURES.filter((x) => x === f || had.includes(x));
  bus.emit('feature:opened', { feature: f });
  return true;
}

type TypeOf = (slot: PadSlot) => DamageType;
/** The types the player can answer now. */
export const answerable = (s: RunState, typeOf: TypeOf): Set<DamageType> => new Set(([0, 1, 2] as const).filter((slot) => padOpen(s, slot)).map(typeOf));

/** Nobody argues in a way the player has no answer to yet: such a claim is changed for one of the open types (of its own family and tier). */
export function fitClaims(s: RunState, types: ReadonlySet<DamageType>, fresh?: DamageType): void {
  if (types.size >= 3 && !fresh) return;
  for (const e of s.enemies) {
    const c = e.claim;
    if (!c || c.struck === true || (c.step ?? 1) > 1) continue;
    // a new argument is worth nothing without somebody to say it to: half of those who stand far enough take up its type
    const rng = createRng((s.seed ^ Math.imul(e.id, 0x9e3779b1)) >>> 0);
    const turn = fresh !== undefined && c.type !== fresh && Math.hypot(e.x - s.player.x, e.y - s.player.y) > FAR_ENOUGH && rng.chance(0.5);
    if (types.has(c.type) && !turn) continue;
    const pool = claimsFor(e.family, e.tier ?? 1, rtOf(e).body).filter((d) => (turn ? d.type === fresh : types.has(d.type)));
    if (pool.length === 0) continue;
    const d = rng.pick(pool);
    const claim = { textKey: d.key, type: d.type };
    e.claim = c.of !== undefined ? staged(claim, c.of) : claim;
  }
}

/** Per step of the run: what is due is opened, and the claims keep to the open types. */
export function tickOpening(s: RunState, bus: Bus, typeOf: TypeOf): void {
  if (!s.opened) return;
  const f = dueNow(s)[0];
  if (f && openFeature(s, bus, f) && (f === 'skill2' || f === 'skill3')) {
    s.openedAt = s.time;
    fitClaims(s, answerable(s, typeOf), typeOf(f === 'skill2' ? 1 : 2));
  }
  fitClaims(s, answerable(s, typeOf));
}

/** The player has looked at the stand: its mark goes. */
export function visitStand(s: RunState, station: string): void {
  if (s.unseen?.includes(station as TownFeature)) s.unseen = s.unseen.filter((x) => x !== station);
}
