# LA1 builder report: hero figures (2026-11-30)

## Files changed
- `src/heroes/konsultant/figure.ts`: redrawn. Spectacled clerk in a square-shouldered jacket 20 units wide, notched lapels (far one hatched), hatched tie, lanyard and badge with photo, three buttons, two pocket flaps, breast pocket with two pens, side vents, a headset with both ear cups and cushions, a boom microphone, combed hatched hair. The throwing arm is now two segments with a cuff and a hand, and the ticket has typed lines, perforation and a number box. The cable's loose end (`tail`) is a telephone cord with 6 coil turns (`coil()`, a prolate cycloid) ending in a plug with prongs. Trousers are closed hatched shapes in two segments with a knee ring and closed shoes. Wash `ochre` -> `brick` (H9). Arm pivot is now (-9,-15.6) and the lash hand (12.6,-1).
- `src/heroes/kartograf/figure.ts`: redrawn. Tall and narrow: wide-brim hat with a hatched band, profile nose, ear, moustache, a long flared coat with a turned-up collar, belt and buckle, buttons, pocket, hem slits and a hatched hem. A satchel on a strap across the chest, with flap, buckle and a hatched shadow. A rolled map under the arm, with an end spiral and marks. The `instrument` part holds the two-segment arm, the range pole with hatched bands and marks, the flag, a theodolite (6x4.8 box, lens, scale, tripod knuckle) at the sight height (15,-22) and a spike. Thin legs with puttee wraps (`legDetail`) and laced boots. Scale stays 1.25 (see H1 note below).
- `src/heroes/petlowiec/figure.ts`: redrawn. Ribbed collar ring, a bulkier suit with hip seams, a chest panel with three dials, needles and two switches, a hatched backpack with straps and rivets, a ribbed hose from the pack to the panel, tube sleeves with three ribs at each elbow and round gloves, thick legs ribbed three times at the knee (`legDetail`), heavy closed boots. The helmet gained more rivets, a visor glint and a neck seal. The remark strokes went 1.9/3.4 -> 1.4/2.6 so they stay under 2.5 after scale.
- `src/heroes/pralka/figure.ts` (R8): the face, rivets, typed lines and sock moved to `detail`. Added: programme-dial ticks and pointer, a panel seam down the side with five rivets, a hose clamp with a screw, a drawer grip, a paper clip on the form, a third typed line, a hatched plinth, and a door hinge and latch. The inner porthole ring is now detail.
- `src/heroes/nalesnik/figure.ts` (H2): the disc strokes (rim, lip arc, craters) use `vector-effect: non-scaling-stroke` at 2.2 css px (2.5 rounded up), detail 1.3, crater smiles 1.25. The rim no longer goes to a hairline when rolling or to 4 px when flat. The orbit ring is drawn at detail weight and the pebble glint is 1.0 figure units, so 1.27 on the page.
- `src/render/heroFigures.ts` (H2/R8): `HERO_CONTOUR_PX = 2.2`, `HERO_DETAIL_PX = 1.3` (exported). `inner` carries `stroke-width = 2.2 / (figure scale x size)`, so every hero is drawn at 2.2 on the page whatever its scale; the Pralka was 2.58. `detail` paths, the cable `tail` and the echo circle are drawn at 1.3 / scale. Hatched legs (`legHatch`) and `legDetail` paths are swapped with the leg frames in `patchFigure`.
- `scripts/shot-hero-figures.mjs` (new): each hero standing and mid-stride at 4x, beside one Urządzenie at 2x in portrait and landscape, and in the night edition. `HEROES=a,b` limits the run.

## Shared-file edits (additive)
- `src/heroes/figureKit.ts`: added optional `FigureDef.detail`, `FigureDef.legHatch`, `FigureDef.legDetail`, optional `PartDef.detail`, the required `Parts.legDetail: SVGPathElement[]` (only heroFigures.ts builds `Parts`), and the helper `limbPath(a, k, b, half, foot?, joint?)`, which draws a closed two-segment limb with a knee ring and a closed shoe.

## Findings
- H1 done for all three. Each figure has 35 to 45 strokes in under 45 path elements. The silhouettes differ: a boxy clerk with a cord, a tall coat with a pole and a hat, and a round helmet on a bulky suit. Anatomy differs too: hatched trousers and shoes, thin puttees and boots, thick ribbed legs and heavy boots. Not done: the `scale` was not raised to 1.4 for the Kartograf. `heroes/auto.ts` `SIGHT_SCALE = 1.25 * 1.15` places the laser's origin, so raising the scale would move gameplay geometry. Instead he is drawn taller in figure units (hat top -36, about 71 world units before HERO_SCALE). Konsultant 1.35 and Pętlowiec 1.3 are unchanged; all humanoids now stand about 65 to 73 world units before HERO_SCALE.
- H2 + R8 done: contour 2.2, detail 1.3, hatch unchanged, nothing over 2.5 after scale. The Naleśnik squash is fixed through non-scaling strokes on the disc only. Side effect: in landscape (zoom 0.75) the disc rim stays 2.2 css px while other contours are about 1.65 css px.
- H9 done: Pralka indigo, Konsultant brick, Pętlowiec violet, Kartograf green, Naleśnik ochre.
- H8 not done: not cheap. `MIN_VIEW_H_LANDSCAPE` is pinned by `camera.test.ts` and by the "1200-unit page fills the width" rule (at 460 the view is about 995 wide), and moving the pads is ui CSS, which is outside this brief.

## Snapshot / seed impact
None. No hit radii, speeds, damage, spawn or rng consumption changed (the pancake's rng draws are untouched). Hero tests (20 files, 792), render and ui tests pass, lint:rules is clean, tsc is clean.

## SEAMs
None.

## New i18n keys
None.

## Screenshots (shots-la1/, judged)
The figures are now as dense as the Urządzenia. Small parts read at 2x and stay separate at 4x, with no ban-list items and no new colour. In a melee the Konsultant is now findable, because of the spectacles, headset and cord. One weak spot: the Pętlowiec's far arm crosses the hatched backpack, which makes a dense corner at the lower left. The walk frames change the legs only modestly, as before.
- `shots-la1/fig-konsultant-stand.png`, `fig-kartograf-stand.png`, `fig-petlowiec-stand.png`, `fig-pralka-stand.png`
- `shots-la1/fig-port-kartograf.png`, `fig-land-petlowiec.png`, `fig-night-konsultant.png`, `fig-nalesnik-walk.png`
- `shots-la1/atk-konsultant-045.png`, `atk-kartograf-060.png` (the lash and laser anchors still sit on the hand and the theodolite), `hero-konsultant-skill1.png`
