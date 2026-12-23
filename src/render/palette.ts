/**
 * The poster palette (DESIGN 3.4): the page is a cut-paper poster. Every sheet has one flat ground colour, every prop on it is cut
 * from one of four quiet hues, and the three loud colours belong to the arguments alone: a figure's colour is the type of the
 * claim it stands on, so the colour of an enemy is the colour of the pad that answers it. The colours are CSS variables
 * (style.css); a group is recoloured by setting `--paper` on it, because every drawing fills its bodies with `var(--paper)`.
 */
import type { ItemTier } from '../items/types';
import type { DamageType } from '../combat/damage';
import type { LocationType } from '../world/campaign';

/** The class that carries an argument type's colour (`--arg`), style.css. */
export const ARG_CLASS: Record<DamageType, string> = { mechaniczny: 'arg-mech', regulaminowy: 'arg-reg', egzystencjalny: 'arg-egz' };

/**
 * The sign of each argument type, stroked in a box of about -7..7: a wrench-like hammer, a paragraph sign, a question mark. The
 * sign doubles the colour, so the pairing also reads without colour vision.
 */
export const ARG_SIGN: Record<DamageType, string> = {
  mechaniczny: 'M-6.5-3.4H2.6L5.6-6.2V1.2L2.6-1.2H-6.5ZM-2.8-1.2V7',
  regulaminowy: 'M3.6-7.2C2-9.6-3.6-9-3.6-5.8C-3.6-2.6 4.6-2.8 4.6 0.8C4.6 2.6 3.4 3.4 2.4 3.6M-3.6 7.2C-2 9.6 3.6 9 3.6 5.8C3.6 2.6-4.6 2.8-4.6-0.8C-4.6-2.6-3.4-3.4-2.4-3.6',
  egzystencjalny: 'M-4-3.6C-3.8-8.2 4.4-8 4.2-3.4C4-0.2 0-0.4 0 3M0 6.9V7',
};

export interface Sheet {
  ground: string;
  /** A second, slightly darker tone of the ground: paths, shadows, the floor print. */
  shade: string;
  hues: readonly [string, string, string, string];
}

const SHEETS: Record<LocationType, Sheet> = {
  rownina: { ground: '#bdd0a4', shade: '#a3ba8a', hues: ['#d9b98c', '#8fa67c', '#c79a7c', '#e3d3a6'] },
  przedmiescie: { ground: '#d3d3a6', shade: '#bbbd8b', hues: ['#d8a58c', '#9db39a', '#c9b48a', '#aebfc0'] },
  magazyn: { ground: '#e2c99c', shade: '#cdb181', hues: ['#c49a6c', '#a8b0a0', '#d8b48a', '#b7a08c'] },
  miasto: { ground: '#d8bfc2', shade: '#c3a6ab', hues: ['#a9a6bd', '#c98f86', '#9db0b0', '#d9c39c'] },
  biuro: { ground: '#b7d0cb', shade: '#9bbab4', hues: ['#c9b796', '#8fa9ad', '#d3a996', '#a9bb9c'] },
  serwerownia: { ground: '#a9c4cd', shade: '#8dadb8', hues: ['#7f98a6', '#b9b3a2', '#94b0a4', '#c7a99a'] },
  jaskinia: { ground: '#b8b0c0', shade: '#9d94a8', hues: ['#8d889c', '#b39a90', '#93a59c', '#c6b7a0'] },
  wyzyna: { ground: '#e0b79c', shade: '#ca9d81', hues: ['#c08a72', '#a9a48c', '#d3a57e', '#9fafa6'] },
  archiwum: { ground: '#dcc5a4', shade: '#c5ac88', hues: ['#b08a68', '#93a596', '#c9a184', '#a7a3ac'] },
  centrum: { ground: '#cfc9bd', shade: '#b6afa2', hues: ['#a3a9ac', '#c3a08c', '#a8b39c', '#c9b88f'] },
};
/** The base and any sheet without a location. */
const HOME: Sheet = { ground: '#c4d3a9', shade: '#aabb8e', hues: ['#d7a383', '#9cb3a4', '#d6c08e', '#b3aab8'] };

export function sheetOf(location: LocationType | undefined): Sheet {
  return location ? SHEETS[location] : HOME;
}

/** The hue of the `n`-th cut of a sheet, stable for a seed. */
export function hueOf(sheet: Sheet, seed: number): string {
  return sheet.hues[Math.abs(Math.trunc(seed)) % 4] ?? sheet.hues[0];
}

/** Paint the sheet's tones on the page layer; the night edition mixes them down in CSS. */
export function laySheet(location: LocationType | undefined): Sheet {
  const s = sheetOf(location);
  const root = document.documentElement.style;
  root.setProperty('--ground-day', s.ground);
  root.setProperty('--shade-day', s.shade);
  return s;
}

/** Recolour a drawing: its paper becomes `hue`. */
export function tint(node: SVGElement, hue: string): void {
  node.style.setProperty('--hue', hue);
  node.classList.add('tinted');
}

/** The paper an item is cut from, by tier: plain, greenish, blue, gold. */
export const TIER_PAPER: Readonly<Record<ItemTier, string>> = { zwykly: 'var(--sheet)', nietypowy: '#cfe3a6', rzadki: '#9ecbec', unikatowy: '#f7c04a' };
