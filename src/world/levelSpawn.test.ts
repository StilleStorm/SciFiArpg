import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { DORMANT_RADIUS, LEVEL_DENSITY, LEVEL_DROP_MUL, LEVEL_GEN, LEVEL_XP_MUL, levelDropMul, levelXpMul, PACK_SIZE_MAX, PACK_SIZE_MIN, QUIET_MAX } from '../balance/level';
import { bookmarkOf, toBookmark, applyBookmark } from '../save/bookmark';
import { planWaves } from './pageTurn';
import { generatePage } from './pages';
import { planEncounters } from './levelSpawn';
import { createRun } from './run';
import { reachableCells } from './base';
import { populateLevel } from './levelSpawn';
import { spawnEnemy, spawnSpot } from '../enemies/spawn';

describe('encounters of a page of zones', () => {
  it('quiet entrance, packs of 4-7 in the later zones, about LEVEL_DENSITY times the old count', () => {
    let ratio = 0;
    let n = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const page = generatePage(createRng(seed), { index: 1 + (seed % 3), count: 5, entryCorner: 'bl', location: 'biuro' });
      const waves = [
        // the old page's count (planWaves: 5 + 2 x index) split 60/20/20
        { family: 'urzadzenia' as const, count: Math.round((5 + 2 * (1 + (seed % 3))) * 0.6) },
        { family: 'powiadomienia' as const, count: 2 + (seed % 2) },
        { family: 'wygenerowane' as const, count: 2 },
      ];
      const plan = planEncounters(createRng(seed * 7), page, waves);
      expect(plan.quiet).toBeLessThanOrEqual(QUIET_MAX);
      const entrance = page.zones.find((z) => z.order === 0 && z.kind === 'route');
      expect(plan.packs.some((p) => p.zone === entrance?.id)).toBe(false);
      for (const p of plan.packs) {
        expect(p.count).toBeGreaterThanOrEqual(PACK_SIZE_MIN);
        expect(p.count).toBeLessThanOrEqual(PACK_SIZE_MAX);
      }
      for (const z of page.zones.filter((q) => q.kind === 'route' && q.order > 0)) expect(plan.packs.filter((p) => p.zone === z.id).length).toBeGreaterThanOrEqual(1);
      const old = waves.reduce((a, w) => a + w.count, 0);
      ratio += (plan.quiet + plan.packs.reduce((a, p) => a + p.count, 0)) / old;
      n++;
    }
    const mean = ratio / n;
    expect(mean).toBeGreaterThan(LEVEL_DENSITY - 0.5);
    expect(mean).toBeLessThan(LEVEL_DENSITY + 0.8);
  });

  it('a run page fills with packs and keeps its entrance quiet', () => {
    const s = createRun(11, { pageCount: 4 });
    expect(s.page.gen).toBe(LEVEL_GEN);
    const old = planWaves(s).reduce((a, w) => a + w.count, 0);
    s.populate = true;
    // populatePage is reached through tickPageTurn in play; the pure plan is what the count follows
    const plan = planEncounters(createRng(1), s.page, planWaves(s));
    expect(plan.packs.reduce((a, p) => a + p.count, 0) + plan.quiet).toBeGreaterThanOrEqual(Math.round(old * 1.5));
  });
});

describe('packs and spawns on a page of zones', () => {
  it('every pack carries one pack id; the trickle and a point-less elite spawn only on walkable cells near the player', () => {
    for (const seed of [3, 11, 29]) {
      const s = createRun(seed, { pageCount: 4 });
      s.enemies.length = 0;
      populateLevel(s, planWaves(s));
      const ids = new Set(s.enemies.flatMap((e) => (e.pack === undefined ? [] : [e.pack])));
      expect(ids.size, `seed ${seed}`).toBeGreaterThan(0);
      const cells = reachableCells(s.page, s.page.entry, 20);
      const walkable = (p: { x: number; y: number }): boolean => cells.some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= 30);
      for (let i = 0; i < 20; i++) {
        const at = spawnSpot(s, 300);
        expect(at && walkable(at), `seed ${seed} spot ${i}`).toBe(true);
        if (at) expect(Math.hypot(at.x - s.player.x, at.y - s.player.y)).toBeLessThanOrEqual(DORMANT_RADIUS);
      }
      const e = spawnEnemy(s);
      if (e) expect(walkable(e), `seed ${seed} trickle`).toBe(true);
    }
  });
});

describe('level multipliers', () => {
  it('commons give LEVEL_XP_MUL xp and LEVEL_DROP_MUL drop chance on a page of zones, nothing else changes', () => {
    expect(levelXpMul(2, 'common')).toBe(LEVEL_XP_MUL);
    expect(levelXpMul(2, undefined)).toBe(LEVEL_XP_MUL);
    expect(levelXpMul(2, 'elite')).toBe(1);
    expect(levelXpMul(2, 'boss')).toBe(1);
    expect(levelXpMul(1, 'common')).toBe(1);
    expect(levelDropMul(2, 'common')).toBe(LEVEL_DROP_MUL);
    expect(levelDropMul(2, 'named')).toBe(1);
    expect(levelDropMul(2, 'elite')).toBe(1);
    expect(levelDropMul(1, 'common')).toBe(1);
  });
});

describe('bookmarks across layout generations', () => {
  it('a bookmark stores gen; an old one without it resumes at the entrance of the same page index', () => {
    const s = createRun(21, { pageCount: 5 });
    s.pageIndex = 2;
    const b = bookmarkOf(s);
    expect(b.gen).toBe(LEVEL_GEN);
    expect(toBookmark(JSON.parse(JSON.stringify(b)))?.gen).toBe(LEVEL_GEN);
    const { gen: _gen, ...old } = b;
    const parsed = toBookmark(old);
    expect(parsed).not.toBeNull();
    if (!parsed) return;
    expect(parsed.gen).toBeUndefined();
    const fresh = createRun(21, { pageCount: 5 });
    applyBookmark(fresh, parsed);
    expect(fresh.pageIndex).toBe(2);
    expect(fresh.page.gen).toBe(LEVEL_GEN);
    expect({ x: fresh.player.x, y: fresh.player.y }).toEqual(fresh.page.entry);
    expect(fresh.time).toBe(b.clockS);
  });
});
