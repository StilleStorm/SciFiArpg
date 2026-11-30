# L-plan: quality pass 2026-11-30 (merged from reports/L1-look-{base,run,enemies,heroes,items}.md)

Finding ids refer to those reports (B = base, R = run, E = enemies, H = heroes, I- = items).
Ranked by player impact; batches have disjoint owned files. "DESIGN change" sections of the
reports are parked in STATUS, not built.

## Batch LA: the figures and the page (what is on screen every second)
- LA1 `hero-figures`: H1 (redraw Konsultant, Kartograf, Pętlowiec to the Pralka's part count),
  H2 + R8 (contour/detail weight hierarchy, nothing over 2.5), H9 (a hue per hero), H8 if cheap.
  Own: src/heroes/*/figure.ts, src/render/heroFigures.ts (+ hero wash hue data).
- LA2 `enemy-figures`: E1 (boss scale, contour, name plate, ground line), E2 (Urządzenia),
  E3 (Powiadomienia tier 1), E4 + R1 (Wygenerowane: solid contour, dashed detail only), E6, E7, E10.
  Own: src/enemies/parts*.ts, src/enemies/assemble.ts, src/render/enemyFigures.ts, enemy part of view patching.
- LA3 `page-props`: R3 (faint printed rows + margin rule), R4 (obstacle blots lighter), R9 (base-set
  obstacles), R7 (yielding props), B7 + R15 (lingering blots / blot over pickups), B5 where it is props.
  Own: src/render/obstacles.ts, src/render/locations/**, blot code in src/render/ink.ts.

## Batch LB: reading a fight, and the forms
- LB1 `fight-legibility`: R2 + E8 + H4 (bubbles/captions off figures, no orphan bubble, hero separation),
  H5 + E9 + R11 (stamps and captions vs figures/HUD), E5 + E14 (boss fight pile, Spór strip over boss),
  R10 (hit feedback), H3 (effect strokes >= 1.25, one hand), E13.
  Own: src/render/bubbleFocus.ts, keepOut.ts, heroFx.ts, ultFx.ts, attackFx.ts, stamp placement, src/ui/spor.*.
- LB2 `sheets`: B3 (landscape clipping), I-03 (c.d. poniżej band), I-05 + B12 + B13 (one typographic
  system), I-07, B2 + I-11 (red as selection state), I-04, I-08, I-12, I-13, I-14, B11, H11–H14, I-10.
  Own: src/ui/sheet.ts, sheet/landscape/base CSS, sheet-building ui modules (inventory, sklep, roster, karta, loadout, update form).
- LB3 `hud-title-cards`: R5 (Racja line), R6 + E15 + B9 (footnote slip cuts), R12, R13, H7, H10,
  B1 (title cover plate), B4, B6 (death ticket), B10 (cards), B8, B15, B14.
  Own: src/ui/hud*, footnote slip, src/ui/title.ts, death and card screens, src/ui/baza.ts page layout.

## Batch LC: objects
- LC1 `item-drawings`: I-01 (detail pass on 40 bases + six redraws), I-06, I-09. Own: src/render/itemDrawings.ts, marks.
- LC2 `pickups-pads`: I-02 (ground plates), H6 (pad glyphs in the figures' hand). Own: src/render/pickupCard.ts, pad glyph module.
- LC3 `anomalia-desktop`: E11, E12 (faces, phase 3), R14 (desktop layout). Own: src/enemies/anomalia/** drawings, desktop CSS.

## Interleaved
- Q1 fixes (reports/Q1-tester.md, 13 defects) run first; Q1 part two (smoke/e2e legs) after LB.
- Balance B1 after LA (boss scale must not move numbers), B2 after LC.
