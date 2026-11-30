# L1 look review: group `base` (2026-11-30)

Reviewed 35 PNGs (shots/ and shots-L1-base/, bundle dist-look, port 4201). Sizes are CSS px
(PNG px / 2). No ban-list item found in any frame (no gradient, glow, shadow, blur, neon, glass
card, emoji, icon font, sans-serif, particle burst); only the three fonts appear. Findings below
are what is left.

## Findings, ranked by player impact

### B1. Title mascot is a bare primitive, not the anchor  (craft, M)
- PNG: shots/title.png, shots/land-title.png
- Wrong: the first thing the player sees is a level-1 enemy scaled ~8x: one rectangle, two
  circles, six hatch lines, three zigzag legs, one line weight (~2 px after scaling), no wash, no
  small parts. It is the least Mroz-like drawing in the game and it is the cover. In portrait it
  floats in a ~500 px empty field; the block between the stamp and "Rozpocznij" (~110 px) is
  empty too. In landscape the stamp runs across the figure's legs and its text crosses the hatching, so
  "ZGLOSZENIE PRZYJETO" is hard to read.
- Source: src/ui/title.ts `createTitle` (`buildEnemy(createEnemy(0,0,0,1957))`), src/style.css
  `.cover-art` (stroke-width 0.5 in an 80-unit viewBox), `.cover-stamp`; src/ui/landscape.css:255-270.
- Fix: draw a dedicated cover plate instead of a scaled enemy: the same contraption with at least
  25 strokes: riveted casing (8 dots), a second dial, a cable to an antenna, a hatched shadow
  side (hatch at 1.5 unit pitch on the right third), jointed legs with feet, a ground line with
  short hatching, plus one indigo wash (0.25) offset 4 units. Two weights: contour 0.6, detail
  0.3 (viewBox units; = ~2.2 and ~1.1 px). Add a caption under it in Garamond italic 13 px
  ("Ryc. 1. ..."; key from the voice editor). Landscape: move `.cover-stamp` to top 78% so it
  lands under the feet, not on the body.

### B2. Selected priority and "extra" travel button are red  (conformance, S)
- PNG: shots/ticket.png, shots/land-ticket.png, shots-L1-base/port-ticket-wysoki.png
- Wrong: the chosen priority has a red 2 px outline and red text. Red is reserved for stamps,
  strikes, Racja and handwritten corrections; here it is a UI selection state, and it is the
  loudest thing on the ticket. Same for `.tk-travel-row.extra button` (red border and text).
- Source: src/ui/base.css `.tk-prio.on` (543-547), `.tk-travel-row.extra button` (627-630).
- Fix: `.tk-prio.on`: ink colour, `font-weight:700`, 2 px ink border, and the settings screen's
  crossed box drawn at the left of the label (reuse the checkbox path from settings); remove
  outline. `.tk-travel-row.extra button`: ink border, dashed 1.5 px.

### B3. Landscape sheets slice text and buttons at the scroll edge  (craft, M)
- PNG: shots-L1-base/land-baza-resume.png ("Nowe zgloszenie" cut through the middle of the
  glyphs, the main button of the desk), land-create.png (description line cut under the name),
  land-pause-sheet.png (last line of "Zakoncz zgloszenie" note), land-pause-settings.png and
  shots/land-settings.png (note line), shots/land-baza.png (second quest card cut),
  shots-L1-base/port-create.png (skill line "Piana na 5 sekund" cut in half).
- Wrong: half-glyphs at a hard edge read as a rendering bug, on six different screens.
- Source: src/ui/sheet.css (`.ps-body` scroll area, `.ps-more`), src/ui/landscape.css:182-200
  and 404 (settings cut), src/ui/forms.css `.profile` scroll block, src/ui/baza.ts (desk layout).
- Fix: (a) desk in landscape: take "Nowe zgloszenie" out of the scroll body into the fixed
  footer row beside "c.d. ponizej" (as "Wroc" is on settings). (b) every scroll body: add a
  sticky bottom band `::after{position:sticky;bottom:0;display:block;height:14px;
  background:var(--paper);border-top:1px dotted var(--ink)}` so the cut is a perforation line
  over blank paper; scroll area height snapped to a multiple of the body line height
  (`height: calc(round(down, 100%, 1lh))` or JS in sheet.ts). (c) land-create: `Wybierz` box
  touches the inner frame (0 px gap); give the footer row 10 px bottom margin.

### B4. Base page in landscape: dead band, clipped footnote, covered stations  (craft, M)
- PNG: shots/land-base-page.png
- Wrong: the page ends at y=275 and a bare, darker 70 px strip lies between the page edge and
  the footnote slip; the slip shows two lines that stop mid-sentence ("Uderzenie czyni je na
  chwile"); the HUD covers the top row of stations and cuts a label to "KO"; the exit word
  "dalej" renders at ~7 px (below the 11 px floor); the plate "PRZYSTANEK NA ZADANIE"
  overprints a house and its own signpost.
- Source: src/render/camera.ts (base clamp), src/render/stations.ts `drawBase` (exitWord,
  font-size 16 world units, not zoom-compensated) and the przystanek station drawing (plate),
  src/ui/footnotes.ts + src/ui/landscape.css:128-140, src/world (base layouts, wioska).
- Fix: clamp the base camera so the page bottom never rises above the top of the footnote slip
  (camera y max = pageH - viewH + slipH). Draw "dalej" through `makeLabel`/`placeLabel`
  (12 px on screen, scale 1/zoom). In the base, print only notes that fit two lines, or cut at
  a sentence end with "(c.d.)". Wioska layout: move the house that stands behind the stop 60
  units left so the plate has clear paper. Top keep-out: stations no closer than HUD height +
  label height from the page top in landscape.

### B5. Line weight and detail differ between drawings on the same page  (craft, L)
- PNG: shots/base-page.png, shots-L1-base/port-base-board.png, shots/land-base-page.png,
  shots-L1-base/port-create.png, port-roster-one.png
- Wrong: on the base the hero and the kiosk stand are ~2.5-3 px with heavy black joints, the
  Referent, the houses and the flag ~1.2 px, the board ~2 px: three hands on one page. The
  houses are a child's primitive (box, triangle, one window) beside the hatched Referent. The
  landing-pad dashed ring with loose dots reads as debug geometry. The flag has "?" and no
  label. In the profile photo the hero is drawn at ~3.5 px with a double frame at ~3 px, heavier
  than every title on the screen; the roster card figure is likewise heavier than its type.
- Source: src/render/stations.ts (`drawStation`, `drawProp`, flag at :245), src/render/npc.ts,
  src/render/heroFigures.ts, src/ui/profile.ts:66 (stroke-width 1.4 in a small viewBox),
  src/ui/roster.css `.rs-fig` (stroke-width 1.5).
- Fix: one scale for the base: contour 2 px, detail 1.1 px on screen for hero, clerk, stations
  and props alike (stations/props: set contour paths to 2, inner paths to 1.1; clerk contour up
  to 2). Houses: add plank lines on the wall (4), roof tiles as two rows of short arcs, a
  doorstep, a drainpipe, a hatched shadow wall. Landing ring: replace dots with 8 short
  survey ticks and a hand-lettered "L" mark; label the flag (LABEL via `makeLabel`). Profile
  photo: stroke-width 0.9 and a single 1.5 px frame; roster `.rs-fig` stroke-width 1.1.

### B6. Death ticket: half the sheet is empty and nothing lands on it  (craft, M)
- PNG: shots/death.png, shots/land-death.png
- Wrong: content ends at 43% of the height in portrait; 480 px of blank paper follow; no stamp
  in the frame (the event the rules say gets a stamp), no drawing, no visible way on. In the
  timer the colon and the "1" touch (bold Space Mono at this size with tight tracking).
- Source: src/ui/deathForms.ts (ticket: `.timer`, `.verdict`, `.stamp-layer`), src/style.css
  `.sheet .timer`.
- Fix: centre the timer block vertically in the free space (flex column, `margin:auto` on the
  timer group); under the verdict draw the struck hero figure (hero drawing at 120 px, two red
  strike strokes, handwritten "skreslono") and land the death stamp over the lower right of the
  sheet at t=0.3; `.timer{letter-spacing:0.04em}`. Add the fields row "Rozpatrzono / Skreslono"
  as typed blanks to fill the form.

### B7. Lingering blots and bodies on quiet pages  (conformance: clutter, S)
- PNG: shots-L1-base/port-base-board.png (a 55 px solid blot on the base, where nothing is
  fought), shots/cookies.png (blot under the cookie form on page 1), shots/kiosk.png (70 px blot).
- Wrong: STATUS S28 says large blots fade; they are still the heaviest black shape in three
  frames. On the base it has no cause at all. STATUS item "large blots lingering": confirmed
  still true.
- Source: src/render/ink.ts `inkBlot` (ttl/fade), src/ui/baza.ts / game base entry (blot pool
  not cleared on entering the base).
- Fix: clear the blot pool on every base entry and page turn; blots over 30 px across start to
  dry (fill-opacity to 0.25 over 1.5 s, then removed at 4 s).

### B8. Hero overprints station labels; clerk label under the hero  (craft, S)
- PNG: shots-L1-base/port-base-board.png (hero's head over "REFERENT"), shots/land-base-page.png
- Wrong: the label layer is below the entity layer, so the hero walks over the words. STATUS
  S28c "clerk label above the hero": gone only for the footnote box, not for the hero figure.
- Source: src/render/stations.ts `drawBase` (labels appended into the page ink), src/render/stage.ts.
- Fix: append `.base-label` groups to a layer above entities; give `t-label` a paper halo
  (`paint-order:stroke; stroke:var(--paper); stroke-width:3px`).

### B9. Portrait footnote slip: dead gap or clipped note  (craft, S)
- PNG: shots/base-page.png (three notes, the 4th line cut: "Uderzenia nie robia na"; the
  notes are run notes about enemies, shown on the base), shots/baza-after-death.png,
  shots-L1-base/portrait-wioska.png, port-card-opening.png (one note, ~65 px of blank above it).
- Source: src/ui/footnotes.ts, src/style.css `.fn-list` (325) / `.foot`.
- Fix: align the list to the top under the short rule (`justify-content:flex-start`); clip
  whole notes only (drop the oldest note when the list overflows, never a line); clear run
  notes on base entry.

### B10. Cards: Michroma in mixed case, and the card cuts the scene with a hard box  (conformance + craft, S)
- PNG: shots/baza-after-death.png, shots-L1-base/portrait-wioska.png, port-card-opening.png
- Wrong: "Akt I. Planeta Dwudziesta Trzecia (Przydzielona)" and "Zgloszenie nr 48213" are set
  in Michroma lower case; §3.2 gives titles as uppercase, tracked. Every other header obeys.
  "Pomin" (12 px, thin underline) and "Dotknij, aby pominac" say the same thing twice.
- Source: src/ui/base.css `.card-title` (668), `.card-hint`; src/ui/cards.ts.
- Fix: `.card-title{text-transform:uppercase;letter-spacing:0.08em;font-size:13px}`; remove
  `.card-hint` where "Pomin" is shown; give the card the double rule frame the sheets use
  (outer 1 px + inner 1 px, 5 px apart) instead of the single 2 px box.

### B11. Roster, archive and stop board: one item on an empty sheet  (craft, M)
- PNG: shots-L1-base/port-roster-one.png, shots/land-roster.png, port-archive.png,
  port-board-open.png, land-board-open.png
- Wrong: with one case the roster is a card and 620 px of nothing (landscape: the right half
  empty); the stop board is four identical boxes "Do strony N" with no drawing of a stop, no
  timetable feel; the folder tab on the roster card is an empty 50 px rectangle.
- Source: src/ui/roster.ts + roster.css, src/ui/stops.ts + stops.css, src/ui/archive.css.
- Fix: roster: print the 7 unused slots as dashed empty folder outlines ("teczka wolna",
  Garamond italic 13 px) in a 1-col (portrait) / 2-col (landscape) grid; type the case number
  on the tab (Space Mono 11 px). Stop board: set rows as a timetable: page number left, a dotted
  leader, the stop's stamp date or "na zadanie" right, a small drawn stop sign (the run-page
  drawing at 36 px) beside each planet heading; row height 44 px instead of 44 + box.

### B12. Sheet headers wrap badly in portrait  (craft, S)
- PNG: shots/ticket.png ("ZGLOSZENIE NR / 48213"), port-board-open.png ("PRZYSTANKI NA /
  ZADANIE"), port-pause-sheet.png, port-roster-one.png ("CENTRUM OBSLUGI / PLANET")
- Source: src/ui/sheet.css (`.ps-title`), src/ui/roster.css (agency line).
- Fix: `.ps-title{font-size:clamp(15px,4.6vw,19px);text-wrap:balance}`; keep "NR 48213"
  together with a non-breaking space in the key (voice editor); roster agency line 11 px so it
  fits one line beside "Teczek: 1 z 8".

### B13. Grey type used for secondary text  (craft, S)
- PNG: shots/baza.png (grey mono italic intro), shots/ticket.png (locked priorities),
  shots/land-profile.png ("Zdjecia nie zweryfikowano", "Dalsza czesc profilu ponizej"),
  cards ("UWAGA WNIOSKODAWCY", "Dotknij, aby pominac")
- Wrong: mid-grey text on cream reads as a screen UI "disabled" state, not as ink; contrast is
  low at 11-12 px on a phone outdoors.
- Source: `--ink-wet` / opacity rules in src/ui/base.css (538-552), board-quests.css,
  forms.css:428, base.css `.card-hint`.
- Fix: full ink everywhere; mark secondary by face and size (Garamond italic 13 px), locked
  options by the dashed border alone plus a typed "od poziomu 8" in ink.

### B14. Ticket planet plate is thin  (craft, M)
- PNG: shots/ticket.png, shots/land-ticket.png
- Wrong: a wobbly circle, two bands, two craters, four marks; no caption; in landscape it
  floats top right with a "+" and a ring unrelated to it. The game's subject deserves the most
  worked plate on the form.
- Source: src/render/planet.ts `drawPlanet`.
- Fix: add latitude hatching on the shadow limb (12 arcs), 5-7 craters of three sizes, one
  drawn object from the dominant family standing on the rim (paczkomat for Urzadzenia), a
  survey arrow with a handwritten number, an ochre wash offset 5 units, and the caption "Ryc. N.
  <planet name>" in Garamond italic 13 px under it.

### B15. Cookie form lies over the pads  (craft, S)
- PNG: shots/cookies.png
- Wrong: the form covers the lower half of the play area and the tops of three pads stick out
  from under its bottom edge with their labels. STATUS "cookie banner": not gone.
- Source: src/ui/popup.ts, src/ui/forms.css (banner position).
- Fix: hide `.pads` and the inventory note while a modal form is up (class on the stage
  root), or raise the form so its bottom edge sits 12 px above the pad band.

## Verdict per file
- shots/title.png, land-title.png: FIX (B1).
- shots/base-page.png: FIX (B5, B9). shots/land-base-page.png: FIX (B4, B5, B8; "dalej" ~7 px).
- shots/baza.png, baza-rewritten.png, land-baza.png: FIX (B3 landscape cut, B13).
  baza-rewritten.png shows the board, not a rewritten card.
- shots/desk.png: PASS. shots-L1-base/land-baza-resume.png: FIX (B3, main button sliced).
- shots/kiosk.png: FIX (B7).
- shots/ticket.png, land-ticket.png, port-ticket-wysoki.png: FIX (B2 red selection, B12, B14).
- shots/settings.png, land-settings.png, land-pause-settings.png: FIX (B3 note cut in landscape); portrait PASS.
- shots/death.png, land-death.png: FIX (B6). shots/land-death-slip.png: FIX (slip covers the
  Racja value and a claim bubble shows from under its left edge; src/ui/deathForms.ts slip, hide bubbles and HUD overlap while the slip is up).
- shots/land-roster.png, port-roster-one.png: FIX (B11, B5).
- shots/land-profile.png, port-create.png, land-create.png: FIX (B3, B5).
- shots/cookies.png: FIX (B15, B7).
- shots/baza-after-death.png, portrait-wioska.png, portrait-ladowisko.png, port-card-opening.png: FIX (B10, B9).
- port-pause-sheet.png: PASS. land-pause-sheet.png: FIX (B3).
- port-board-open.png, land-board-open.png, port-archive.png: FIX (B11, B12).
- port-base-board.png: FIX (B7, B8).
- port-stop-open.png, port-travelled.png: run frames, left to the run group (port-travelled:
  reply cards over the pack, three bubbles and a name line overlapping at the top).
- shots-L1-base/p-card-rewritten.png: FIX (B10 title case; B7 blot on the base; red body text parked below).
- No REDO.

## STATUS leftovers
- Large blots lingering: confirmed (B7). Cookie banner: confirmed as pads under the form (B15).
- Clerk label z-order in the base: still wrong against the hero (B8).
- Underlined links as 44 px boxes, Pauza circle 44 px: appear met (Pauza ~44 px, Zamknij/Przyjmuje rows >= 44 px by spacing); not measured in the DOM.
- "Wielkosc druku" under Wroc: not visible in the frames (below the fold); not checked.
- Text under 11 px: only the base exit word "dalej" in landscape (B4).

## Would need a DESIGN change
- The red "rewritten"/return card sets body text, border and title in red (src/ui/base.css
  725-735). §3.2 allows red for corrections; a whole card in red stretches that. Seen in shots-L1-base/p-card-rewritten.png: label, title, rules, frame and all body text are red printed Garamond, plus the red stamp; a blot sits on the base behind it (B7). Within the rule it would be black print with the stamp and one handwritten red line.
- Washes under base stations and props (several per screen, some two-tone): §3.4 lists hero,
  enemies, stars, item cards, coffee rings and "two or three loose stains per page"; the base
  shows 5-7 at once (shots-L1-base/port-base-board.png). Either amend §3.4 for the base or cut to three.
- A drawn plate on the death ticket and a captioned cover plate (B1, B6) add figures to forms; §3.2 does not forbid it but the player should confirm.

## Scripts that failed / frames not produced
- shot-base.mjs: aborted in the portrait leg (scripts/shot-base.mjs:197, click on a null element; tap on the desk did not open the sheet; label check expects four labels, six exist). Only 4 PNGs written; no landscape base layouts, no kiosk/Sklep sheet, no paczkomat sheet, no dog-ear, no wide overview.
- shot-s7.mjs: timeout waiting for `.start` "Akceptuje regulamin" (line 89) after port-ticket, port-ticket-wysoki, port-card-opening, port-travelled; no landscape s7 frames, no chapter card set.
- shot-s12.mjs: green (24 frames; only p-card-rewritten.png opened, the 35-PNG cap was reached).
- shot-s6, shot-stops, shot-pause: green.
- Not seen in any frame: Sklep/kiosk sheet, paczkomat sheet, the return card, night edition of any base screen, death outcomes 2 and 3 in portrait.
