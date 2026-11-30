# ART stream 3 (2026-11-30, unattended)

- ART-2 A+B: Konsultant, Pętlowiec, Kartograf, Naleśnik redrawn on the ART-1 rig (figure.ts x4, stop frames in shot-hero-figures.mjs). `npm run check` exit 0. Builder reports: reports/ART2-builder-{a,b}.md. Gate run by the lead, not an opus integrator (budget).
- Not started (budget: the two fable builders cost about 14 of 20 USD): ART-3 families, ART-7 pad glyphs, ART-6 items and cast effects.

## Seams and parked questions
- SEAM (poseKit/heroFigures): `poseRig` overwrites arm and head after `fidget.pose`; Konsultant and Pętlowiec set them in `patch` as a workaround.
- SEAM (figureKit `RigDef`): no bob or stride multiplier, so the Pętlowiec "bob 3" of ART-direction is not met.
- SEAM (figureKit `PartName`): no names for skirt, nod, disc parts (Kartograf, Naleśnik).
- scripts/shot-hero-figures.mjs: frame `7-recoil` no longer triggers a recoil; the Naleśnik silhouette frame is blackened by the script's forced fill (orbit ellipse).
- For the player: Konsultant scale went 1.35 to 1.27 to fit the height range; his echo is concentric at rest rather than coincident. Kartograf sits at about 253 of 260 path commands.
- Not shot: fidgets, profile card, roster, skill shot scripts, summon and enemy copies of the heroes. Frame time unmeasured (outer session).

## Look review of ART-2 (fable): PASS x4, no ban-list breach; fixes left for a later round
- Konsultant: cord arcs behind the back and reads as a backpack hump in silhouette (should drop from the ear cup); cord swing and neck stoop barely visible in the walk.
- Pętlowiec: the visor ring outweighs the pupils (cyclops at 4x); echo arc offset at idle; near hand sits on the backpack corner.
- Kartograf: at play scale nose and moustache merge into a beak (needs a paper gap); green wash fills the whole coat instead of sitting offset down-right.
- Naleśnik: edge-on the face is gone and two craters read as eyes; flag pole ends inside the disc; silhouette is a plain ellipse.
- Shot script: the "nie na temat" caption crosses the chest or face in strike and silhouette frames.

## Round 2
- ART-3 A+B: Urządzenia (`partsDevices.ts`: six trunks, legs, arms, heads, decorations; worst figure 15 elements / 129 commands of 16 / 130) and Powiadomienia (`partsNotices.ts`: slip with bell, envelope with flap jaw, reaching basket, receipt with megaphone) redrawn. `npm run check` exit 0 (2114 tests), `scripts/shot-enemies.mjs` exit 0 (frames in shots-art3/). Gate by the lead. No look review this round. Builder reports: reports/ART3-builder-{a,b}.md.
- Not started (budget): `partsGenerated.ts` (the two builders cost about 10.8 of 15 USD), ART-7, ART-6.
- The four ART-2 look fixes were not folded in: each needs a render-and-look pass, not a few blind lines. They stay listed above.

### Seams and parked questions (round 2)
- SEAM (partsBase `BodyArt`, assemble): no arm layer for Notices, so bell, reach and megaphone arms are baked into the body and do not swing; exported as `NOTICE_ARMS` with shoulder pivots for the integrator.
- Devices: head heights and some top anchors moved, so `Assembly.height` and `legLen` (drawing values) shift a few units for some seeds; no rng, radius or stat change. Fridge and paczkomat are still the closest pair in silhouette; only one see-and-fix iteration.
- Notices, for the look reviewer: mouth lips in the contour pen and the single hatch is the mouth cavity (against the letter of ART-direction 2.3); badge moved to the back top corner; tier 1 lost its megaphone variant. Landscape and night were not re-opened after the last fix.
- Frame time with 40 enemies unmeasured (gate after ART-3 is the outer session's).

## Round 3
- ART-3 C: Wygenerowane redrawn (`partsGenerated.ts`; worst case dragon 129 of 130 commands, hand-counted). `npm run check` exit 0 (2114 tests), `scripts/shot-enemies.mjs` exit 0 (shots-art3/). Gate by the lead. Builder report: reports/ART3-builder-c.md.
- Thinly verified: the builder opened one portrait frame and made no fix pass; the hand variant has not been seen rendered; night, landscape, tiers and elites were not reviewed. The lead opened only boss-wygenerowane.png. Needs a look review.
- SEAM (`src/enemies/partsBosses.ts`, ART-4 A): Hipoteza is built from `bearArt(2)`, `dragonWings(1)`, `dragonTail()`; the bear's back is now a taller hump and the wing root sits about 15 units inside it (visible in boss-wygenerowane.png). Lift the wing root.
- Still open: the four ART-2 look fixes (budget), ART-7, ART-6, frame time with 40 enemies.

## Round 4 (finishing pass)
- Wygenerowane reviewed on rendered frames (bodies, tiers, elites, night, landscape; new `scripts/shot-generated.mjs` pins seeds so all four bodies show). Dragon and nogacz kept. Hand redrawn twice (it read as a jellyfish in a hat, then as a crowned head): now a low palm on seven spread, curved fingers, thumb propped behind, wrist leaning back into a cuff and an open sleeve; `ownLegLen` 36 to 30, anchors moved (drawing values only). Bear: the ears stood touching and read as wool; now two apart on the skull, the third on the hump. `npm run check` exit 0.
- Hipoteza: the loose wing (`dragonWings`, used only by the boss) now stands on the hump's contour, swept back clear of the bubble's tail, with paper under it; the loose tail leaves the rump on the contour; boss drawn height 71 to 75 (`assembleBoss`, drawing value). Seam closed from the Generated side, `partsBosses.ts` itself untouched. `npm run check` exit 0.
- The four ART-2 look fixes, each checked at play size (shots-fin/): Kartograf's nose shortened and the moustache moved to the thin pen with a strip of paper between them; Pętlowiec's round visor is a flat window with two ringed eyes; the rolling Naleśnik keeps an upright face and its craters keep to the rim; Konsultant's cord drops from the ear cup to the shoulder instead of arching behind the head. Left as listed: Kartograf's wash, Naleśnik's flag pole and lying silhouette, Pętlowiec's echo offset. `npm run check` exit 0.
