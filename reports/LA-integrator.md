# LA integrator report (2026-11-30)

Inputs: reports/LA-builder-hero-figures.md, LA-builder-enemy-figures.md, LA-builder-page-props.md.

## Seams
- No `// SEAM:` comments were left in src.
- `BOSS_WIZUALIZACJA_TOP` (src/enemies/bosses.ts) went from 190 to 210. This only clamps where the boss moves. Radius, reach, numbers and rng are unchanged, and the hero contract snapshot is unchanged. Re-shot with scripts/shot-p9.mjs (/tmp/shots-p9/l-boss-post.png): the frame top still sits under the landscape HUD in that frame. The clamp doesn't cause this. The camera centres on the player, who stands 170 units below the boss, so the boss sits near the top of the view. The clamp helps only when the camera is at the page top (where 190 was already enough). Left open as E13 residual: the camera needs to look ahead toward a tall boss (LB).
- `ELITE_SCALE`/`ELITE_PROMOTE` were left as they are. Both are render-only and the builder marked them optional.
- Seed/collision check: the builders' "drawing only" claims hold. The contract snapshot did not change, every test passed, and assemble keeps the single `len` roll (only the device leg mapping changed, which is drawing). Bosses' radii are literals.

## Gate (exit codes)
`npm run check` 0, `npm run shot` 0, `npm run smoke` 0 (SMOKE PASSED, no page or console errors; PERF 27.0 ms avg, p95 50 ms, task 12.7 ms, under the parallel stream).

## Frame time, 40 enemies (REGRESSED, open)
- smoke PERF (DPR 2, vsync cap): 27.1 ms avg (task 13.5 ms) on the first run. Another stream was using the second core at the same time.
- A/B with the same harness, taking the min of runs: baseline HEAD build 18.4 ms, LA build 22 ms (capped). Uncapped: 15.4 vs 24 ms.
- Where it comes from: with no enemies both builds cost the same. The raster thread (DisplayItemList::Raster) is the bottleneck. The main thread is about 60% idle and JS is about 2 ms per frame. Bisect: all of it comes from LA2 (enemies). LA1 heroes and LA3 page print cost nothing measurable. Within LA2: new part geometry (Urządzenia path data +76%, arcs 23->53, subpaths 67->112; Powiadomienia +45%) is about +5 ms uncapped. enemyFigures render changes (pens, per-path dashes, ghost contour) are about +3.5 ms.
- Tried: merged each figure's layers into one path per stroke weight (paths per Urządzenie 16 -> 7, with a tested transform-baking helper). No measurable gain: the cost is geometry, not draw calls. It also changed the drawIn order and the hatch z-order, so it was reverted. Butt caps and miter joins: no gain. Removing the filter: the LA regression stays.
- Hiding single families or single stroke classes gave changes inside the ±3-5 ms noise from the parallel stream.
- Fix options for LB (need a look decision): fewer stroked small circles and arcs on devices (rivets as ink dots, simpler arms), drop the ghost contour on common Wygenerowane, then re-measure on a quiet machine.

## Screenshots
- shots/run.png: OK. Wygenerowane crowd overlaps (forced spawn). The elite rule and pennant mast cross the "wielokrotny" caption (E7 caption layer, open).
- shots/land-run.png: OK.
- shots/run-night.png: OK. Print, holes and figures are in night ink, and the blots are grey on dark.
- shots-la2/enemies/family-urzadzenia.png: OK. Arms and tools read.
- shots-la2/enemies/elites.png: elite captions overprint in a pack (E7, open).
- shots-la3/la3-base-wioska-hut-night.png: OK.
- /tmp/shots-p9/l-boss-post.png: Wizualizacja frame top under the HUD (E13 residual, above).
- /tmp/shots-p9/p-boss-phase2.png: the ODPOWIEDZIANO stamp overprints the boss plate under the feet (E14, LB1).
- The LA3 tour frames' page errors were from LA2 work in progress. Smoke now reports no page or console errors.

## Docs
ARCHITECTURE: figureKit additions and the hero pen constants, `render/pagePrint.ts drawPrint`, `ink.clearBlots` with the dried-blots layer, the assemble/Layout API (`heightMaxOf`, `DEVICE_HEIGHT_MAX`, `Layout.role/anchorAt/bodyHw/bodyTop`), and `BOSS_WIZUALIZACJA_TOP`.

## Open
Perf regression (above), E13 residual, E14, E7 caption stacking, H8.
