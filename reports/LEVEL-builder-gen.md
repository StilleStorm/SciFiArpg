# LEVEL builder `level-gen` (2026-11-30): pages as levels, generation side

Decisions 1, 2, 3, 6, 7 of reports/LEVEL-direction.md. Not committed.

## Files
Created
- `src/balance/level.ts`: LEVEL_GEN=2, LEVEL_PAGE_W/H=2400/3000, grid 3x4, ROUTE 4-6, SIDE 1-2, DOOR_W=220, FLOOD_BODY=30, FLOOD_CELL=20, LEVEL_DENSITY=2.2, PACK_SIZE 4-7, PACKS_PER_ZONE 1-2, QUIET 0-3, SIDE_ELITE_CHANCE=0.5, LEVEL_XP_MUL=0.6, LEVEL_DROP_MUL=0.65, DORMANT_RADIUS=900; `levelXpMul(gen, tier)`, `levelDropMul(gen, tier)` (commons only). Re-exported from `src/balance/index.ts`.
- `src/world/zones.ts`: `Zone`, `planZones` (route by enumerating simple grid paths entrance cell -> exit corner cell, length 4-6; dead-end side cells off inner route cells, never touching each other; borders with doors), `rerollDoors`, `blockedSpan`, `flood` (rasterised, body 30), `reached`, `reachedNear`, `zoneReach`, `inSight`.
- `src/world/levelPage.ts`: `generateLevelPage` (walls from the location's wall / wallSide props, else its solid props in turn, blots on a generic page; every gap other than the door filled with a blot kept out of the door; exit line of sight re-rolls the doors; flat marks, kiosk in the middle route zone, a landmark at each zone's middle (desk row / largest solid prop / big inked mark), 3-5 clutter per zone clear of doors; flood fill must reach the exit and >=25% of every zone, else clutter by the doors goes, then all clutter, then doors re-roll), `sheetZone`.
- `src/world/levelSpawn.ts`: `planEncounters` (pure) and `populateLevel`.
- Tests: `src/world/zones.test.ts`, `src/world/levelSpawn.test.ts`.

Edited (mine)
- `src/world/pages.ts`: `Page.gen`, `Page.zones` (required); `PagePlan.gen?`; `generatePage` dispatches to `generateLevelPage` for every non-last page (last = boss page stays gen 1, 1200x1600, one sheet zone); `cornerPoint(c, w?, h?)`, `arrivalPoint` and `pickExitCorner` exported and size-aware; `placeContent` site takes `w,h,prefer,zones,reach` (gen 2: teczki/seal/event try the side zones first, then zones other than the entrance, only reachable spots).
- `src/world/pageTurn.ts` `populatePage`: gen-2 page -> `populateLevel`; the old path is untouched for gen 1 (boss page).
- `src/world/base.ts`: base page gets `gen: 1, zones: [sheet]`; `reachableCells` rasterises the colliders once (same rule, same traversal order) instead of testing every collider per cell (was ~14M ops per call on a big page: stops/gate tests took 48 s, and `spawnGateElite` would hitch at populate).
- `src/world/stops.ts` `placeStop`: the first half of the first pass draws candidates inside side zones.
- `src/save/bookmark.ts`: `Bookmark.gen?`; `bookmarkOf` writes LEVEL_GEN; `toBookmark` keeps a finite gen. No SAVE_VERSION bump (optional field). Resume behaviour unchanged: an old (gen-less) bookmark resumes at the entry of the same page index on the new layout.
- `src/heroes/layer.ts` (xp point): `Math.round(xpForKill(tier) * levelXpMul(s.page.gen, tier))`.
- `src/systems/loot.ts` `dropLoot` (drop point): `mul = law.lootMul * levelDropMul(s.page.gen, source)` (affects the common item roll only; guaranteed drops, elites, named, boss, teczki unchanged).

## Contract as built (for `level-runtime`)
`Page.gen: number` (2 on run pages, 1 on boss page, finale, base); `Page.zones: { id; x; y; w; h; kind: 'route' | 'side'; order }[]`, zone rects are the 800x750 grid cells; route zones ids 0..n-1 with order = id, entrance zone 0, the exit's corner cell last; side zones follow with order = the order of the route zone they hang off. Gen-1 pages carry one route zone covering the sheet. `Page.exit` unchanged (corner point at inset, on the page's own w/h). Enemies carry nothing new. `DORMANT_RADIUS` lives in balance/level.ts.

## Numbers (measured)
- Old planWaves total 7..13 per page -> ~15..29 on a page of zones; with the 4-pack floor and one pack per later route zone, the mean ratio over the test's realistic waves is between 1.7 and 3.0 (test band; small early pages run above 2.2). Side packs are only added while the count pays for them.
- Generation: 200 pages across all 10 location types + generic, all 5 entry kinds pass reachability, sealed unused cells, exit out of sight; whole 200-page test runs in under a second (well under 30 ms per page).
- Economy caveat for the lead: 2.2x enemies x 0.65 common-drop chance = 1.43x common drops per page, and 2.2 x 0.6 = 1.32x common xp per page, before the bot-time target is checked. Decision 6 says tune only these multipliers; I did not tune (no bot run possible in the budget).

## Places outside my files that assume 1200x1600 (not edited)
- `src/main.ts:80` `const bounds = { w: PAGE_W, h: PAGE_H }`; `src/main.ts:653` fallback `PAGE_W`.
- `src/render/bindings.ts:24` `RUN_PAGE = { w: PAGE_W, h: PAGE_H, inset }` (and its comment line 17).
- `src/enemies/spawn.ts` `trickleSpawn` -> `spawnEnemy` and `spawnElite` without `around`: random points over the whole page, which on a gen-2 page can fall in a sealed unused cell or far beyond the dormancy radius. SEAM (enemies owner): pick a point inside a zone (`page.zones`) near the player.
- `src/enemies/spawn.ts` `spawnEntryWave` is no longer used on gen-2 pages (quiet entrance); smoke legs that expect 3 enemies in view on entering a run page will see 0-3.
- `src/audio/hook.ts:102` takes `generateRunPages(...)[1]` (now a gen-2 page) for a preview; harmless, noted.
- `colliders()` for kind 'gate' uses `PAGE_W/2, PAGE_H/2` to orient the arc: still correct for corners of any page >= 1200x1600, left as is.

## Tests
- New: reachability of exit and every zone + sealed unused cells + exit out of sight + content reachable, 200 seeds x all location layout kinds (and generic); zone counts and route order; boss page gen 1; gen 1 on request; determinism (page and run); quiet entrance, pack sizes, one+ pack per later route zone, density band; multipliers; bookmark gen round-trip and old-bookmark resume at the entrance.
- Updated with reason: `pages.test.ts` (exit corner and page-0 entry on the page's own w/h), `save/bookmark.q1.test.ts` (bookmark now carries gen), `balance/sinks.test.ts` (its per-kill rows model the old page: sim page set to gen 1, the multiplier is pinned in levelSpawn.test), `pageTurn.test.ts` (3-in-view entry rule only on gen-1 pages: the entrance is quiet by design), `generation.q2.test.ts` (its private per-cell flood replaced by `reachableCells`, too slow on big pages).
- Green: `npx tsc --noEmit`, `npm run lint:rules`, src/balance, src/save, src/world except the planets folder (p3, p6, p7, p9 seen green; the other planet files not seen: the shared 2-core runner hit my 100 s command limit). `generation.q2.test.ts` passes but needed a 90 s test timeout here; it may exceed vitest's default 5 s in the full suite (it builds every planet's run of big pages).

## Unfinished
- Planet test files other than p3/p6/p7/p9 not observed green; full `npm test`, smoke and screenshots not run (budget).
- Economy multipliers untuned (no bot run).
- `generation.q2.test.ts` duration under the default timeout not verified.
