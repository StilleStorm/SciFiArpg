/**
 * Q1 bug hunt: przesyłka. How many runs an awizo waits at the base paczkomat depends on how it got there.
 * The contract (items/delivery.ts header, ARCHITECTURE "Przesyłka"): an awizo not collected goes to the base when the run ends and
 * goes back to the sender after two more runs (`AWIZO_RUNS_AT_BASE`); the base card prints `runsLeft`.
 */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRng } from '../core/rng';
import { AWIZO_RUNS_AT_BASE } from '../balance/loot';
import { defaultPlan, newCampaign } from '../world/campaign';
import { createRun, type RunState } from '../world/run';
import { bindDelivery, issueAwizo, runsLeft, settleAwizos } from './delivery';
import { makeSetPiece } from './setPieces';
import type { Item } from './types';

const planned = (seed: number, planet: number): RunState => createRun(seed, { plan: { ...defaultPlan(newCampaign(), 'normalny', seed), planet }, pageCount: 5 });
const piece = (seed = 1): Item => {
  const p = makeSetPiece(createRng(seed), 'obieg', 6, 0);
  if (!p) throw new Error('no piece');
  return p;
};

describe('Q1 awizo: every parcel gets the same stay at the base', () => {
  // Q1-3: an awizo sent "do paczkomatu w bazie" during a run (no kiosk ahead, page 0) already ages when that run ends, so it is
  // returned one run earlier than a parcel addressed to a page of the same run: the player gets one base visit instead of two.
  it('Q1-3 a parcel sent to the base during a run waits as long after that run as one sent to a page', () => {
    const s = planned(21, 1);
    const bus = createBus();
    bindDelivery(bus, () => s);
    const toPage = issueAwizo(s, piece(1), 3);
    const toBase = issueAwizo(s, piece(2), 0); // sendByPost with paczkomatPage(s) === 0 ('economy.paczkomat.sentBase')
    bus.emit('run:ended', { outcome: 'ukonczono' });
    expect(runsLeft(toPage)).toBe(AWIZO_RUNS_AT_BASE);
    expect(runsLeft(toBase)).toBe(runsLeft(toPage)); // actual: 1 vs 2
  });

  // Q1-3 (second path): a ticket given up at the desk ("Nowe zgłoszenie"): its page awizo moves to the base only when the next
  // ticket starts (`run:started` with another seed), and then ages when that ticket ends. It was "away" during the one base
  // visit in between, so the player sees it at the base for one run only.
  it('Q1-3 a given-up ticket\'s parcel gets two runs at the base after it reaches the base', () => {
    const s = planned(22, 1);
    const bus = createBus();
    bindDelivery(bus, () => s);
    const a = issueAwizo(s, piece(3), 3);
    bus.emit('run:started', { seed: s.seed + 1 }); // the next ticket: the parcel is now at the base
    expect(a.page).toBe(0);
    bus.emit('run:ended', { outcome: 'zgloszenie' }); // that ticket ends: first base visit with the parcel claimable
    expect(runsLeft(a)).toBe(AWIZO_RUNS_AT_BASE); // actual: 1
  });

  it('contract: a page parcel is filed at the base on the first end, returned at the end of the AWIZO_RUNS_AT_BASE-th next', () => {
    const p: { awizos?: ReturnType<typeof issueAwizo>[] } = {};
    const s = planned(23, 1);
    const a = issueAwizo(s, piece(4), 2);
    p.awizos = [a];
    expect(settleAwizos(p)).toEqual([]);
    expect(a.page).toBe(0);
    for (let i = 1; i < AWIZO_RUNS_AT_BASE; i++) expect(settleAwizos(p)).toEqual([]);
    expect(settleAwizos(p)).toEqual([a.item]);
    expect(p.awizos).toBeUndefined();
  });

  it('contract: the same seed starting again (a bookmark resumed) keeps a page parcel on its page; a Komisja parcel has no seed', () => {
    const s = planned(24, 1);
    const bus = createBus();
    bindDelivery(bus, () => s);
    const a = issueAwizo(s, piece(5), 2);
    const k = issueAwizo(s, piece(6), 0, true);
    expect(a.seed).toBe(s.seed);
    expect(k.seed).toBeUndefined();
    expect(k.komisja).toBe(true);
    bus.emit('run:started', { seed: s.seed });
    expect(a.page).toBe(2);
    expect(k.page).toBe(0);
  });
});
