# L1 look review: group `items` (2026-11-30)

Bundle `dist-look/`, frames in `shots/` and `shots-L1-items/` (111 files), 35 PNGs opened. Images are 2x: 780 px wide = 390 css px.
No REDO. Every sheet reads as a printed form; the item drawings and the ground plates are the weak part.

## Findings (ranked by player impact)

### I-01 Item drawings are a pictogram set, not the hand that drew the hero  (craft, L)
PNG: shots-L1-items/s8-bases.png, s8-bases-mid.png, s8-tiers.png, sklep.png, shots/land-sklep.png
Wrong: all 40 bases are one uniform 1.5 px stroke, built from H/V segments and perfect arcs, closed corners, one hatch patch at most,
no small parts. Next to the washing machine (wobble, hatching, loose ends) they look like a line-icon pack: Latarka = lozenge + circle,
Zrzut ekranu = phone outline with corner brackets, Okulary = two rectangles, Czytnik = pistol silhouette. They do share one hand
among themselves; it is the wrong hand. HTML sheets have no wobble filter, so nothing softens them.
Source: src/render/itemDrawings.ts (`FIRST`, `MORE`, `Drawing`, `buildDrawing`), src/ui/sheet.css `.pfig-svg`, src/ui/inventory.css `.inv-slot-box .pfig-svg`.
Fix:
1. `Drawing` gets `fine?: string`; `buildDrawing` appends it as a second path with `stroke-width` 0.55x of the contour. CSS: contour 1.8, so fine = 1.0 on a card.
2. Every base gets in `fine` at least four small parts from this list: screws (circle r 0.8), a seam of 3-5 ticks, a label plate with one line,
   a dangling tag or cord end, vent slots, a 3-stroke cast shadow under the object (short 45 degree strokes on a ground line `M-14 19H14`).
3. In `d`: replace every closed rectangle (`H..V..H..Z`) with open strokes that overshoot each corner by 0.8 units and leave one 1.5-unit gap;
   replace each straight side longer than 14 units with a `Q` whose control point is 0.6 units off the line.
4. Every base gets a `hatch` region (shaded side or underside), not only 17 of 40.
5. Redraw from scratch the six barest: latarka czołowa, zrzut ekranu, okulary, czepek, płaszcz, ładowarka (each as an object with thickness: strap, hinge, lens glare, cable coil).

### I-02 Ground plates are illegible and pile up  (craft + conformance, M)
PNG: shots-L1-items/items-ground.png, sets-ground.png, s8-ground.png, teczki-open.png
Wrong: a plate is 45 x 32 css px, the art inside about 17 px with a 1.45 px stroke, so documents, the device and set pieces clot into black
knots; the tier mark is 4 px. In items-ground.png four plates overlap each other, the hero stands on no. 11 and the ZWERYFIKOWANO stamp
lies across the kill. The "ok." and footnote marks are `font-size:4.6px` x 1.3 = 6 css px (under 11).
Source: src/render/pickupCard.ts (`CARD_SCALE`, `buildPickupCard`), the loot scatter where pickups are placed (systems/pickups or the drop call).
Fix: `CARD_SCALE` 1.3 -> 1.7; plate rect 34 x 24 -> 30 x 26 with the number under the art, not beside it; art `scale(0.43)` -> `scale(0.5)`,
`stroke-width` 2.6 -> 2.0; on the ground draw only `d` (skip `fine` and hatch); tier mark scaled 1.6 about its own corner; "ok." and the
footnote marker through `plateSize(…, CARD_SCALE)` like the number; drops keep 52 units centre to centre and 40 units from the hero.
STATUS S28c "no frame of a live pickup plate on the ground": gone, items-ground.png and sets-ground.png show them.

### I-03 The "c.d. poniżej" cut leaves a dead band with rule fragments and red slivers  (craft, S)
PNG: shots-L1-items/sklep.png (red sliver of OFERTA, 100 px blank), inventory-blocked.png and sets-card-two.png (stub of a plate border),
shots/land-sklep.png (two border stubs + two red slivers), port-osobowa-top.png and land-osobowa-top.png (red slivers under ADNOTACJE), bin-ask.png
Wrong: the veil hides the whole next row but not its frame or its rotated stamp; under it sits an always-present empty notes box
(46 px, 36 px in landscape) with a 64 px thick rule. In landscape head + cue + empty notes take about 115 of 390 px.
Source: src/ui/sheet.ts `lineBoxes`; src/ui/sheet.css `.ps-notes`, `.ps-more`; src/ui/landscape.css:446.
Fix: in `lineBoxes` add whole boxes for `.pfig, .inv-slot-box, .stamp-tag, .os-stamp, .bq-card` and, for `.sk-row, .inv-plate, .awizo-plate,
.inv-awizo, .sk-rek-row`, a box from the row's top border to its first text line; `.ps-notes:empty { display:none }` and move the rule
to `.ps-scroll` (`border-bottom:1px solid`); the 64 px thick stroke only when a note exists.

### I-04 The card of a worn item has no name  (craft, S)
PNG: shots-L1-items/inventory-blocked.png, sets-card-two.png, sets-card-unique.png
Wrong: tapping an equipment slot opens description, class, tables, buttons; "Ryc. N. name" is nowhere on the screen.
Source: src/ui/inventory.ts (detail built at line 185; caption row built at 324).
Fix: when the detail belongs to a worn item, put the same `.inv-row` (56 px figure, caption, review, stat line, flags) above the dotted rule.

### I-05 Sheet typography: three ways to print an item name, two header systems, doubled rules, tables off the margin  (craft, M)
PNG: shots-L1-items/inventory.png, sklep.png, sklep-reklamacja-open.png, paczkomat-awizos.png, land-paczkomat-awizos.png, land-sklep-reklamacja.png, port-archive-picked.png
Wrong:
- Item name: Załączniki mono 12 regular ("Ryc. 5. Pieczątka…", the weakest line of its plate), Sklep Garamond 600 16, Reklamacja
  "Przedmiot nr 1 · …" Garamond 600, Archiwum mono bold.
- Section heads: mono 11 caps without rule (`.inv-h`, `.sk-rek-h`) against Michroma with a rule (`.group`, `.os-head`, archive).
- Sklep rules: `.sk-row:last-of-type` matches every row (each sits in its own wrapper), so rows 2+ are divided by 2 px and row 1 by 1 px.
- Double rule under the head on Paczkomat and Reklamacja (head border, then the first plate's border 8 px lower).
- `.ttab` ends 38 px short of the right margin in every table (empty `.delta-cell`), also where no delta is printed.
- Plate caption stack uses five styles in 60 px (mono 12, Garamond italic 14, mono 11, mono 11 caps tracked, then Garamond 15).
Source: src/ui/inventory.css `.inv-title`, `.inv-h`, `.inv-flags`; src/ui/sklep.css `.sk-row:last-of-type`, `.sk-rek`, `.sk-rek-h`; src/ui/paczkomat.css
`.awizo-plate`; src/ui/sheet.css `.ttab .delta-cell`; src/ui/inventory.ts:117,145,159.
Fix: one name style everywhere: number line mono 11 bold ("Ryc. 5." / "Awizo nr 6"), name Garamond 600 16/1.15 on the next line; merge stat
line and flags into one mono 11 line ("RZADKI · BROŃ · Arg. 4–8 · Pew. 21"); `.inv-h` and `.sk-rek-h` take the `.group` style (Michroma 11 px,
0.14em, 1 px rule, margin 14/6); delete `.sk-row:last-of-type`, border-bottom on the list wrapper; `.ps-scroll > :first-child { border-top:0 }`;
print the delta as a hand note outside the right margin (`position:absolute; right:-2px`) and drop the `.delta-cell` column so tables reach the margin.

### I-06 Tier and set marks fight the drawing; nietypowy is a "verified" badge  (conformance borderline §3.3 + craft, M)
PNG: shots-L1-items/s8-bases.png, s8-tiers.png, sets-card-two.png, shots/land-inventory.png (slot 1: strip + loop + number over a stamp)
Wrong: nietypowy = circle with a tick, the chat-app verified glyph; unikatowy = solid black disc r 6.6, the heaviest thing in the plate, on top
of the art (rękawiczki, szelki, kaptur, karta); rzadki = a loop round the whole box that crosses every drawing; the paperclip at
scale 1.5 hides a third of the item; the seal carries a red dot (hidden by CSS only on `.inv-plate` and `.inv-slot-box`, visible elsewhere).
Source: src/render/itemMarks.ts `buildTierMark`, `CLIP`, `THREAD`, `SEAL_RIBBON`.
Fix: nietypowy: a rubber-stamp impression, rect 13 x 7 rotated -12 in the top-right corner, outline broken in two places, two short lines
inside, no tick, no circle. Unikatowy: seal r 5, outline 1.5 + hatch fill (`url(#hatch)`), ribbons kept, no solid ink, delete the accent dot
(line 99) and the CSS override in inventory.css:249. Rzadki: thread only round the bottom-left corner (a quarter arc from (-21,2) to (-2,21)),
knot kept. Clip: scale 1.0, moved so two thirds lie outside the frame's top-left edge.

### I-07 Landscape sheets use half the page  (craft, S)
PNG: shots-L1-items/land-paczkomat-awizos.png, land-sklep-reklamacja.png, land-archive.png, shots/land-inventory.png
Wrong: awizo plates and the Reklamacja form run in one column with the right half blank; the archive shows 6 placeholder cells in a
5-column grid (one orphan per section); in Załączniki "WYPOSAŻENIE" and "PRZEDMIOTY" sit on baselines 10 px apart and the left column
is empty below the slots.
Source: src/ui/landscape.css (sheets block, lines 453-500), src/ui/archive.css:131, src/ui/sklep.css `.sk-rek`.
Fix: `.ps-scroll:has(> .awizo-plate)` two-column grid, fee line across; `.sk-rek { grid-column:1/-1 }` with its rows in a two-column grid;
archive prints placeholders in multiples of the column count; both `.inv-h` in landscape get `margin:2px 0 6px`.

### I-08 Sklep stock row collapses  (craft, S)
PNG: shots-L1-items/sklep-reklamacja-open.png (top row)
Wrong: the stat line breaks one token per line ("Upór 9 · / Racja 5 · / Odp.m. 6%"), the tag line too; the info column is about 80 px.
Likely a wide `.sk-kind` stamp in `.sk-buy` (builder to confirm on that listing).
Source: src/ui/sklep.css `.sk-buy`, `.sk-kind`, `.sk-info`.
Fix: `.sk-buy { max-width:104px }`, `.sk-kind { white-space:normal; text-align:center }`, `.sk-info { min-width:160px }`.

### I-09 Seal marks are UI icons  (craft, borderline §3.3, M)
PNG: shots-L1-items/seals.png
Wrong: fast-forward chevrons, crosshair, signal bars, copy squares, plus sign inside a well-drawn toothed seal; the content is app glyphs.
Source: src/render/obstacles.ts `SEAL_GLYPH`.
Fix: objects instead, 2.0 contour + 1.0 detail: pilność alarm clock with two bells, kontrola magnifier over a line of text, argument pen
nib, obieg two sheets joined by a hand-drawn loop arrow, zwolnienie scissors on a dashed line, wypoczynek cup with two steam strokes.

### I-10 Karta osobowa: Argument as a solid bar  (conformance §3.3 progress bar, borderline; S)
PNG: shots-L1-items/port-osobowa-top.png, land-osobowa-top.png
Wrong: a 3 px black bar filled to 60% under a typed number, and a 3 px ruler-straight red bar for Racja; the HUD draws both by hand.
Source: src/ui/karta-osobowa.css `.os-line`, `.os-line i`, `.os-line.red i`.
Fix: 1.5 px line, the unfilled part dotted, a short vertical hand tick at the value; Racja as the HUD's wobbly SVG line.

### I-11 Red outside its four uses  (conformance, S)
PNG: shots-L1-items/sets-card-unique.png ("§ 3" underlined red), s8-bases.png (seal dot)
Source: src/ui/inventory.css `.para-mark` (`text-decoration-color: var(--accent)`), src/render/itemMarks.ts:99.
Fix: underline in ink; dot removed with I-06.

### I-12 Board sheet: stacked headers and a link for the main action  (craft, S)
PNG: shots-L1-items/port-board-offers.png
Wrong: "OGŁOSZENIA" stands directly over "ZGŁOSZENIA DO WYKONANIA" with nothing between; the sub-title is Michroma where every other sheet has
Garamond italic; three lines of grey mono italic instructions; "Przyjmuję" is an underlined word bottom-left while Sklep and Paczkomat box the action.
Source: src/ui/board.ts:238, src/ui/base.css `.board .group`, src/ui/board-quests.css.
Fix: no heading for an empty group; sub-title in `.ps-sub` style; hint in Garamond italic 13.5 ink, two lines; "Przyjmuję" as `.ps-btn`, right-aligned in the card.

### I-13 Confirmation before destroying an item is the quietest line on the card  (craft, S)
PNG: shots-L1-items/bin-ask.png
Wrong: "Przedmiot nr 1 zostanie zniszczony. Zwrot: 2 gw. Potwierdzić?" is Garamond italic 13.5, the same as "nic nie założono" above it.
Source: src/ui/inventory.css `.inv-line` (the ask line, `.inv-ask`).
Fix: mono 12 bold, 1.5 px rule above, 8 px space; "Potwierdzam" first, "Anuluj" as `.ps-btn.quiet`.

### I-14 Tap height of quiet links not proven  (conformance, S)
PNG: shots-L1-items/sklep-checkout.png ("Anuluj"), port-archive-picked.png ("Anuluj wybór")
Source: src/ui/sheet.css `.ps-btn.quiet` (no min-height; only `.ps-close` and `[data-rek='toggle']` have a 44 px box).
Fix: `.ps-btn.quiet { min-height:44px }`. STATUS M1 "underlined links as 44 px tap boxes everywhere": not confirmed for these two.

STATUS M1 "CSS rules under 11 px": gone in sheet.css, inventory.css, sklep.css, paczkomat.css; drawn labels still under 11 px: ground "ok."/footnote mark (I-02).

## Would need a DESIGN change
- A static wobble filter on sheet figures (§3.2 names the filter for the world group only); it would close most of I-01 cheaply.
- Washes on item cards in sheets: §3.4 lists "item cards (a wash in the rarity's hue)" and then "not the forms"; plates in Załączniki and Sklep carry none, so rarity is only a word.
- Night edition of ground plates and washes was not judged in play (only s8-ground-night exists, unopened).

## Failed scripts / missing frames
- shot-s5: frames written, 6 checks failed (export file contents, export/import round trip, foreign file; both orientations). Archive desk lines not judged.
- shot-s10-quests: frames written, "2 failed, 0 problems" (failing check names not captured).
- shot-items, shot-s8, shot-sets, shot-reklamacja, shot-s10-content, shot-s6: ok.
- No landscape frame of ground plates, teczki, seals or events; no night frame of Sklep, Paczkomat, Karta osobowa, board.

## Verdict per file
- shots/land-inventory.png: FIX (I-03 empty notes band, I-06 slot clutter, I-07 heading baselines)
- shots/land-sklep.png: FIX (I-03 border stubs and red slivers, I-05 2 px rules, I-01)
- shots/land-update-form.png: PASS
- shots/land-profile.png: PASS
- shots/kiosk.png: FIX (large blot beside the hero, bubble over an enemy; world group's items)
- inventory.png, inventory-unique.png, inventory-free.png, inventory-night.png: FIX (I-05, I-06)
- inventory-blocked.png, sets-card-two.png, sets-card-unique.png: FIX (I-04, I-03, I-11)
- items-ground.png, sets-ground.png, s8-ground.png: FIX (I-02)
- s8-bases.png, s8-bases-mid.png, s8-tiers.png, s8-affixes.png: FIX (I-01, I-06)
- sklep.png, sklep-checkout.png: FIX (I-03, I-05, I-14)
- sklep-reklamacja-open.png, land-sklep-reklamacja.png: FIX (I-08, I-07, I-05)
- paczkomat-awizos.png, land-paczkomat-awizos.png: FIX (I-05 double rule, I-07)
- bin-ask.png: FIX (I-13, I-03)
- teczki-open.png: FIX (I-02 plate), teczka itself PASS
- seals.png: FIX (I-09)
- event-audyt-active.png: PASS
- port-board-offers.png: FIX (I-12)
- port-osobowa-top.png, land-osobowa-top.png: FIX (I-10, I-03)
- port-archive-picked.png: FIX (I-14); land-archive.png: FIX (I-07 orphan cell)
