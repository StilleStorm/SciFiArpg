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
