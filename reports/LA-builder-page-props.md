# LA3 page-props: builder report (2026-11-30)

## Files
- Created: `src/render/pagePrint.ts`: the printed ticket under the world. It has tractor-feed holes and perforations down both
  edges, a double margin rule and the page number ("– n –", Space Mono 11, bottom outer corner). It also prints two typed blocks
  per page: a greeked paragraph, a field block (typed label, blank and tick box) or a small ruled table. Pitch 14, rows at
  opacity 0.17, holes and rule at 0.3, strokes 0.8-0.9. The rng is seeded from the page's index and obstacle seeds, so it is
  render only. Everything goes in one static group in #page, with no filter and no per-frame work.
- `src/render/obstacles.ts`:
  - `drawPage` adds the print group under the stains. Base pages get only the holes and rule, with no text and no number.
    Location pages that have a floor (centrum, wyżyna) get no text blocks.
  - `drawPage` adds a `g.dried-blots` group above the page ink and below #world, and calls `clearBlots(group)` there.
  - `drawBlot` (R4): the outline is a hatched spread with a 2-unit contour and a solid core at 0.5 size, plus the satellite dots.
  - `drawRing` (R9): the outer rim is broken in two places at 1.9. It has a fine inner arc, a hatched crescent where the coffee
    pooled, and a solid drip ending in a drop.
  - `drawQr` (R9): frame 1.8, cells 1.0, dotted timing marks.
  - `drawSticky` (R9): the folded corner is now a closed shape, hatched, with a crease. A strip of tape is stuck over the
    corner.
  - `drawClip` (R9): redrawn as a real Gem clip with three runs and three bends at 1.8, a fine line along the wire, and cast
    hatching under the wire and at the bend.
- `src/render/ink.ts` (blot code only, R15 and B7):
  - New export `clearBlots(layer)`. It cancels and removes every pooled blot and sets where dried blots go.
  - When a blot starts to dry it moves out of #fx into the page's dried layer, so it sits under the figures and pickups and never
    on a gwiazdka.
  - Large blots (size >= 8) dry in 1.2 s and are removed about 4 s after the hit.
  - Every page draw, including the base and the finale (both go through `drawPage`), starts with no blots.
- `src/render/stations.ts` (only the base-prop drawers, B5 prop part):
  - Hut: plank front, hatched side wall, tiled roof in two rows of arcs, a hatched side plane on the roof, gutter, drainpipe,
    arched door on a doorstep, window with a sill.
  - Town house: hatched side wall, cornice, four course lines, sills and mullions. The hatched windows now really show hatching:
    the inline paper fill used to override the pattern.
  - Landing scorch: hatched soot with blast streaks, the chalk circle in two broken arcs, eight survey ticks, and a painted L
    drawn as a path, not text.
  - Square: a kerb of laid stones and rows of cobble arcs. The dashed rings are gone.
- `src/style.css` (only the existing `.yield` rule for props, R7): a yielded prop is now pencilled. Its strokes become 1 px
  non-scaling dashes "3 4", its hatch fills become `none`, and it keeps opacity 1. The comment in `src/render/propYield.ts` is
  updated to match. Its logic is unchanged.

## Findings
- Done: R3, R4, R7, R9 (clip, ring, QR, sticky), R15, B7, B5 (props: houses, landing ring, square).
- Not done:
  - R9 "lens": the circle in `shots/land-joystick.png` is not an obstacle. It is the floating joystick, which belongs to ui.
  - B5 flag label: it would need a new string and a station-style label, so the flag keeps its pencilled "?".
  - B5 hero, clerk and station weights belong to other batches.
- The planet location sets are untouched apart from the shared `drawBlot`. The location fallback blot is small and was left
  as it is.

## Snapshot and seed impact
- None. Obstacle collision shapes, positions, sizes and seeded layout are unchanged.
- All new randomness is either render-only rng (`createRng(o.seed)` or a page-derived seed) or the render pen.
- `npx vitest run src/render` passes (93 tests, plus 1 expected fail). `lint:rules` is clean. `tsc` is clean for my files; the
  only errors are in `src/render/enemyFigures.ts`, which another builder is editing.

## SEAMs and i18n
- SEAMs: none. New i18n keys: none.

## PNGs for the look reviewer
- `shots-la3/edge.png`: R4, the hatched blot against the hero; holes and margin rule.
- `shots-la3/header-exit.png`: R3 ruled table block, R9 ring.
- `shots-la3/obstacle-sticky.png`: R9 sticky and clip; typed rows.
- `shots-la3/land-header.png`: R9 QR weight, landscape print.
- `shots-la3/p-tour-jask-pg1-mid.png` and `shots-la3/l-tour-centrum-pg5-mid.png`: R7 pencilled props.
- `shots-la3/la3-base-wioska-hut.png`, `la3-base-wioska-hut-night.png` and `la3-base-ladowisko-scorch.png`: B5 props, B7, and
  the night edition.
- `shots-la3/run-night.png`: print in the night edition.
- Note: enemy figures in the tour frames show page errors (`groundLine` / `eliteInsignia is not defined`) from another builder's
  work in progress in `enemyFigures.ts`. They are not from these files.
