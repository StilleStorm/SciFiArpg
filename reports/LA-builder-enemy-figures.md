# LA2 enemy-figures (builder report, 2026-11-30)

## Files changed
- `src/enemies/partsBase.ts`: `Art.paper` (closed shapes filled with paper, under the strokes; merged by `mergeArt`), `ArmPart`, `ArmSlot`, `partHash(seed, salt)` (pure integer hash, no rng).
- `src/enemies/partsDevices.ts`: redrawn. Detail kit (`rivets`, `rivetsV`, `pipe`, `dial`, `vent`, `patch`, cross-hatch); every body has 3 variants via `draw(v)` (2-3 details each) and cross-hatching on its shaded side; fridge h 45 -> 40 and paczkomat h 52 -> 42 (3 locker rows), so the trunk is small on long legs. Legs: stilts 26-44 with knee pin, ankle and a two-stroke claw foot; wheels on a 4-unit crown fork; treads raised on braced struts; spring with end plates. New `DEVICE_ARMS`: jointed two-segment arm ending in pincer, plug, funnel, crank or rubber stamp (3 poses).
- `src/enemies/partsNotices.ts`: tier-1 `card` redrawn as a paper slip (overshooting strokes, hatched dog-ear, torn foot on odd variants, mouth with teeth, eyes under a typed brow, hatched/cross-hatched right edge, arm holding a hand bell or a megaphone, paperclip / drawing pin / tag on a string, three legs on every 4th variant). All from the existing `variant` (0-11).
- `src/enemies/partsBosses.ts`: `paper` fill on Prototyp's trunk, the captcha sheet, the Ankieta board and the Wizualizacja frame (grid/floor/minions no longer show through).
- `src/enemies/parts.ts`: `ARMS`, `armById`.
- `src/enemies/assemble.ts`: `DEVICE_HEIGHT_MAX = 96`, `heightMaxOf(family)`; device leg target maps the same single `len` roll onto 74-90 (others unchanged 60-74); `Assembly.arms?` filled by `armsOf(seed)` (hash, no rng); boss drawn scales prototyp 1 -> 1.65, weryfikacja 1.3 -> 1.7, ankieta 1.15 -> 1.7, wizualizacja 1.1 -> 1.3, hipoteza 1.4 -> 1.9 (radii untouched, they are literal). `LayoutLayer.role`, `Layout.anchorAt/bodyHw/bodyTop`; arm layers.
- `src/enemies/enemies.test.ts`: height test uses `heightMaxOf(f)` instead of `HEIGHT_MAX` (one import, one assertion, title).
- `src/render/enemyFigures.ts`: pen hierarchy (world units after scale: common 1.85/1.25, elite 2.1/1.3, boss 2.4/1.35, written as width/scale so a big figure is not fat); scaled copies of `#hatch` for figures over 1.45x (`hatch-kNN`, made once, cloned from index.html's pattern); existence: body contour solid, dashes (on >= 6, off <= 4.5 world units) only on legs/thin/head/decos/arms, plus a thin offset ghost contour; opacity floor boss 0.75, common 0.55; boss wash radius x0.8 and no bonus (E10); boss ground line (two wobbly strokes 1.4x body width + 8-10 ticks); boss name plate (Michroma 14, letter-spacing 2.4, rules above/below sized to the measured word, paper between them; survey step-aside moves the whole plate); elites drawn x1.17 more (`ELITE_PROMOTE`, drawing only), a pennant on a mast or a hanging seal (hash-picked), a ruled double line sized to the caption, caption halo 4; named elite: name in Michroma capitals on one line, the rest in italic Garamond; pack bracket wider and 1.3.

## Findings
- Done: E1 (scale, contour, plate, ground line), E2 (a-d), E3, E4 + R1 incl. REDO frames (Hipoteza/Wizualizacja findable, Weryfikacja sheet on paper over the grid), E6 (enemy side), E10 (cap variant), E7 partly.
- Not done: E7 caption stacking of neighbouring elites (needs cross-figure placement; fits R2(d)'s caption layer in LB1); E7 "head + 3 decos" for elites (assembly does not know the elite flag; the insignia + scale + pen do the promoting instead); E1 scale for wizualizacja kept at 1.3, not 1.7 (see SEAM).

## Seed / snapshot impact
- No rng roll added or removed; arms, insignia and body variants come from `partHash` or the existing `variant`. Collision radii, reach, stats unchanged (device radius depends on body.w only; bosses' radii are literals).
- Moved on purpose (drawing only): device `legLen`/`height` (taller), device head/top-deco drop now against 96, card `rise` 4 -> 6; boss `Assembly.scale`. Wygenerowane `scale` untouched (still capped by HEIGHT_MAX 80).

## SEAMs
- `src/enemies/bosses.ts` `BOSS_WIZUALIZACJA_TOP` (190): the frame is now drawn 116 x 1.3 x 1.2 = 181 tall; raise to ~210 so it clears the landscape HUD (p9 `l-boss-post.png`, E13). Other bosses have no top clamp; the drawn top is `-0.52 x height x scale x 1.2` above the position.
- `src/enemies/families.ts` `ELITE_SCALE` could become 1.35 and `ELITE_PROMOTE` in enemyFigures.ts dropped (render-only constant either way).
- LB1: boss name plate is still under the feet (E14) and wider now; it overlaps the post ring/hero in portrait. Elite captions should move to the caption layer (R2 d) to stop neighbours overprinting.

## New i18n keys
None.

## PNGs for the look reviewer
- `shots-la2/enemies/family-urzadzenia.png`
- `shots-la2/enemies/family-wygenerowane.png`
- `shots-la2/enemies/family-powiadomienia.png`
- `shots-la2/enemies/boss-wygenerowane.png` and `boss-powiadomienia.png` (REDO frames)
- `shots-la2/enemies/elites.png`, `shots-la2/s24p6/p-boss-row.png`

## Honest read
Wygenerowane now read as creatures with a whole outline (was: dash noise); Hipoteza and Weryfikacja are findable and have presence. Devices have arms, tools, rivets and long legs; they are still boxier than Mróz (the trunks are appliances). Tier-1 Powiadomienia read as ink slips with mouths, not toasts. Elites are bigger and flagged, but packs still pile captions. No ban-list item seen (no gradient/glow/shadow; red only in strikes).
