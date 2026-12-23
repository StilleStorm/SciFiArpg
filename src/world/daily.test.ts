import { describe, expect, it } from 'vitest';
import { withBookmark, withCharacter, settleRun } from '../save/autosave';
import { defaultMeta } from '../save/save';
import { SLOTS } from '../items/types';
import { openTunnel } from './tunnel';
import { createBus } from '../core/events';
import { DAILY_PAGES, DAILY_PICKS, DAILY_PLANETS, dailyCharacter, dailyFor, dailyKey, dayOf, enterResult, fitDaily, GRADE_AT, gradeOf, scoreOf, shiftDay, streakOf, toBook, type DailyBook } from './daily';
import { createRun, type RunState } from './run';

const KEYS = Array.from({ length: 400 }, (_, i) => shiftDay('2026-12-01', i));
const start = (key: string): RunState => {
  const d = dailyFor(key);
  const s = createRun(d.seed, { daily: { key }, plan: d.plan, pageCount: d.pageCount, heroId: d.heroId, character: dailyCharacter(d), ticketNumber: d.number, office: true });
  fitDaily(s, d);
  return s;
};

describe('the ticket of a day', () => {
  it('is a pure function of the date', () => {
    expect(dailyKey(new Date(2026, 11, 3, 23, 59))).toBe('2026-12-03');
    for (const k of KEYS.slice(0, 5)) expect(dailyFor(k)).toEqual(dailyFor(k));
    expect(dailyFor('2026-12-01').number).toBe(1);
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(Number.isNaN(dayOf('wczoraj'))).toBe(true);
  });

  it('brings another applicant and another planet every day, and leaves nobody out', () => {
    const all = KEYS.map(dailyFor);
    for (let i = 1; i < all.length; i++) {
      expect(all[i]?.heroId, KEYS[i]).not.toBe(all[i - 1]?.heroId);
      expect(all[i]?.plan.planet, KEYS[i]).not.toBe(all[i - 1]?.plan.planet);
    }
    expect(new Set(all.map((d) => d.heroId)).size).toBe(5);
    expect(new Set(all.map((d) => d.plan.planet)).size).toBe(DAILY_PLANETS);
    expect(new Set(all.map((d) => d.seed)).size).toBe(all.length);
  });

  it('fits the applicant the same way each time: level, five things, updates in, two left to choose', () => {
    for (const k of KEYS.slice(0, 10)) {
      const [a, b] = [start(k), start(k)];
      const d = dailyFor(k);
      expect(a.player.level).toBe(d.level);
      expect(a.hero.pendingLevels).toBe(DAILY_PICKS);
      expect(SLOTS.every((slot) => a.player.equipment[slot])).toBe(true);
      expect(Object.values(a.hero.upgrades).reduce((n, r) => n + r, 0), k).toBeGreaterThan(0);
      expect([a.hero.upgrades, a.player.equipment, a.player.hpMax]).toEqual([b.hero.upgrades, b.player.equipment, b.player.hpMax]);
      expect(a.pageCount).toBe(DAILY_PAGES);
      expect(a.pages.every((p) => p.stop === undefined)).toBe(true);
    }
  });

  it('writes nothing into the file of a character and opens no tunnel', () => {
    const s = start('2026-12-23');
    const meta = defaultMeta();
    expect(withCharacter(meta, s)).toBe(meta);
    expect(withBookmark(meta, s)).toBe(meta);
    expect(settleRun(meta, s, 'ukonczono')).toBe(meta);
    expect(openTunnel(s, createBus())).toBe(false);
  });
});

describe('the score and the book', () => {
  it('counts answers above blows, and time only for a closed ticket', () => {
    const s = start('2026-12-23');
    s.kills = 50;
    s.pageIndex = 3;
    s.time = 420;
    s.dispute = { streak: 0, best: 12, until: 0, total: 40, top: 4 };
    const lost = scoreOf(s, false).total;
    const won = scoreOf(s, true).total;
    expect(lost).toBe(50 * 10 + 40 * 15 + 12 * 40 + 4 * 150 + 3 * 200);
    expect(won).toBe(lost + 200 + 1500 + 300 * 2);
    s.hero.deaths = 1;
    expect(scoreOf(s, false).total).toBe(lost - 150);
    expect(scoreOf({ kills: 0, pageIndex: 0, time: 5, hero: s.hero }, false).total).toBe(0);
    expect([0, ...GRADE_AT].map(gradeOf)).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('keeps the best of a day, counts every attempt, and reads back whatever the save holds', () => {
    let book: DailyBook = {};
    const enter = (key: string, score: number) => {
      const r = enterResult(book, key, { score, won: score > 500, row: 3, instance: 1 });
      book = r.book;
      return r;
    };
    expect(enter('2026-12-22', 700).record).toBe(true);
    expect(enter('2026-12-22', 300)).toMatchObject({ record: false, before: 700 });
    expect(book['2026-12-22']).toEqual({ score: 700, won: true, row: 3, instance: 1, tries: 2 });
    expect(streakOf(book, '2026-12-23')).toBe(1);
    enter('2026-12-23', 10);
    expect(streakOf(book, '2026-12-23')).toBe(2);
    expect(streakOf(book, '2026-12-25')).toBe(0);
    expect(toBook(JSON.parse(JSON.stringify(book)))).toEqual(book);
    expect(toBook({ wczoraj: { score: 4 }, '2026-12-01': 7, '2026-12-02': { score: 'x' } })).toEqual({ '2026-12-02': { score: 0, won: false, row: 0, instance: 0, tries: 1 } });
    expect(toBook(null)).toEqual({});
    for (let i = 0; i < 90; i++) enter(shiftDay('2027-01-01', i), 5);
    expect(Object.keys(book).length).toBe(60);
  });
});
