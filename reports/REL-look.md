# REL look check (2026-11-30, branch work/look-upgrade-2026-11-30, at 8a7a563)

Build `npx vite build --outDir dist-rel`, then `scripts/shot.mjs` (48 frames, `shots-rel/`) and
`scripts/shot-level.mjs` (10 frames, `shots-rel-level/`). Both scripts ran to the end without an error.

## Frames opened (17 of 58)
`land-title`, `land-base-page`, `base-page`, `land-run`, `run`, `land-run-night`, `land-death`, `death`,
`land-inventory`, `land-roster`; level: `land-mid`, `land-exit`, `port-entrance`, `port-mid`, `port-exit`,
`port-exit-night`. Not opened: the other 41 (settings, sklep, ticket, cookies, obstacles, page turn, lefty, joystick,
update form, wash samples, land-entrance, the two lefty exits, land-exit-night).

## Verdict: nothing clearly broken, no fix made
- **Title**: frame, type and stamp sit right. The mascot is still the old thin stick robot (see Open).
- **Base** (wioska landscape, lądowisko portrait): huts, urzędnik, tablica, przystanek, paczkomat, labels and washes all
  drawn and separate; the redrawn Konsultant and Pralka read at play size; page edge, perforation and the exit fold whole.
- **Run** (both orientations): the Pralka covers what is behind her, props (sticky note, card, clip, blot, coffee ring)
  are whole, the stamp is legible. Zone walls are continuous cabinet runs with end posts and a dashed threshold in the
  door gap (`land-mid`, `port-mid`); the outer page edge is hatched. HUD form, pads and footnote slip do not collide with
  each other.
- **Night** (`land-run-night`, `port-exit-night`): strokes invert cleanly, walls, props, hero, plan and pads all present;
  washes stay quiet.
- **Enemies** (`land-exit`): three Spersonalizowane with eye, lashes, hats and legs readable, mid draw-in (dashed) as
  intended; a boss edge shows at the right.
- **Death, inventory, roster**: forms complete, no clipped text, item plates and the hero portrait drawn.

## Open (seen, not fixed: none is a break, each is a judgment for the look reviewer)
1. Title mascot was never redrawn to the new hand (ART-2 listed `src/ui/title.ts`; no commit touched it tonight). It is
   now the one figure in the old pen. Not a regression.
2. Landscape, exit in the top-left corner (`land-exit`): the HUD form covers the upper half of the exit fold; the lower
   half and the "dalej" label stay visible. Portrait shows the whole fold.
3. Plan strony (the page thumbnail on the left edge): in portrait it sits at the hero's height, so when the hero stands in
   a door it hides the end of the wall behind it (`port-mid`). Its exit corner mark reads as a small black square rather
   than a dog-ear (`land-exit`, `port-exit`).
4. Portrait base footnote slip (`base-page`): note 2 is cut after its second line mid-sentence ("...albo mniej jednych").
   Not checked whether this is older than tonight.
5. World drawings pass under the pads and their labels (a drawer under "Piana" in `land-mid`, a blot under "Wirowanie" in
   `port-mid`). Expected for a HUD over a moving page; the labels stay readable.
6. ART-6 item drawings and cast effects are still the old pictogram hand (inventory plates).

## After the check: ART-7 pad glyphs (Pralka, Konsultant)
Both sets of ten redrawn from the figures' own parts (her porthole ring, sock, cabinet, dial, hose, sheet; his kinked cord
and plug, headset with ink ear cup and microphone, spectacles, ticket pad). The glyph format gained two marks next to "~":
"'" for the thin detail pen and "#" for solid ink (`src/ui/pads.ts` `drawGlyph`, `src/heroes/module.ts`). Seen on a
contact sheet of all twenty and on the real pads in `land-run` and `land-run-night`. Still open in ART-7: the other three
heroes' glyphs, the pencilled off state, and the fourth to tenth glyphs have only been seen on the contact sheet, not in game.

## After the check: ART-7 pad glyphs (Petlowiec, Kartograf, Nalesnik)
The other three sets of ten redrawn the same way, in the same three marks: his helmet with aerial, visor eyes, echo, chest
panel and scribbled remark; the range pole with pennant and marks, the theodolite, the hat; the lying disc with its ink flap,
craters and face, the disc on its edge, the flag, the pebble. Seen only on a contact sheet of all thirty (180 px, 52 px, and
52 px on ink), not on the real pads in game. Still open in ART-7: the pencilled off state, and an in-game look at these three.
