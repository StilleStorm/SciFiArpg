/**
 * Q2 bug hunt (economy): the Sklep's price of a zestaw piece, and the kiosk's stock after a store update.
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { ZESTAW_PRICE_MUL } from '../balance/loot';
import { BASES_BY_ID } from '../items/bases';
import { listPrice } from '../items/level';
import { makeSetPiece } from '../items/setPieces';
import { BASE_STORE_SEED } from '../ui/sklep';
import { REPORTS_TO_UPDATE, createSklep, makeListing, reportProblem, restock } from './sklep';

describe('Q2 Sklep prices', () => {
  // Q2-104: ITEMS 7.1 "Price: price1 x (1 + 0.1 ilvl) x tier, tier ... rzadki x6, zestaw x10". A set piece is built as a rzadki
  // with `setId`; itemValue (items/generate.ts:104) passes only `tier`, so the oferta that is a zestaw piece is priced x6.
  // Reklamacja (economy/reklamacja.ts:36) already uses x10 for the same item, so the two kiosk lines disagree.
  it.fails('Q2-104 a zestaw piece on offer is priced with the zestaw factor (x10), not the rzadki one', () => {
    const rng = createRng(11);
    const listing = makeListing(rng, 1, 12, 'bron', 0, { tier: 'rzadki', kind: 'oferta', set: 'obieg' });
    const item = listing.item;
    expect(item.setId).toBe('obieg');
    const price1 = BASES_BY_ID.get(item.baseId)?.price ?? 4;
    const zestaw = Math.max(1, Math.round(price1 * (1 + 0.1 * item.level) * ZESTAW_PRICE_MUL));
    expect(listing.price).toBe(zestaw); // actual: listPrice(price1, ilvl, 'rzadki'), 60% of it
  });

  it('contract: an ordinary rzadki listing is priced price1 x (1 + 0.1 ilvl) x 6', () => {
    const listing = makeListing(createRng(5), 1, 12, 'bron', 0, { tier: 'rzadki' });
    const price1 = BASES_BY_ID.get(listing.item.baseId)?.price ?? 4;
    expect(listing.item.setId).toBeUndefined();
    expect(listing.price).toBe(listPrice(price1, listing.item.level, 'rzadki'));
    // the set piece maker really yields a rzadki-tier item (the price factor has to come from setId)
    expect(makeSetPiece(createRng(3), 'obieg', 12)?.tier).toBe('rzadki');
  });
});

describe('Q2 kiosk stock after a store update', () => {
  /** What economy/kiosk.ts storeFor makes for page 2 of a run, then three "Zgłoś problem" exactly as ui/sklep.ts:294 files them. */
  function kioskAfterUpdate(runSeed: number): string[] {
    const st = createSklep();
    restock(st, runSeed, 2, 10, 1);
    for (let i = 0; i < REPORTS_TO_UPDATE; i++) reportProblem(st, BASE_STORE_SEED, 10, 1);
    return st.stock.map((l) => `${l.item.baseId}:${l.item.tier}:${l.item.affixes.join(',')}`);
  }

  // Q2-105: the sheet re-stocks with BASE_STORE_SEED whatever store it shows, so a kiosk's stock after an update depends only
  // on (page index, updates, planet): every run's page-2 kiosk on the planet shows the same six plates after three reports.
  it.fails('Q2-105 two runs with different seeds do not get the same kiosk stock after an update', () => {
    const before1 = createSklep();
    const before2 = createSklep();
    restock(before1, 1001, 2, 10, 1);
    restock(before2, 2002, 2, 10, 1);
    expect(before1.stock.map((l) => l.item.baseId)).not.toEqual(before2.stock.map((l) => l.item.baseId)); // seeded per run before the update
    expect(kioskAfterUpdate(1001)).not.toEqual(kioskAfterUpdate(2002)); // actual: identical
  });
});
