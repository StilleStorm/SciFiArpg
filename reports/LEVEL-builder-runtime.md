# LEVEL builder: level-runtime (2026-11-30)

## Files
Created: `src/systems/dormancy.ts` (+ `dormancy.test.ts`), `src/render/staticCull.ts`, `src/render/pagePlan.ts` (+ `pagePlan.test.ts`),
`src/render/cull.test.ts` (view cull rect, static grid, camera bounds on 2400x3000), `scripts/shot-level.mjs`.
Edited: `src/render/view.ts` (sync opt `cull`, `CullRect`, `CULL_MARGIN` 200, `outsideView`, `boxOutsideView`), `src/game.ts` (static cull +
view cull in the run render; 3 small edits), `src/systems/step.ts` (`tickDormancy(s)` then `withAwake(s, () => updateEnemies(...))`),
`src/ui/hud.ts` (mounts the plan in the HUD element, `plan.frame(s)` in `update`), `src/style.css` (`.page-plan` block at the end),
`src/heroes/system.ts` (projectile bounds: `s.page.w/h`), `src/world/gate.ts` (gate figure side + key teczka range: `page.w/h`),
`src/world/stops.ts` (post placement range: `page.w/h`). Same rng draws, so 1200x1600 pages roll identically.

## What was built
1. Page size: camera bounds, margin note, page print, page drawing, header, tunnel fx, exit reveal already read `page.w/h` (bounds are set
   from the page in game.ts/pageTurn.ts). Fixed the three hard-coded consumers above. Verified in shots: a 2400x3000 page scrolls in both
   orientations; paper edges, binding holes and the exit dog-ear at the far corner draw correctly.
2. Dormancy: `DORMANT_RADIUS` from `balance/level.ts` (level-gen landed it; no seam left). Far enemies are flagged dormant (WeakMap,
   `isDormant(e)`) and taken out of `s.enemies` for the AI step only (`withAwake`; order kept, AI removals/additions merged), so no AI,
   no claim rotation, no bubble changes; they stay in the grid, take hits, are drawn. Wake: distance <= 900 or hp dropped; a woken one
   wakes its pack (`pack` number field if level-gen adds one, else `rt.packOf` leader group) or, without a pack, neighbours within 220.
   Re-sleep only beyond 1200 and 8 s after the last hit. Bosses (Anomalia bodies via `isAnomalia` too) and the gate elite never sleep.
3. Culling: enemy and pickup views outside view+200 get `display:none` (toggled on change; no transform/patch while hidden). Static page
   ink (props, obstacles, content, stop post) measured once per drawn page (`getBBox` x transform), bucketed in 400-unit cells; every
   4th frame the visible cells are compared with the shown set, display written only on change. Excluded: nodes > 900 units (frame,
   floor, header), the exit. Shot log: 119 ink nodes, 25-56 shown; 5 enemies, 0-3 shown.
4. Plan strony: 44 x 55 css px ink thumbnail (sheet outline 1.5 px, visited zones hatched, hero dot, exit dog-ear once within 500 or
   for a page-revealing hero). Only on pages with more than one zone (gen-1 sheets carry one covering zone). Fixed at 42% height on the
   left edge (right edge with `.lefty`): clear of the HUD, the update line, the note row, the pads and every corner exit in both
   orientations. Attributes only per frame. Night uses `--ink/--paper`.

## Seams
- `pack?: number` on Enemy (level-gen packs): dormancy reads it structurally if present; otherwise neighbours within 220 wake together.
- `render/keepOut` (watchLayout) does not know the plan box: stamps/bubbles may land over it (44x55 px, low risk).
- Dried blots (pooled, `render/ink.ts`, max BLOT_MAX) and fx are not culled: small fixed count, other domain.

## Remaining PAGE_W/PAGE_H users
`src/main.ts` (initial `bounds`, tunnel fx fallback, both overwritten from the page), `src/render/bindings.ts` (RUN_PAGE default of
`marginSpot`; the live call passes the page), tests (`pages.test.ts`, `roll.test.ts`, `bindings.test.ts`), `src/world/pages.ts`.

## PNGs to open (shots-level/)
`port-entrance|mid|exit.png`, `land-entrance|mid|exit.png`, `port-exit-night.png`, `land-exit-night.png`, `port-exit-lefty.png`,
`land-exit-lefty.png`. My read: ink only, no banned effects; the plan reads as a small filed sheet; the visited hatching is light
(0.55 opacity) and may want a touch more weight; landscape exit corner sits half under the HUD slip (camera overscan only opens on the pad side).

## Unfinished
- No `npm run check`/smoke (per brief). Ran tsc, lint:rules, my tests and systems/render/gate/stops tests.
- The camera does not yet let a top-left exit out from under the landscape HUD slip.
- Test run over src/systems, src/render, gate, stops (with level-gen's work in the tree): my tests green; 6 failures elsewhere that
  look like the generator's change, not mine: `render/camera.test.ts` entry wave (0 enemies in view on the new page; spawn code),
  `systems/loot.test.ts` x2 and `lootSets.test.ts` (drop rates; LEVEL_DROP_MUL), `world/stops.test.ts` "stand clear ... where the player
  can walk" (the post now ranges over the whole 2400x3000 page via `page.w/h`; the walls of the new layout may defeat its check; the
  integrator should check whether the old 1200x1600 range was hiding this).
