# L1 look review: group `run` (2026-11-30)

Reviewed 35 PNGs: 16 from `shots/`, 19 from `shots-L1-run/` (scripts attacks, aim, ui-polish,
world-polish-3, tunnel, recovery, desktop on port 4202 against `dist-look/`). Sizes below are css px
(PNGs are 2x). No ban-list item (gradient, glow, shadow, blur, neon, glass card, emoji, icon font,
sans-serif, particle burst) was found in any frame; the three fonts are the only ones. The problems
are legibility, hierarchy and unevenness of the drawing hand.

## Findings, ranked by player impact

### R1. Wygenerowane packs collapse into dashed noise (craft, M)
- PNG: shots/run.png, shots/strike.png, shots/page2.png, shots/pageturn.png, shots/bot-hours.png, shots/land-run.png
- Wrong: every stroke of the figure is dashed (on 5-12, off 1-7) and the whole figure sits at opacity 0.4-1.0.
  Two or three overlapping bodies give a field of short dashes in which no contour, eye or leg can be told
  apart; this is the first enemy a new player meets and the frame every run opens with. Next to the solid,
  hatched Urządzenia (shots-L1-run/portrait-teren.png) it looks unfinished, not "partly existing".
- Source: src/render/enemyFigures.ts, the `e.existence` branch (~lines 890-905) setting `stroke-dasharray`
  and `style.opacity` on `st.fig`.
- Fix: dash only the inner parts. Keep the body contour (the assembly's first/body path) solid at 1.8 px
  and never below opacity 0.75; apply the existing dash signature to limbs, appendages and inner detail only;
  floor the dash `on` length at 6. Low existence then reads as "limbs not drawn yet", and a pack reads as
  three bodies. Also give each figure in a pack a paper-filled body (fill var(--paper) under the wash is not
  allowed by 3.4, so instead draw order: sort enemy groups by y each time a figure spawns, so the nearer body's
  contour is on top and the farther one is not interleaved).
- STATUS "simpler Wygenerowane" (S28c): done as fewer parts, but the legibility problem is still true.

### R2. Claim bubbles and captions sit on figures; a bubble can speak for nobody (craft + clutter, M)
- PNG: shots/tap.png ("Rozdzielczość 4K" covers the head of the enemy under it; "wielokrotny" overprinted by a
  neighbour's legs, unreadable; same in run.png, strike.png), shots/land-joystick.png (two bubbles stacked
  against the hero's hand, the upper covers the enemy pair), shots/edge.png ("Istnieję według 87% użytkowników"
  with its tail pointing at empty paper; the speaker is off the visible page), shots/run-night.png (bubble, folder,
  enemy and hero in one knot).
- Source: src/render/bubbleFocus.ts (`bubbleSoftBlocks`, `heroBox`), src/render/enemyFigures.ts
  (`eliteCaption` ~l.309, bubble transform), z-order of the enemy `<g>`.
- Fix: (a) add every shown enemy's own figure box to `bubbleSoftBlocks`, not only the hero's; (b) hide the
  bubble when its owner's feet point is outside `bubbleRect` (no shifted orphan bubble); (c) grow `heroBox` by
  12 units on each side; (d) move elite captions and boss names out of the enemy group into one caption layer
  appended after all figures, so no later figure draws over a caption; raise the caption halo from 3 to 4.
- STATUS "bubbles vs HUD/footnote and each other": HUD and bubble-on-bubble are gone; bubble-on-figure is still true.

### R3. The page is blank paper: the "printout of a ticket" does not read during play (craft, M)
- PNG: shots/page2.png, shots/header-exit.png, shots-L1-run/port-hole.png, shots-L1-run/land-ground.png
  (60-80% of the screen is flat noise with one figure); compare shots-L1-run/l-tour-centrum-pg5-mid.png, where
  registration crosses and dashed lanes give the floor a surface.
- Source: src/render/obstacles.ts `drawPage` / `drawStains`; the floor marks added in S28c for centrum and wyżyna
  (src/render/locations).
- Fix: give the default sheet (planets without a location floor) printed matter under the world, ink at opacity
  0.14, stroke 0.8: typed ticket lines as rows of short dashes of uneven length (a "greeked" paragraph, 6-9 rows,
  row pitch 14 units, block width 55-70% of the page, seeded per page), a left margin rule the full page height at
  x = 28 units, and a page number in Space Mono 11 px at the bottom outer corner. Two blocks per page, never under
  the header box. No readable words (no i18n, no new strings).
- STATUS "centrum floor" done; the base planets were never given one.

### R4. Obstacle blots are the heaviest object on screen (craft, S)
- PNG: shots/edge.png (solid black, about 95 px across, heavier than the hero and both HUD bands),
  shots/land-wash-sample.png (left), shots/land-header.png (half under the footnote slip).
- Source: src/render/obstacles.ts `drawBlot` (solid `var(--ink)` blob at `o.size * 0.85`).
- Fix: keep the silhouette but break the mass: solid core at `o.size * 0.5`, the rest of the blob filled with the
  existing hatch pattern (`hatched()`), contour 2 px, plus the 2-4 satellite dots. A spill then matches the hatch
  language of the props and stops out-weighing the hero.
- STATUS "large blots lingering (edge, cookies, kiosk)": the hit blots do fade; what is still seen in edge.png is
  this obstacle, so the note is gone as a bug and remains as this finding.

### R5. Racja value typed onto its own line (conformance of legibility, S)
- PNG: every run frame; worst in shots/run-night.png ("110/120" with the lost-segment ticks through the last
  digits) and shots-L1-run/portrait-odwirowanie.png (11 px long value sitting on the stroke).
- Source: src/style.css `.racja .val` (top: 0 in a 22 px blank) and `.racja svg` (10 px tall at bottom: 0).
- Fix: `.racja .blank { min-height: 26px }`, keep `.val` at top 0 with line-height 14px, so the digits' baseline
  clears the wavy line by 3 px; draw the lost segment's ticks only below the line's y, never above it.

### R6. Footnote slip shows cut notes; the landscape long note is cut through a line (conformance, S)
- PNG: shots-L1-run/l-padTags.png (fourth line "egzystencjalne" sliced in half by the screen edge),
  shots/run.png, shots/tap.png, shots/land-run-night.png (note stops mid-sentence with no mark),
  shots/land-run.png (the 2 px rule and the superscript sit on the slip's top border).
- Source: src/style.css `.foot`, `.foot.fn-long`; src/ui/landscape.css `:root[data-orient='landscape'] .foot`
  and `.foot::before`; src/ui/footnotes.ts (`fn-long`, `--note-h`).
- Fix: landscape `.foot.fn-long` height = lines x 19 px + 12 px, measured and rounded up to a whole line (it is
  one line short now); when the newest note does not fit, show it alone from its first line and end the last
  visible line with an ellipsis (CSS `-webkit-line-clamp` on `.fn:last-child`, 4 lines portrait, 2 landscape);
  move the landscape `::before` rule to top: 5px and add padding-top: 8px so nothing rides the border.
- STATUS "landscape footnote box over the play area": still true whenever the page continues downward
  (shots/land-wash-sample.png hides a gwiazdka and a blot; shots/land-header.png hides the coffee ring).

### R7. Props yielding to the pads turn into grey ghosts (craft, S)
- PNG: shots-L1-run/p-tour-jask-pg1-mid.png (both rock shelves at the bottom), shots-L1-run/l-tour-centrum-pg5-mid.png
  (three locker rows).
- Source: src/render/propYield.ts (whole-prop opacity 0.3).
- Fix: do not use opacity. Under a pad, switch the prop to "pencilled": remove its hatch fills, set
  stroke-dasharray "3 4" and stroke-width 1 on its group, opacity 1. It stays ink on paper instead of a
  semi-transparent layer, and still clears the pad glyphs.
- STATUS "props under Potw./Tunel": confirmed handled, but the result reads as a rendering fault.

### R8. Three heroes, three hands; the Pralka is drawn heavier than rule 3.2 allows (conformance + craft, M)
- PNG: shots/run.png (Pralka outline about 3 px, uniform, icon-like), shots-L1-run/atk-konsultant-045.png (stick
  figure, no small parts), shots-L1-run/portrait-teren.png (Kartograf, thin spindly line about 1.5 px).
- Source: src/render/heroFigures.ts, src/render/figures.ts, src/heroes (part data), HERO_SCALE 1.15.
- Fix: one contour weight for all heroes, 2.2 px after scale (divide by HERO_SCALE in the figure opts), inner
  detail 1.25 px. Pralka: replace the flat body tone with the hatch pattern on the right third and add three
  small parts (hose clamp, dial ticks, a riveted panel seam). Konsultant: jacket lapels hatched, headset cable
  with coil turns, a badge. Target the part density of the Urządzenia in portrait-teren.png.

### R9. Base-set obstacles are bare primitives (craft, M)
- PNG: shots/obstacle-sticky.png and shots/run-night.png (paperclip is one rounded outline), shots/land-joystick.png
  (lens: two plain circles and three ticks, 110 px across), shots/header-exit.png (coffee ring 135 px, two
  concentric lines), shots-L1-run/port-hole.png (QR in 1 px lines, lighter than everything around it).
- Source: src/render/obstacles.ts `drawClip`, `drawRing`, `drawQr`, `drawSticky`, and the lens drawing.
- Fix: clip: draw the inner second loop and a short cast hatch along one side, 1.8 px. Lens: add a rim (second
  circle at 0.93 r, 1 px), a handle stub with knurling, a hatched crescent on the lower right. Ring: break the
  outer circle in two places and add a drip tail. QR: frame 1.8 px, finder squares 2 px, cells hatched as now.
  Sticky: hatch the folded corner and add a pin or tape strip.

### R10. Hits on and by the hero read weakly; "nie na temat" prints across the body (craft, S)
- PNG: shots-L1-run/atk-pralka-130.png and atk-pralka-260.png (the label lies over the hero's left side and fades
  there), shots-L1-run/atk-enemy-wygenerowane-150.png and atk-enemy-powiadomienia-150.png (the hit on the hero is a
  grey blot inside the drum, lost against the door).
- Source: src/render/attackFx.ts / src/render/heroFx.ts (label and hit blot placement), src/render/ink.ts `blot`.
- Fix: place status words like damage numbers (src/render/damageNumbers.ts: `SIDE = 30` from the hit point, on the
  side away from the hero, never inside `heroBox`). For a hit taken, place the blot on the hero's contour at the
  side facing the attacker (feet point + 0.5 x figure width along the hit direction), wet ink for the first 300 ms
  at 100%, not 45%.

### R11. Run-start stamp parks in the fighting lane and its ghost stays under the first kill (craft, S)
- PNG: shots/run.png, shots/bot-hours.png (290 px wide between hero and pack), shots/strike.png (pale ghost under
  the red "skreślono"), shots-L1-run/land-ground.png (ghost still there).
- Source: src/render/ink.ts `stamp` (ttl 2400, fade), the run-start caller in src/render/bindings.ts.
- Fix: run-start and page stamps: ttl 1400, fade 300 ms, placed in the upper third of the visible page
  (below the note row), font size 15 instead of 17.

### R12. Pad words and tags on the page edge (craft, S)
- PNG: shots/header-exit.png, shots/edge.png, shots/run-night.png ("Załączniki", "Odwirowanie", "Wirowanie" on the
  hatched wall, legible only through a 3 px paper outline that looks like a white glow on the dark band),
  shots/land-run.png ("Piana" on the hatch line), shots-L1-run/l-padTags.png ("§3" tags: the paragraph sign is about
  7-8 px).
- Source: src/style.css `.pad .word` (`-webkit-text-stroke: 3px var(--paper)`), the pad tag rule in src/ui/keys.css
  or src/style.css.
- Fix: give the word a paper slip instead of an outline: `background: var(--paper); padding: 0 4px;` with a 1 px
  ink underline, no text-stroke. Tag: one size, 11 px, for both the sign and the digit.
- STATUS "pad-label halo": still true.

### R13. Figures pass under the note row (craft, S)
- PNG: shots/land-wash-sample.png (the PROTOTYP boss half under Potw.), shots/page2.png and shots/pageturn.png (prop
  and enemy heads under Potw./Tunel), shots-L1-run/l-padTags.png (enemy under Potw.).
- Source: src/render/keepOut.ts, boss clamp in src/enemies/bosses.ts, camera.
- Fix: extend the boss clamp added for the HUD in S28b to the note row's box in both orientations; for common
  enemies nothing (they move), but draw-in spawns must not start inside the note row box.

### R14. Desktop is the phone landscape stretched (craft, M)
- PNG: shots-L1-run/desktop-pads.png (1280x720: figures about 60 px, pads 46 px, 11 px HUD in a corner, two thirds
  of the window empty).
- Source: src/ui/layout.ts, src/render/camera.ts, src/ui/keys.css.
- Fix: for `(min-width: 1100px) and (pointer: fine)`: UI root scale 1.25 (HUD labels 14 px, pads 64 px) and camera
  zoom so the visible page height is at most 520 world units.

### R15. A dried hit blot sits on top of a gwiazdka (clutter, S)
- PNG: shots/tap.png (grey blot and dots over the yellow star beside the hero).
- Source: src/render/ink.ts `blot` (fx layer above pickups).
- Fix: append the blot layer below the pickup layer, or skip a blot whose centre is within 14 units of a pickup.

## Verdict per file

shots/
- run.png: FIX. R1 (pack unreadable), R2 ("wielokrotny" overprinted), R5, R6 (note cut), R11.
- land-run.png: FIX. R1, R6 (rule on the border, cut note), R12 ("Piana" on the hatch).
- strike.png: FIX. Strike and "skreślono" read; R11 ghost under the label, R2 caption, R6.
- page2.png: FIX. R3 (empty sheet), R13 (spring prop under the note row).
- pageturn.png: FIX. R1, R13. Stamp correct.
- run-night.png: FIX. R2 (knot of bubble, folder, enemy, hero), R5, R12. Paper and ink colours conform.
- land-run-night.png: FIX. R6 (cut note). Otherwise conforms.
- header-exit.png: FIX. R3, R9 (ring), R12.
- land-header.png: FIX. R4 and R6 (slip hides blot and ring), R9 (QR weight). Header type conforms.
- edge.png: FIX. R4, R2 (orphan bubble), R12.
- tap.png: FIX. R2, R15.
- obstacle-sticky.png: FIX. R9 (clip, sticky), R2 (bubble over neighbour).
- footnote-history.png: PASS.
- land-wash-sample.png: FIX. R13 (boss under Potw.), R4, R6 (slip hides star and blot).
- land-joystick.png: FIX. R2 (bubbles against the hero), R9 (lens).
- bot-hours.png: FIX. R1, R11.

shots-L1-run/
- atk-pralka-130.png, atk-pralka-260.png: FIX. R10 (label across the body).
- atk-konsultant-045.png: FIX. R8 (stick figure beside a detailed device).
- atk-enemy-wygenerowane-150.png, atk-enemy-powiadomienia-150.png: FIX. R10 (hit blot lost in the drum), R8 (hero weight).
- portrait-odwirowanie.png, portrait-teren.png, landscape-triangulacja.png: PASS on the aim previews (dotted line,
  arrow, dotted ring are ink and readable); R5 applies to the long Racja value.
- p-ultReady.png: FIX. R1, R11. Ostateczny pad and full Argument line conform.
- l-padTags.png: FIX. R6 (line cut in half), R12 (tag size), R13.
- p-wyg-crowd.png: FIX. R1 (lighter here, three separate figures read; the pack case does not).
- p-gal-ground.png: PASS as a gallery; plate glyphs at 45 px are at the limit, no live ground frame exists.
- l-tour-centrum-pg5-mid.png, p-tour-jask-pg1-mid.png: FIX. R7 (ghost props). The hero is mid draw-in in both,
  which is the script's timing, not a defect.
- port-hole.png: FIX. R3, R9 (QR). Tunnel hole and "c.d. na stronie" note conform.
- port-lefty-held.png: PASS (mirror complete, Potw. badge readable).
- land-ground.png: FIX. R11 (stamp ghost), R3. Slips on the ground readable at 22 px.
- desktop-pads.png: FIX. R14.

No REDO.

## Would need a DESIGN change (parked for the player)
- The Potw./Tunel/Pauza row costs a 320 x 90 px strip of the portrait play area under the HUD. Folding the three
  into the HUD form's band (as typed fields with a hand-circled word) would free it; DESIGN 2 places them now.
- Potwierdzenie slips on the ground and the Potw. badge carry a red tick (shots-L1-run/land-ground.png,
  port-lefty-held.png). 3.2 allows red for stamps, strikes, Racja ink and corrections; a pickup icon is none of
  these unless the tick is ruled to be "Racja ink". Either rule it in or draw the tick in black.
- The red oval round "PRZYSTANEK NA ŻĄDANIE" (p-tour-jask-pg1-mid.png) is a handwritten correction and passes;
  noted so the rule is applied the same way to the tick above.
- R3's printed matter could carry real ticket text instead of greeked rows; that needs strings and a voice pass.
- Night edition: washes at x0.7 are close to invisible (shots/run-night.png, land-run-night.png); 3.4 fixes the factor.

## Scripts and frames
- shot-attacks: exit 1. All frames written; check failed "konsultant: the cable is a sub-group data-part=cable and
  the lash is one fx stroke ({"part":1,"lash":0})".
- shot-desktop: exit 1 after the frames (last log line: "Shift+click walked ..."); five PNGs written.
- shot-aim, shot-ui-polish, shot-world-polish-3, shot-tunnel, shot-recovery: exit 0. ui-polish audit: 7 frames with
  findings, none in this group's screens (REKLAMA 8.4 px in the inventory; pad s3 tap box 83x36 and Potw. 47x36
  under story cards).
- Not produced or not seen: a live pickup plate on the ground; a crit blot with splatter in a play frame; a
  damage number in a play frame (setting off in every script); the portrait page header at a page start;
  left-handed key numerals; the tunnel hole in landscape was produced but not opened (35-PNG cap).
