# L1 look review: heroes, skills, pads, loadout/Konfiguracja, Karta, update form, Argument

Frames: `shots-L1-heroes/` (390x844 @2x portrait, 844x390 @2x landscape). 37 PNGs opened.
Overall: **FIX**. No REDO. No ban-list item (gradient, glow, shadow, blur, neon, glass card, emoji,
icon font, sans-serif, particle burst) seen in any frame; three fonts only; forms read as paper.
The failures are craft: heroes are the plainest drawings on the page, effects are drawn in a
second, hairline hand, and world captions run through figures.

Not verified: walk frames (no script isolates one), night edition, left-handed pads,
the S2 pad paragraph tag (script failed). Frame names collide between scripts in one SHOT_DIR
(`pads.png`, `loadout.png`, `konfiguracja.png`, `update-form.png` were overwritten by later scripts).

## Findings (ranked by player impact)

### H1. Heroes are stick figures beside Mróz-grade enemies (craft, L)
- PNG: `hero-solo-konsultant.png`, `hero-solo-kartograf.png`, `hero-solo-petlowiec.png`, `pomiar-kontrolny-900.png`, `koniec-kolejki-1000.png`
- Wrong: enemies carry hatching, springs, QR plates, rivets, wheels with spokes; the Konsultant
  and Kartograf are a circle head, a trapezoid and two single-line legs (about 14 strokes), the
  Pętlowiec a circle on a square. At play size (hero about 55 css px tall, enemies 60 to 75) the
  player is the least drawn and the slightest object on the page. Only the Pralka holds up.
  The three humanoids also share one anatomy (same legs, same feet), so they read as one
  figure in three hats.
- Source: `src/heroes/konsultant/figure.ts`, `src/heroes/kartograf/figure.ts`,
  `src/heroes/petlowiec/figure.ts` (`figureDef.body/hatch/circles/legs`).
- Fix: redraw the three to the Pralka's part count (30 to 40 strokes each), keeping pivots and
  part names. Legs for all three: two-segment legs with a knee joint circle (r 1) and a shoe
  drawn as a closed shape, not `H` ticks. Konsultant: jacket with two pocket flaps and three
  buttons, hatched trouser legs (closed leg shapes 3 units wide), headset with both ear cups and
  a coiled cable (6 turns), a lanyard badge, widen the torso to 20 units. Kartograf: coat with
  a belt, satchel on a strap with buckle, theodolite head on the pole (box 6x4 with lens circle
  and a tripod knuckle), hatched hat band and coat hem, a rolled map with end spirals.
  Pętlowiec: suit with a ribbed collar ring, chest panel with three dials and a hose to a
  backpack box (hatched), ribbed elbows and knees (three ticks each), boots as closed shapes.
  Raise `scale` so all three stand 64 units tall at HERO_SCALE (Kartograf 1.25 -> 1.4).
- STATUS: S28 "larger Konsultant/Kartograf props" did not solve presence; confirmed still weak.

### H2. One marker weight for every hero stroke; no contour/detail hierarchy (craft + conformance, M)
- PNG: `hero-solo-pralka.png`, `hero-solo-nalesnik.png`, `upadek-500.png`, `hero-solo-nalesnik-rolling.png`
- Wrong: every hero path inherits 1.6 x `scale` x 1.15 = 2.3 to 2.6 units (Pralka 2.58, over
  the 2.5 limit of §3.2), so face, rivets, sock and cabinet are equally fat; small parts clog
  (Pralka drum is a black knot, Konsultant face and tie merge). The Naleśnik's stroke changes
  with his squash: 4 px outline flat in `upadek-500.png`, hairline when rolling
  (`hero-solo-nalesnik-rolling.png`) while his flag stays fat.
- Source: `src/render/heroFigures.ts` (`buildHeroFigure`, `buildPart`), `src/heroes/figureKit.ts`
  (`FigureDef`), `src/heroes/nalesnik/figure.ts` (squash transform), `src/style.css` `#world`.
- Fix: set `vector-effect: non-scaling-stroke` on hero paths and give explicit widths in css px
  terms: contour paths 2.2, inner detail 1.3, hatch lines unchanged. Add an optional
  `detail: string[]` list to `FigureDef`/`PartDef` (drawn at 1.3) and move faces, rivets,
  typed lines, sock, buttons, lapels, dial ticks into it; `body` stays contour at 2.2.
  The same attribute fixes the Naleśnik squash.

### H3. Skill and ultimate effects are drawn in a second, hairline hand (craft + conformance, M)
- PNG: `plukanie-200.png`, `koniec-kolejki-1000.png`, `ult-nalesnik-pelnia.png`, `start-560.png`, `zderzenie-1200.png`
- Wrong: zone outlines, rings, the Pełnia moon, the Odłożony start capsule and Zderzenie circles
  use 0.8 to 1.3 units (0.6 to 1 css px in landscape at zoom 0.75), under the 1.25 floor of
  §3.2 and less than half the hero's weight. The object the skill is about (capsule, moon) is
  the faintest thing on screen. The Koniec kolejki ring shows straight polygon chords with
  corners. Large dotted rings (r > 150) dominate the page yet say nothing at the centre.
- Source: `src/render/heroFx.ts` (lines 232, 245, 289, 293, 355, 360, 361, 367, 369, 381, 387,
  414 to 417; `CAPSULE_PARTS`), `src/render/ultFx.ts` (line 38), `src/render/attackFx.ts`
  (371, 373, 458, 506, 507, 521).
- Fix: one table of widths exported from `src/render/ink.ts` and used everywhere: `INK_OBJECT`
  2.0 (capsule, moon, flag, chair, phone, form sheet outlines), `INK_DETAIL` 1.4 (ticks, inner
  lines), `INK_ZONE` 1.6 with dash `5 6` (area outlines), nothing below 1.25. Remove the
  `opacity: 0.55` on the capsule (heroFx 245). Draw all rings with `smoothClosed(blobPoints(...))`
  at 24+ points, never a polyline. Give the moon and capsule a hatch fill on the shadow side
  like the enemies have.

### H4. Hero is lost in a melee; no figure/ground separation (craft, M)
- PNG: `hero-pralka-idle.png`, `hero-konsultant-skill1.png`, `hero-petlowiec-skill2.png`, `hero-kartograf-skill3.png`
- Wrong: with six enemies in contact the pile is one black knot; the hero cannot be found
  (Kartograf frame: invisible; Pętlowiec: his dotted copies and himself are indistinguishable
  from enemy hatching). Washes of five figures stack into mud. Bubbles "Gwarancja do 2031" and
  "Polubiło 12 tys. osób" cover the hero and each other; the "1,2 m" and "nie na temat" labels
  sit inside hatching. Clutter rule of the look brief: piles of figures, overlapping bubbles.
- Source: `src/render/view.ts` (insert order in `createViews`), `src/render/heroFigures.ts`
  (`playerBuilder`), `src/render/wash.ts`, `src/render/bubbleFocus.ts`.
- Fix: (a) keep the player's `<g>` last among figures (below `[data-over]` only), re-appended
  when an enemy spawns; (b) prepend to the player figure a paper-coloured knock-out: the body
  silhouette path filled `var(--paper)` with a 3-unit paper stroke, under his strokes and above
  his wash, so enemy lines stop at his contour; (c) enemy washes within 40 units of the hero
  drop to opacity x0.5; (d) at most one claim bubble within 90 units of the hero, the others
  shrink to their tail tick until the first closes. STATUS S28c "bubbles keep off the HUD then
  the hero": not true in these frames (bubbles on the hero). Bubbles over each other: still true.

### H5. World captions and stamps run through figures and under the HUD (craft, S)
- PNG: `reklamacja-full.png`, `ult-nalesnik-pelnia.png`, `cofniecie-full.png`, `pomiar-kontrolny-900.png`
- Wrong: the ultimate's sentence ("Reklamacja nr 1011 przyjęta...", "Pełnia nastąpiła...") is
  set tilted across two or three enemies with no paper under it; unreadable where it crosses
  ink. "11,7 m" lies on an enemy's hatch. WYCOFANO lands under the Potw. button and on two
  enemies sitting under the HUD buttons; REKLAMACJA PRZYJĘTA overprints the note prop.
- Source: `src/render/ultFx.ts`, `src/heroes/*/ultimates.ts` (caption placement),
  `src/render/attackFx.ts` (measure label, line 521 region), `src/render/keepOut.ts`,
  `src/render/stampQueue.ts`.
- Fix: give every world caption `paint-order: stroke fill; stroke: var(--paper); stroke-width: 4`
  (as `.pad .word` already does); place the ultimate sentence in the free band found by
  `keepOut` (above or below the crowd's bounding box, never across it), untilted or at most
  2 degrees; measure label offset 14 units along the normal of the tape, away from the target.
  Ultimate stamps use the same keep-out as event stamps (HUD rows and the three top buttons).

### H6. Pad glyphs are a clean icon set, not the hand that drew the figures (craft, M)
- PNG: `port-glyphs-a.png`, `land-glyphs-b.png`, `glyphs-konsultant.png`, `glyphs-kartograf.png`, `port-pads.png`
- Wrong: glyphs are ruler-straight 1.5 px geometry with perfect arcs: share arrow, headset,
  hourglass, clock, list with checkboxes, map pin, chat bubbles. All recognisable at 48 px,
  but they read as an outline icon pack inside a wobbly circle (§3.3: no symbol that looks like
  a chat app; §3.2: icons are drawings). Two pairs are near-identical at a glance: Zamiana vs
  Powtórzenie (two arrows), Opóźnienie vs "Proszę czekać" hourglass; the Pralka Wirowanie
  crosshair reads as a target. Weight 1.5 vs hero 2.4 on the same screen.
- Source: `src/heroes/*/pads.ts` (path data), `src/ui/pads.ts` (`drawGlyph`), `src/style.css` `.pad svg`.
- Fix: in `drawGlyph` pass each path through a seeded jitter (the `wobblyCircle` approach:
  subdivide segments, displace 0.4 unit, per-skill seed) and draw the main shape at 2.0, the
  secondary at 1.2; add one hatch patch per glyph (`fill: url(#hatch)` on its largest closed
  shape). Redraw the chat-app ones as objects: Spór = two speech scrolls with crossed quills,
  Przekierowuję = a bent signpost, Legenda = a torn map corner with three marks, Korekta = a
  pencil striking a pin. Zamiana: two figures' boots swapping; Powtórzenie: a carbon-copy sheet.

### H7. Ultimate pad off state looks like a missing asset (craft, S)
- PNG: `port-pads.png`, `land-pads.png`, `plukanie-200.png`, compare `port-tap-full.png`
- Wrong: when the meter is not full (most of the run) the fourth pad is a grey dashed rectangle
  with a T on top, no circle, a different shape language from the three pads below it; reads
  as a placeholder. Ready state differs only by a darker hatch; no event marks readiness.
- Source: `src/ui/pads.ts` (lines 232 to 266), `src/ui/base.css` `.pad.ult*`.
- Fix: draw the tin and stamp handle always in full ink at 1.5 (solid, not dashed), handle with
  a turned knob and a hatch side; only the cushion strokes are pale and ink in with the meter
  (already implemented). Off state = solid tin, empty cushion, word in `--ink-wet`. Ready =
  tin 2.4, cushion solid, plus a one-off 120 ms press of the stamp handle (translateY 3 px).

### H8. Hero is small in landscape and the pads sit on the page edge (craft, S)
- PNG: `land-full.png`, `land-pads.png`
- Wrong: at 844x390 the hero is about 60 css px tall on an 844 px wide empty field; pads
  Piana/Powtórzenie straddle the page's bottom rule and hatched wall, their words on the band.
- Source: `src/render/camera.ts` (`MIN_VIEW_H_LANDSCAPE = 520`), `src/ui/landscape.css` (pad positions).
- Fix: `MIN_VIEW_H_LANDSCAPE` 520 -> 460 (zoom 0.75 -> 0.85; check `shot-aim` ranges still
  fit); move the lower pad pair up 14 px so no circle crosses the page rule.

### H9. Two heroes share one wash hue (conformance §3.4 "a hue per hero", S)
- PNG: `hero-solo-konsultant.png`, `hero-solo-nalesnik.png`
- Wrong: Konsultant and Naleśnik are both ochre.
- Source: `src/heroes/konsultant/figure.ts:125`, `src/heroes/nalesnik/figure.ts:190`.
- Fix: Konsultant -> `brick` (he is a notification-world clerk); Naleśnik keeps ochre.

### H10. Red "!" box on reported enemies (conformance, S)
- PNG: `reklamacja-full.png`
- Wrong: a small red boxed exclamation mark sits beside each enemy as a status marker. Red is
  for stamps, strikes, Racja and handwritten corrections; a 12 px boxed "!" reads as a UI alert
  badge, not a stamp.
- Source: `src/render/statusMarkers.ts` (zgloszony).
- Fix: make it a real small stamp: tilted 8 degrees, double frame, Michroma "ZGŁ." through the
  stamp mask, 22 units wide; or draw the mark in black ink.

### H11. Update form: the new skill has no drawing and half the sheet is empty (craft, S)
- PNG: `update-new-skill.png`, `port-update-assign.png`
- Wrong: three text rows end at 52% of the sheet; the option that grants a skill shows no
  glyph, so the player first meets the pad drawing after choosing. Zainstaluj is grey until a
  pick with nothing saying why. The assign step is three boxes and an empty lower two thirds.
- Source: `src/ui/update.ts` (row builder), `src/ui/forms.css` (update rows), `src/ui/pads.ts` (glyph data via `heroById(...).pads`).
- Fix: skill rows get the pad drawing (circle + glyph, 44 px) at the right of the title; row
  padding 14 -> 22 px, title 15.5 -> 17 px; place the Zainstaluj block directly under the last
  row with a 28 px gap instead of pinned to the sheet's foot; under a disabled button a mono
  11 px line (voice editor key). Assign step: each box shows that pad's current glyph.

### H12. Karta uprawnień in portrait is a 3881 px wall of identical dashed boxes (craft, M)
- PNG: `port-karta-1.png`, landscape `profl-karta-pralka.png`
- Wrong: each locked node spends 68 css px on "BRAK UPRAWNIEŃ / od poziomu N", repeating the
  level already printed top right; no column header stays in view, so the reader cannot tell
  which specialization the boxes belong to. In landscape ZATWIERDZONO stamps are wider than
  half the node and all rotated the same angle (reads as a texture, not stamps).
- Source: `src/ui/karta.ts`, `src/ui/karta.css` (lines 137, 156 dashed nodes).
- Fix: a locked node is one 44 px row: "§ 2  Występ na żywo ........ poz. 7" with dotted
  leader, no second and third line; column header `position: sticky; top: 0` with paper
  background; stamp width 96 px max, rotation seeded per node within -6..+4 degrees.

### H13. Loadout sheet: unlabeled 1/2/3 boxes and a bare dash or "I" at the row's end (craft, S)
- PNG: `port-loadout.png`
- Wrong: nothing says the three boxes are pads; the right-hand mark ("–", "I") is unexplained
  and looks like a rendering leftover; the Konfiguracja sheet shows the same boxes filled black
  when chosen, here none is filled though three skills are on pads.
- Source: `src/ui/loadout.ts`, `src/ui/konfLoadout.ts`, `src/ui/konfiguracja.css`.
- Fix: a mono 11 px label "Przycisk" left of the boxes; replace the rank mark by "poz. I"
  typed in the same column as the type; verify the `on` state renders on this sheet.

### H14. Konfiguracja: skill title wraps against the pad boxes; stamp hides § 1's name (craft, S)
- PNG: `port-konfiguracja-top.png`, `land-konfiguracja.png`
- Wrong: "Przybycie przed wyjazdem" breaks into two lines beside the 1/2/3 boxes; the CZYNNY
  stamp covers the whole § 1 cell so its name is never readable; "Nie wybrano kolumny." floats
  between two rules as an orphan line.
- Source: `src/ui/konfiguracja.ts`, `src/ui/konfiguracja.css` (`.kf-slot`, paragraph cells).
- Fix: put the 1/2/3 boxes on their own line under the type line in portrait; stamp 70% of
  the cell width, anchored bottom right, name line kept above it; move the "Nie wybrano"
  note inside the SPECJALIZACJA block, right under its three boxes, 13 px.

## Per-frame verdicts

- `hero-solo-pralka.png` FIX: stroke 2.58 units over the 2.5 limit, drum clogged (H2).
- `hero-solo-konsultant.png` FIX: stick figure, ochre shared with Naleśnik (H1, H9).
- `hero-solo-petlowiec.png` FIX: bare primitives (H1).
- `hero-solo-kartograf.png` FIX: bare primitives (H1).
- `hero-solo-nalesnik.png` PASS.
- `hero-solo-nalesnik-rolling.png` FIX: body stroke thins to a hairline, flag stays fat (H2).
- `solo-full.png`, `port-pads.png`, `land-pads.png` FIX: grey dashed ultimate pad (H7), landscape pads on the page rule (H8).
- `hero-pralka-idle.png`, `hero-konsultant-skill1.png`, `hero-petlowiec-skill2.png`, `hero-kartograf-skill3.png` FIX: pile of figures, bubbles on the hero and on each other (H4).
- `reklamacja-full.png` FIX: caption through figures, red "!" badges (H5, H10).
- `cofniecie-full.png` FIX: stamp under Potw., enemies under the HUD buttons (H5).
- `plukanie-200.png`, `koniec-kolejki-1000.png`, `start-560.png`, `zderzenie-1200.png`, `ult-nalesnik-pelnia.png` FIX: hairline effects under 1.25 (H3).
- `pomiar-kontrolny-900.png` FIX: "11,7 m" on hatching (H5).
- `upadek-500.png` FIX: 4 px squash outline (H2).
- `port-glyphs-a.png`, `land-glyphs-b.png`, `glyphs-konsultant.png`, `glyphs-kartograf.png` FIX: icon-set geometry (H6).
- `port-tap-full.png`, `land-full.png` PASS for the Argument meter (ink line, no red); hero size in landscape (H8).
- `port-konfiguracja-top.png`, `land-konfiguracja.png` FIX (H14).
- `port-loadout.png` FIX (H13).
- `port-karta-1.png`, `profl-karta-pralka.png` FIX (H12).
- `update-new-skill.png`, `port-update-assign.png` FIX (H11).

## Would need a DESIGN change (parked for the player)

- Hero stroke over 2.5 units: either §3.2 allows the hero a 3.0 contour as the one heavier
  line on the page, or the hero keeps 2.2 and gains presence by size (hero 1.3x the enemies).
  H2 assumes the second.
- A ready ultimate has no colour cue because red is reserved; allowing the red stamp face on
  the ready pad (it is a stamp) would make readiness readable at a glance. §3.2 wording
  "stamps" may already cover it; needs the player's word.
- Footnote slip in a run cuts a sentence mid-line in both orientations ("...Uderzenie",
  "...na chwilę") in every hero frame; outside this group, reported to the HUD group's owner.

## Scripts and frames

- `shot-s2.mjs` FAILED (exit 1): `.pause-btn` click timed out; the update form led with a new
  skill instead of a paragraph and pad 1 carried no tag. Pad paragraph tag not judged.
- `shot-nalesnik.mjs`: first run killed by the batch time limit ("Target page closed"); second run passed.
- All others passed: heroes, pralka, konsultant, petlowiec, kartograf, skills, s3, s4, loadout.
- No script produces an isolated walk frame or a night-edition hero frame.
