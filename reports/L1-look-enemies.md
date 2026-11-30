# L1 look review: enemies, bosses, Spór, finale, planet backdrops

Bundle `dist-look/`, frames in `shots-L1-enemies/<script>/`, 2x DPR (780 px wide = 390 css px). 35 PNGs opened.
Overall: **FIX**, with four frames at **REDO** (boss not readable as a figure). No ban-list item found in this group
(no gradient, glow, shadow, blur, neon, emoji, icon font, sans-serif; three fonts only; red only on stamps, strikes, Racja,
"skreślono"). The failures are craft: the enemies are appliance boxes on short sticks, and no boss has presence.

## Findings, ranked by player impact

### E1. Bosses are the size of the hero and smaller than the furniture  (craft, L)
- PNG: `enemies/boss-urzadzenia.png`, `enemies/boss-wygenerowane.png`, `p9/p-boss-post.png`, `s24p6/p-boss-row.png`, `s23p5/l-boss-grid.png`
- Prototyp draws ~110 css px tall against a 75 px hero; a regal or locker row prop is 110-200 px. Wizualizacja is a 75 px frame.
  Boss name is 11 px Michroma, the same size as a HUD label. Nothing on the page says "boss".
- Source: `src/enemies/assemble.ts` `assembleBoss` (scale 1 / 1.3 / 1.15 / 1.1 / 1.4), `src/render/enemyFigures.ts` `buildFigure` (boss-name `readableUnits(9)`).
- Fix: boss `scale` to prototyp 1.9, weryfikacja 1.8, ankieta 1.8, wizualizacja 1.7, hipoteza 2.0 (radius scaled with it; body outline
  `stroke-width` 2.4 on the first `line` path of bosses only, so the contour is the heaviest line on the page). Boss name
  `readableUnits(15, 15)`, letter-spacing 3, on a ruled plate: one 1.2 rule above and below the word, 6 units wider than the text.
  Draw one ground line under every boss: two wobbly strokes 1.4x body width plus 8-10 short hatch ticks under it.

### E2. Urządzenia are boxes on stubs: not spindly, not assembled, no arms  (craft, L)
- PNG: `enemies/family-urzadzenia.png`, `enemies/elites.png`, `elite-packs/pack.png`, `shots/run.png`
- Body 22-52 units tall on legs of 11-30 (treads 11-15, wheels 12-19): proportions of a toy robot. Every body has `variants: 1`, so six
  paczkomats on a page are identical. No device has an arm, a hand, a hose or a tool; the hero has two arms. Head is one sad monitor.
  Mróz contraptions are a small trunk on long jointed legs with pipes, valves, cranks, rivet rows and something held.
- Source: `src/enemies/partsDevices.ts` (`DEVICE_BODIES`, `DEVICE_LEGS`, `DEVICE_HEADS`, `DEVICE_DECOS`), `src/enemies/assemble.ts` `assemble` (target 60-74, HEIGHT_MAX 80).
- Fix: (a) legs: stilts `lenMin 26, lenMax 44` with two joints (knee circle r 1.4 and an ankle, foot a 5-unit claw of two strokes);
  wheels on a 10-14 unit fork, not a stub; treads raised on two struts; raise `HEIGHT_MAX` to 96 and target to 74-90.
  (b) add a new part slot `arm` (0-2 per device, anchors `back`/`side`): jointed 2-segment arm 16-22 units ending in one of
  pincer, plug, funnel, crank handle, rubber stamp. (c) 3 variants per body via `draw(v)`: rivet row along one edge (ink dots
  r 0.5 every 3 units), a pipe elbow with flange, a dial with needle, a vent of 4-5 slits, a patch plate with 4 rivets; pick 2-3 per variant.
  (d) cross-hatch (second `hatchRect` with `flip`) on the shaded side of every body, not only one panel.

### E3. Powiadomienia tier 1 is a UI card, six identical  (craft + conformance edge, M)
- PNG: `enemies/family-powiadomienia.png`, `enemies/tiers.png`
- A rounded rectangle with two text rules, a bell tile and a badge, on two sticks: the commonest enemy on planet 1 is the barest
  drawing in the game and reads as a rendered toast with legs (DESIGN 3.3: "a notification is drawn in ink, never rendered as a
  real UI toast"). `card.draw` ignores `v`; all six are the same glyph. Tiers 2-4 (envelope, basket, telegram) are better and prove the gap.
- Source: `src/enemies/partsNotices.ts` `card`, `NOTICE_DECOS` (only badge and vibes).
- Fix: redraw `card` with `box()` overshoot corners (no Q-rounded corners), a dog-eared corner (hatched triangle), a torn lower edge
  on variant 1, a mouth with teeth across the lower third (as the envelope has), an arm holding a hand bell (variant 0) or a megaphone
  (variant 1), hatch on the right 5 units. Add decos: paperclip on top, a string with a tag, a pin. Legs: three for odd seeds.

### E4. Wygenerowane dissolve into dash noise; boss Hipoteza and Wizualizacja are unreadable  (craft, M)  REDO frames
- PNG: `shots/run.png`, `enemies/family-wygenerowane.png`, `enemies/boss-wygenerowane.png`, `p8/l-boss-arm.png`, `p7/p-boss.png`, `p9/p-boss-post.png`
- The whole figure (contour, fur, hatch, eyes) gets one `stroke-dasharray` at full 1.9 px weight; three overlapping bodies become a
  field of ticks, and at existence 0.3 the boss is ~30 loose dashes under a violet stain that is darker than the ink. In
  `p7/p-boss.png` the boss cannot be found on the page at all. S28c "simpler Wygenerowane": not solved, confirmed open.
- Source: `src/render/enemyFigures.ts` `patchEnemy` ("existence: opacity and dash pattern", dash set on `st.fig`), `src/enemies/partsGenerated.ts`, `addWash`.
- Fix: dash only the contour. Split `Art.line` of the family into `line` (silhouette, dashed by existence) and keep `thin`, `ink`,
  `hatch` solid: set the dasharray on the first path only, not on the group. Clamp `on` to >= 6 and `off` to <= 4.5. Boss opacity floor
  0.75 (now 0.6), common 0.55 (now 0.4). Boss wash bonus 0 for this family (the two 0.1-stronger washes drown the dashes).
  Give the unreal part a second device instead of more gaps: a thin (0.9) offset "ghost" copy of the contour 2.5 units up-right.

### E5. Boss fights are piles: Spór cards, bubbles, name, grid, props and minions on one spot  (craft + STATUS, M)  REDO frames
- PNG: `spor/land-1-prompt.png`, `spor/land-4-right.png`, `s14/p-boss-variant.png`, `finale-polish/l-phase3.png`, `s15/finale-phase1-form1.png`, `s24p6/p-boss-row.png`, `s23p5/l-boss-grid.png`
- Landscape: the three reply cards sit on the boss; only its antenna shows, the name reads "PRO". STATUS "Spór strip covers the boss
  in landscape": confirmed. Portrait p3: the stapler Prototyp is fully behind un-faded cards (STATUS S28b "strip fades over a boss it
  cannot clear": not happening here). Finale portrait: the faded cards overprint the page header and the boss comment bubble, three
  layers of grey type on each other. Ankieta: boss, ANKIETA name, survey row, two minions, a struck bubble, a hatched floor mark and a
  shelf prop in one 200 px patch. Weryfikacja: the body has no paper fill, the grid hatching runs through it and a minion stands inside it.
- Source: `src/ui/spor.ts` + `src/ui/landscape.css` (strip placement), `src/render/enemyFigures.ts` `buildGrid`, `syncSurvey`, `buildFigure`; `src/world/pages.ts` (boss page props).
- Fix: landscape: dock the strip to the left edge under the HUD form (x 12 px, top = HUD bottom + 8, width 300 px), never over the
  play centre. Portrait: when the strip would cover the boss rect, place it directly above the footnote line instead of fading it;
  never draw it at reduced opacity over the page header (hide the header for the Spór's duration). Bosses with a floor device
  (weryfikacja, ankieta): give the body's main box `fill: var(--paper)` and draw the grid/row in `under` with the hatched cells at
  stroke 0.6. Keep a prop-free disc of radius 170 units around the boss spawn on boss pages. Boss name always below every floor device.

### E6. No line-weight hierarchy between hero, enemies and props  (craft, S)
- PNG: `s24p6/l-page-archiwum-wide.png`, `s23p5/p-page-centrum-3.png`, `enemies/family-urzadzenia.png`
- Everything in `#world` is 1.6 (x1.2 = 1.9 px on enemies); props carry the same weight and larger area, so shelving and locker rows
  dominate the page and the figures. Enemy `thin` is 0.9 x 1.2 = 1.1 px, under the 1.25 minimum of DESIGN 3.2.
- Source: `src/style.css` `#page, #world, #fx` (stroke-width 1.6), `src/render/enemyFigures.ts` `addArt` (thin 0.9), prop builders in `src/render`.
- Fix: props contour 1.25, prop detail 1.0 at opacity 0.8; enemy contour 1.8 units, enemy thin 1.1 units (1.3 px); hero and bosses 2.2-2.4.

### E7. Elites and named elites do not look promoted  (craft, M)
- PNG: `enemies/elites.png`, `elite-packs/pack.png`, `elite-packs/named.png`
- An elite is the same drawing at 1.15 with two faint underlines; captions of neighbours run together ("nieuchronny domniemana")
  and a named elite's two-line name is overprinted by the next figure's legs and bubble. Pack bracket is 9 units wide, invisible.
- Source: `src/render/enemyFigures.ts` `buildFigure` (elite branch), `eliteCaption`; `src/enemies/families.ts` `ELITE_SCALE`.
- Fix: `ELITE_SCALE` 1.35; elites always get head + 3 decos + one extra part (a pennant on a mast or a wax seal hanging on a
  string, drawn in ink); underline becomes a ruled double line of full caption width. Caption on a paper plate (`fill: var(--paper)`
  rect behind, 2 units padding) so no stroke crosses it; captions of two elites closer than their widths stack (second one +14 units).
  Named elite: name in Michroma 11 px on one line, the tail in Garamond italic under it.

### E8. Claim bubbles still cover figures and each other; "nie na temat" lands on bodies  (craft + STATUS, M)
- PNG: `elite-packs/named.png`, `elite-packs/pack.png`, `enemies/claims.png`, `enemies/family-powiadomienia.png`, `s24p6/p-boss-row.png`
- A second bubble sits across the first speaker's body and caption; "nie na temat" is written through the bubble text and across a
  figure; a struck bubble lingers at ~40 % under the Ankieta. STATUS "bubbles vs each other": confirmed open.
- Source: `src/render/enemyFigures.ts` `bubbleShift`, `offTopicSpot`; `src/render/bubbleFocus.ts` (`bubbleBlocks`, `bubblePlaced`).
- Fix: add every placed bubble box and the speaking figures' body boxes to the hard blocks of the next bubble; at most 2 bubbles shown
  in portrait. `offTopicSpot` must test the spot against shown bubble boxes and figures and step 20 units further out until free.
  Struck bubbles erase in 400 ms, no long fade.

### E9. Closing stamp of the finale is buried  (craft, S)
- PNG: `s15/finale-stamp.png`
- SPRAWĘ ZAMKNIĘTO lies under the hero, the boss, a margin note and its own red cross; "ZAMKNIĘTO" cannot be read. It is the last image of the game.
- Source: `src/enemies/anomalia/core.ts` / `phase3.ts` (closing sequence), `src/render/ink.ts` `stamp`.
- Fix: order: strike the boss, erase it (300 ms), clear margin notes, then stamp on the top `#fx` layer at page centre, font 16 units,
  with nothing drawn after it. The cross goes on the boss, not across the stamp.

### E10. Boss washes sit over other figures' ink  (conformance 3.4, S)
- PNG: `s15/finale-face-pralka.png`, `s15/finale-phase3.png`, `p8/l-boss-arm.png`
- The hero standing at the boss is tinted violet: the boss's wash is painted above the hero's strokes. DESIGN 3.4: washes sit under the ink.
- Source: `src/render/enemyFigures.ts` `addWash` (wash lives in the enemy's own `under` group, so z-order follows the enemy node).
- Fix: move all washes to one `#world` sublayer below every figure (a `<g data-layer="wash">` synced by entity id), or cap boss wash
  opacity at 0.25 and radius at 1.0x (now 1.3x, +0.1).

### E11. Anomalia faces are giant primitives  (craft, M)
- PNG: `s15-faces/faces.png`, `s15/finale-face-pralka.png`, `s15/finale-landscape-nalesnik-face.png`
- Kartograf = one circle with three wavy lines; pralka = a crossed monitor on a slab; nalesnik = a trapezoid tower. At boss scale the
  3 px contour and empty interiors read as placeholder art beside the hatched props behind them.
- Source: `src/enemies/anomalia/faces/figures.ts`.
- Fix: per face add 25-40 small strokes: rivet rows, cross-hatched shadow side (two hatch directions), panel seams, a ladder, cable
  loops, a gauge; planet: latitude ticks every 10 degrees, 6-8 craters with hatched rims, a survey flag. Contour 2.2, detail 1.1.

### E12. Phase 3 Anomalia: beast, hero inside it, grey puffs  (craft + STATUS, M)
- PNG: `s15/finale-phase3.png`, `finale-polish/l-phase3.png`
- The dashed bear with the hero drawn inside it is not legible as one creature; a trail of grey-beige blobs with dark cores reads as
  smoke puffs, close to a particle burst. STATUS "phase-3 Anomalia inspected, not redrawn": confirmed open.
- Source: `src/enemies/anomalia/phase3.ts`, `bodies.ts`; blot fade in `src/render/ink.ts` `inkBlot`.
- Fix: phase 3 body solid contour (existence dash off), scale 2.0, paper-filled trunk so the hero never shows through; blots fade by
  opacity only (ink colour to 0), never through a grey/beige fill, max 3 alive on the boss.

### E13. Wizualizacja under the stamp and HUD in landscape  (craft + STATUS, S)
- PNG: `p9/l-boss-phase2.png`
- Boss at the top edge, half under ODPOWIEDZIANO, name crossing the post circle. STATUS "Wizualizacja + ODPOWIEDZIANO under the top HUD": still true for the stamp.
- Source: `src/enemies/bosses.ts` (landscape clamp), `src/render/stampPlace*` / `ink.ts` `stamp`.
- Fix: clamp boss y to >= HUD bottom + boss height + 30 units; place ODPOWIEDZIANO beside the boss (side away from the hero), never on it.

### E14. Portrait: boss name under the feet is where the hero fights  (craft, S)
- PNG: `spor/port-2-wrong.png`, `p9/p-boss-post.png`, `enemies/boss-wygenerowane.png`
- PROTOTYP / WIZUALIZACJA / HIPOTEZA are overprinted by the hero or the ring in every close-range frame.
- Source: `src/render/enemyFigures.ts` `buildFigure` (`nameAt = feet + 16`).
- Fix: boss name above the head (top - 14 units, the bubble's tail starts above the name), or fixed as a page title under the HUD line in Michroma 13 px.

### E15. Footnote cut mid-sentence  (conformance of the form, S; outside this group, noted)
- PNG: `enemies/family-powiadomienia.png` ("Uderzenia nie robią na"), `enemies/family-wygenerowane.png`, `s14/p-boss-variant.png`
- Source: `src/narration/footnotes.ts` + `.foot` in `src/style.css`. Fix: clamp by whole notes, never by lines; drop the older note instead.

## Verdict per file (opened)

| file | verdict |
|---|---|
| enemies/family-urzadzenia.png | FIX: E2, E6; bubble over neighbour |
| enemies/family-powiadomienia.png | FIX: E3; "nie na temat" through the bubble text (E8); footnote cut (E15) |
| enemies/family-wygenerowane.png | FIX: E4; bubble over two figures |
| enemies/tiers.png | FIX: tier 1 card (E3) |
| enemies/elites.png | FIX: captions collide, hero over "sponsorowany" (E7) |
| enemies/claims.png | FIX: "nie na temat" on the figure, blot covers the face (E8) |
| enemies/boss-urzadzenia.png | FIX: no presence (E1); Spór strip over a prop |
| enemies/boss-powiadomienia.png | REDO: body not separable from the grid hatching (E5) |
| enemies/boss-wygenerowane.png | REDO: boss is loose dashes under a stain (E4) |
| shots/run.png | FIX: Wygenerowane pile (E4) |
| elite-packs/pack.png | FIX: bubble over elite, caption cut by pickup ring (E7, E8) |
| elite-packs/named.png | FIX: bubble over the named elite, names overprinted (E7, E8) |
| spor/land-1-prompt.png | REDO: cards cover the boss (E5) |
| spor/port-2-wrong.png | FIX: name under the hero (E14) |
| spor/land-4-right.png | FIX: stamp, struck comment and cards stacked on the boss (E5) |
| s15/finale-phase1-form1.png | FIX: faded cards over header and comment (E5) |
| s15/finale-phase3.png | FIX: E12, E10 |
| s15/finale-face-pralka.png | FIX: wash over hero (E10), bare face (E11) |
| s15/finale-stamp.png | FIX: stamp buried (E9) |
| s15/finale-landscape-nalesnik-face.png | FIX: margin note across the boss, bare face (E11) |
| s15-faces/faces.png | FIX: primitives (E11) |
| finale-polish/l-phase3.png | FIX: cards and comment over boss and name (E5, E12) |
| s14/p-boss-variant.png | REDO as a boss frame: Prototyp hidden behind the cards (E5); footnote cut |
| s13/l-page-magazyn-0.png | FIX: large solid blot under the Piana pad; page otherwise empty of enemies |
| s14/p-page-przedmiescie-0.png | PASS |
| s23p5/l-boss-grid.png | FIX: minion and carts inside the transparent boss (E5) |
| s24p6/p-boss-row.png | REDO: pile (E5) |
| s24p6/l-page-archiwum-wide.png | FIX: props outweigh figures (E6) |
| s23p5/p-page-centrum-3.png | FIX: prop weight (E6) |
| p7/p-boss.png | REDO: boss not findable (E4, E5) |
| p8/l-boss-arm.png | FIX: only the hand reads; hero tinted by the wash (E4, E10) |
| p9/p-boss-post.png | FIX: small, name on the ring (E1, E14) |
| p9/l-boss-phase2.png | FIX: under the stamp (E13) |
| p8/p-wyzyna-props.png | PASS |
| p7/l-jaskinia-1.png | PASS |

Tap targets and text: nothing under 44 px or 11 px found in this group (boss name is exactly 11 px: legal, too small, E1).

## Would need a DESIGN change (parked)
- Enemy height limits (HEIGHT_MAX 80, "player ~64") and boss scales are tied to collision radius and balance (assemble.ts `radius`); E1/E2 need the numbers in DESIGN 6 revisited.
- Wygenerowane tell: DESIGN 5.5 ties dashes to existence. E4 keeps the tell but moves it to the contour only; a ghost-copy device is new vocabulary.
- Boss name as a page title instead of a caption under the figure (E14) touches DESIGN 3.2 typography placement.
- The hero is drawn dashed in most frames of these scripts (debug state or an invulnerability tell?). If it is a real in-game state it
  borrows the Wygenerowane language; belongs to the heroes group.

## Scripts and frames
- All 15 scripts exited 0 (s15 and finale-polish run with `SHOT_NOBUILD=1`, otherwise they rebuild the bundle; p9 header says 4191 but reads SHOT_PORT).
- Not opened (35 PNG cap): `s24akt2/*`, `world-polish-2/*`, night edition `enemies/night.png`, `enemies/statuses.png`, `elite-packs/affixes.png`, gate frames of planets 2-8.
- No frame exists of: Spór in portrait with the strip faded over a boss (S28b), a named elite alone on a clear page, Prototyp phase 2 (missing leg), the Planeta face in portrait.
