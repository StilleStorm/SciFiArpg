/**
 * What a new file has not been shown yet (DESIGN 2.1 "Stopniowe udostępnianie"): the list of the things that are opened in time, and the
 * one question the rest of the code asks. No list = everything is open (tests, the daily ticket, files begun before the list existed).
 * When each is opened is world/opening.ts.
 */
import type { PadSlot } from '../heroes/defs';

/** The stands of the base that are opened in time; the clerk is there from the first day. */
export const TOWN = ['kiosk', 'biurko', 'tablica', 'paczkomat', 'przystanek'] as const;
export type TownFeature = (typeof TOWN)[number];
export const FEATURES = [
  /** The second and the third argument. */
  'skill2',
  'skill3',
  /** The bag, from the first thing in it. */
  'bag',
  /** Potwierdzenia, from the first one held. */
  'potw',
  /** The plan of the page. */
  'plan',
  /** The way back to the base in the middle of a run. */
  'tunnel',
  /** Tok instancji: the perks of a row, the jury, the tag of a new precedent. */
  'instance',
  /** Copiers, shelves, shredders. */
  'devices',
  /** Referrals at the corner, meetings in the rooms. */
  'office',
  /** The posts of the przystanki on the pages. */
  'stops',
  ...TOWN,
] as const;
export type Feature = (typeof FEATURES)[number];

export interface Opened {
  opened?: readonly Feature[] | undefined;
}
/** Whether the player has it. Everything is open where no list is kept. */
export const isOpen = (s: Opened, f: Feature): boolean => s.opened === undefined || s.opened.includes(f);
/** Whether the pad `slot` is on the desk yet: the first one always. */
export const padOpen = (s: Opened, slot: PadSlot): boolean => slot === 0 || isOpen(s, slot === 1 ? 'skill2' : 'skill3');
export const isTown = (f: string): f is TownFeature => (TOWN as readonly string[]).includes(f);

/** A stored list, or none (everything open) when it is not one. Pure. */
export function toOpened(raw: unknown): Feature[] | undefined {
  return Array.isArray(raw) ? FEATURES.filter((f) => raw.includes(f)) : undefined;
}
