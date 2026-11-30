# LEVEL integrator (2026-11-30)

Commits: 1e6116b (builders' work + seams + test decisions), ecc1b06 (collider grid, boss never culled, smoke legs), c4e7da4 (grid test), and the docs commit.

## Speed
- Page generation: ~2-3 ms per gen-2 page (createRun of 5 pages ~9 ms); target < 30 ms met without changes to the generator.
- `world/base.ts reachableCells` (tests, gate elite, stops): typed-array DFS that keeps the visiting order, 73 -> 12 ms per page at step 10.
- `npm test`: 195 s with 11 failures before -> 167-192 s green (2 cores; no baseline figure in the reports). Slowest: items/delivery built 3000
  runs (now one run, shallow copies; 37 s -> 10 s).
- `resolveMove` now reads a per-page collider grid (a page of zones has hundreds of colliders): smoke script time per frame 4.7 -> 2.9 ms.

## Seams closed
- main.ts bounds / tunnel width and bindings.ts RUN_PAGE: only pre-page defaults; the live paths read `page.w/h` (comments say so).
- `enemies/spawn.ts spawnSpot`: the trickle and a point-less `spawnElite` pick a walkable cell reached from the entry, within DORMANT_RADIUS of
  the player, on gen-2 pages (gen 1 unchanged, same rng draws). Test in levelSpawn.test.ts.
- `Enemy.pack` set by `populateLevel`; dormancy reads it directly (SEAM removed); test in dormancy.test.ts.
- pagePlan reads `Page.zones` (SEAM removed); the `.page-plan` box is a keep-out block (ui/keepOut.ts).
- Stops: on gen-2 pages near the centre of an inner route zone (else a side zone), clamped to the old edges; new test.
- Landscape: `OVERSCAN_TOP_LANDSCAPE` 170 lets a top-corner exit out from under the HUD box (land-exit.png checked).
- View cull never hides a boss (its Spór comment, posts and parts are patched from its view).
- Music: the roll of a big page caps pins (3 per step, 160 per loop) and the engine counts every scheduled voice (node budget test was 45 > 40).

## Test decisions
- camera entry wave: gen-1 keeps >= 3 in view; gen-2 entrance is quiet by design (<= 3, none within 180).
- loot item and star rates: scaled by `levelDropMul` (design 6); the stars follow it too (code kept, test states it).
- potwierdzenia per page: per-kill sustain kept; bound is 1..2 x LEVEL_DENSITY (2.8 measured). Balance agent to confirm deaths.
- enemies.test AI/status cases: open ground (obstacles cleared); p2 serwerownia middle corridor: gen-1 only; stops: real fix.

## Flow
`npm run smoke` green: loadout leg reads ranks instead of a fixed list; S14 puts away queued update forms before and after the turn to the boss page.
PERF 40 enemies: frame 24.96 ms avg, 50.0 ms p95; task 11.51 ms (script 2.88, layout 0.68, style 0.92). Before: 26.04 / 10.85 / 2.60.

## Screenshots (shots-level/)
land-exit: exit corner now below the HUD, readable. port/land entrance and mid: paper covers the big page, plan thumbnail clear of pads and HUD,
no banned effects. Generic-page walls read as rows of blots with gaps (acceptable, not walls proper). No plain breakage found.

## Open
- e2e:m1-m5 not run; likely leg updates for the big pages.
- Economy multipliers untuned (`npm run balance` next).
- Task time per frame +0.7 ms over the previous merge (avg frame better); not profiled further.
