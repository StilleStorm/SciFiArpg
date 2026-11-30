/**
 * Q1 bug hunt: bookmarks across a save, an archive file and a raised CAMPAIGN_LAST; stop-post and finale bookmarks.
 */
import { LEVEL_GEN } from '../balance/level';
import { describe, expect, it } from 'vitest';
import { CAMPAIGN_LAST, LEGACY_FINALE_LAST, closeTicket, newCampaign, toCampaign } from '../world/campaign';
import { createRun } from '../world/run';
import { acceptTicket } from '../world/base';
import { planStopTravel, withStop } from '../world/stops';
import { exportText, parseArchive } from './export';
import { bookmarkOf, toBookmark } from './bookmark';
import { migrate, toStored } from './save';

const LAW = 'parzystosc';

/** A v3 save written when the campaign was LEGACY_FINALE_LAST planets long, Zakończ pressed during the return ticket (the finale). */
function oldFinaleSave(): Record<string, unknown> {
  const closed = Array.from({ length: LEGACY_FINALE_LAST }, (_, i) => i);
  return {
    version: 3,
    characters: [
      {
        id: 'c1',
        name: '0001',
        character: { heroId: 'pralka', level: 30, campaign: { current: 0, closed, finalTicket: true, caseClosed: false, extras: 0, cards: { opening: true, chapters: closed, finale: true } } },
        bookmark: { version: 1, ticketNumber: 48230, seed: 777, pageIndex: 0, lawId: LAW, clockS: 95, planetName: 'X', pageCount: 1, plan: { kind: 'final', planet: 0, priority: 'normalny', lawId: LAW } },
        history: [],
        archive: [],
      },
    ],
    activeCharacterId: 'c1',
  };
}

describe('Q1 bookmark vs a reopened case', () => {
  // Q1-2: toCampaign reopens a case whose return ticket was issued at a shorter CAMPAIGN_LAST (finalTicket -> false, current 6),
  // but the bookmark keeps `plan.kind 'final'`. The desk offers "Wznów zgłoszenie", enterBase takes `resume.plan`, and the
  // player fights the whole finale (~210-260 s) on a campaign that no longer has a return ticket: closeTicket ignores the win
  // (no case:closed, no advance), while main.ts:694 still prints the final footnote because it only checks plan.kind.
  it('Q1-2 a finale bookmark from before the reopen is not resumed as a finale the campaign cannot close', () => {
    const m = migrate(oldFinaleSave());
    const c = toCampaign(m.character?.campaign);
    expect(c.finalTicket).toBe(false); // reopened: planets LEGACY_FINALE_LAST.. come first
    const plan = m.bookmark?.plan;
    const winCounts = plan ? closeTicket(c, plan).caseClosed || closeTicket(c, plan).advanced !== null : true;
    expect(plan?.kind !== 'final' || winCounts).toBe(true); // actual: plan.kind 'final', the win closes nothing
  });

  it('contract: the legacy finale flag loads as LEGACY_FINALE_LAST, so the return card shows again at the longer LAST', () => {
    const m = migrate(oldFinaleSave());
    const c = toCampaign(m.character?.campaign);
    expect(c.cards?.finale).toBe(LEGACY_FINALE_LAST);
    expect(LEGACY_FINALE_LAST).toBeLessThan(CAMPAIGN_LAST);
    expect(c.current).toBe(LEGACY_FINALE_LAST);
  });
});

describe('bookmark contracts', () => {
  it('a bookmark with its plan, clock and page survives the save and the archive file byte for byte', () => {
    const m = migrate(oldFinaleSave());
    const text = exportText(m, new Date(0));
    const back = parseArchive(text);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.meta.bookmark).toEqual(m.bookmark);
    expect(exportText(back.meta, new Date(0))).toBe(text);
    expect(JSON.stringify(toStored(back.meta))).toBe(JSON.stringify(toStored(m)));
  });

  it('a damaged bookmark is clamped or dropped, never thrown', () => {
    expect(toBookmark({ ticketNumber: 1, seed: -1, pageIndex: 99, lawId: LAW, clockS: -5, pageCount: 4 })).toMatchObject({ seed: 0xffffffff, pageIndex: 3, clockS: 0 });
    expect(toBookmark({ ticketNumber: 1, seed: 1, pageIndex: 0, lawId: 'nope', clockS: 0, pageCount: 4 })).toBeNull();
    expect(toBookmark({ ticketNumber: 1, seed: 1, pageIndex: 0, lawId: LAW, clockS: 0, pageCount: 0 })).toBeNull();
    expect(toBookmark({ ticketNumber: 1, seed: 1, pageIndex: 0, lawId: LAW, clockS: 0, pageCount: 4, plan: { kind: 'bogus' } })?.plan).toBeUndefined();
  });

  it('a finale bookmark resumes on its one page with the clock restored', () => {
    const b = toBookmark({ ticketNumber: 5, seed: 31, pageIndex: 3, lawId: LAW, clockS: 40, pageCount: 1, plan: { kind: 'final', planet: 0, priority: 'normalny', lawId: LAW } });
    expect(b?.pageIndex).toBe(0);
    if (!b) return;
    const s = createRun(b.seed, { phase: 'base', resume: b });
    expect(s.pageCount).toBe(1);
    expect(s.plan?.kind).toBe('final');
    expect(acceptTicket(s)).toBe(true);
    expect(s.pageIndex).toBe(0);
    const run = createRun(b.seed, { resume: b });
    expect(run.time).toBe(40);
    // a bookmark now carries the layout generation (balance/level.ts LEVEL_GEN)
    expect(bookmarkOf(run)).toEqual({ ...b, planetName: run.ticket.planet, plan: { ...b.plan, lawId: run.ticket.lawId }, gen: LEVEL_GEN });
  });

  it('a stop-post bookmark leads the base exit to the stop page, and its page count covers the stop', () => {
    const c = { ...newCampaign(), current: 1, closed: [0] };
    const stops = withStop(undefined, 0, 6);
    const trip = planStopTravel(c, stops, 0, 6, { priority: 'normalny', level: 5, seed: 123, number: 48220 });
    expect(trip).not.toBeNull();
    if (!trip) return;
    expect(trip.plan.kind).toBe('travel');
    expect(trip.bookmark.pageCount).toBeGreaterThanOrEqual(7);
    expect(toBookmark(JSON.parse(JSON.stringify(trip.bookmark)))).toEqual(trip.bookmark);
    const base = createRun(trip.bookmark.seed, { phase: 'base', resume: trip.bookmark });
    expect(base.pageIndex).toBe(6);
    expect(base.pages[6]?.stop).toBeDefined();
    expect(planStopTravel(c, stops, 0, 4, { priority: 'normalny', level: 5, seed: 123, number: 1 })).toBeNull(); // not registered
  });
});
