# S2 perf review: where a 40-enemy frame goes (2026-11-30)

By reading only. Nothing was run, profiled or changed. The smoke gate's number (40 enemies,
~20.7 ms average per frame on a loaded 2-core machine) is the target. Line numbers are from this
tree (`work/quality-read-2026-11-30`); a few are marked `~` where I read the block, not the gutter.

## Verdict in four lines

1. The script side of a frame is already disciplined (one `<g>` per entity, cached transform
   strings, pooled blots and damage numbers, signatures before DOM writes). I estimate the whole
   JS path at 40 enemies at 1–2.5 ms. It is not where 20.7 ms goes.
2. The frame is spent in the browser's paint: every frame in which anything in `#world` moves, the
   **whole viewport** is run through `feTurbulence` + `feDisplacementMap` (P-1), and every frame
   in which the camera moves, the **whole SVG** (paper, every prop, header, world, fx) is painted
   again because the camera is a `viewBox` write (P-2). In headless Chromium on two loaded cores
   both are done on the CPU.
3. Spikes (not the average) come from `drawIn`/`eraseOut`/`strike`: `getComputedStyle` +
   `getTotalLength` per path and one tween per path, on every spawn and every kill (P-3).
4. Everything else is small and listed for completeness; do P-1, measure, then decide on P-2.

Nothing below touches the sim's rng or the step order except P-9 and P-11, which are marked.

## Ranked findings (gain per effort)

| rank | id | what | gain | effort | look risk |
|---|---|---|---|---|---|
| 1 | P-1 | Wobble filter: full-viewport turbulence every frame | large | S–M | low if done as below |
| 2 | P-4 | Hidden claim bubbles stay painted (opacity 0, not hidden) | small–medium | XS (CSS) | none |
| 3 | P-3 | `drawIn`/`eraseOut`/`strike`: computed style + path length per path per spawn/kill | medium (spikes) | S | none |
| 4 | P-5 | Blot drying: a `color-mix` style write per blot per frame for 2.6 s | small–medium | XS | none |
| 5 | P-6 | HUD: two `clientWidth` reads + three formatted strings every frame | small | S | none |
| 6 | P-7 | Enemy patch: strings and DOM reads per enemy per frame | small | S | none |
| 7 | P-2 | Camera as `viewBox`: static page layer repainted every moving frame | large (unproven) | L | medium |
| 8 | P-8 | Render-frame garbage (arrays, sets, closures per frame) | small | S | none |
| 9 | P-9 | Sim-step garbage and two O(n²) scans | small | S | none (determinism: see note) |
| 10 | P-10 | Tween list: two arrays per frame, one tween per stroke | small | S | none |
| 11 | P-11 | Step catch-up: a slow frame runs up to 15 steps | small (tail) | XS | none (determinism: see note) |
| 12 | P-12 | Spawn path: `querySelector` per new view, layout observer records | small | XS | none |

---

### P-1. The pen wobble filter runs fractal noise over the whole screen every frame
**Where:** `index.html:29-32` (`#wobble`: `feTurbulence fractalNoise, numOctaves=2` →
`feDisplacementMap`), `index.html:63` (`<g id="world" filter="url(#wobble)">`),
`render/camera.ts` `apply()` (~l.119-137: the filter region is set to the view + 8 units and
rewritten whenever the camera moved a whole unit), `render/stage.ts:33-45` (seed every 500 ms).

**Per frame at 40 enemies:** a filtered group is one paint unit. Any child transform change
(40 enemies walking = every frame) invalidates the whole filter result. The browser then
(a) rasterises `#world` into an offscreen surface the size of the filter region, (b) evaluates
`feTurbulence` for every device pixel of the region, (c) runs the displacement map over it.
Region = the full view: 390 x 844 css px in portrait is 0.33 M px at DPR 1 (the smoke machine),
1.3 M at DPR 2, 3 M at DPR 3 (phones). Turbulence is a per-pixel, per-octave Perlin evaluation
and is the classic slow primitive: it is CPU-computed in Skia and its result is **not cached
between frames** when the filter is re-run. While the camera follows the hero, `apply()` also
writes four attributes on `<filter>` per frame, which rebuilds the filter and so even defeats any
reuse of the noise.

**Why it is the top suspect:** it is the only per-frame cost that scales with screen area rather
than entity count, it is on every frame of a fight, and software raster on two loaded cores is
exactly where it hurts. It also explains why the frame is over budget although the JS is light.

**Patch (not applied), in order of preference:**

(a) Take the noise out of the per-frame path: replace `feTurbulence` by a pre-rendered noise tile
fed through `feImage` + `feTile`. The tile is rasterised once per seed and cached as a bitmap;
only the displacement runs per frame.

```html
<!-- index.html, replaces the #wobble filter body -->
<filter id="wobble" filterUnits="userSpaceOnUse" x="0" y="0" width="390" height="844"
        color-interpolation-filters="sRGB">
  <feImage id="wobble-noise" x="0" y="0" width="256" height="256" result="tile"
           preserveAspectRatio="none" />
  <feTile in="tile" result="noise" />
  <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.5"
                     xChannelSelector="R" yChannelSelector="G" />
</filter>
```
```ts
// render/stage.ts — sketch. Four tiles built once at boot, the way render/paper.ts builds the grain tile:
// an <svg 256x256> data URI holding feTurbulence(baseFrequency 0.02, numOctaves 2, stitchTiles="stitch", seed k).
const TILES = [1, 2, 3, 4].map(noiseTileUri);           // built once
tick(dtMs) { ...every 500 ms: stage.noise.setAttribute('href', TILES[i = (i + 1) % 4]); }
```
`stitchTiles="stitch"` makes the 256 tile seamless. Four tiles in rotation read the same as 997
seeds (nobody can tell the 5th boil frame from the 1st). `feTile` needs the `feImage` subregion in
user space, which the `x/y/width/height` above give. Check in Chromium and in iOS Safari: Safari
has had `feImage` bugs; if it misbehaves there, fall back to (b) on WebKit only.

(b) If (a) fails on a target browser: keep `feTurbulence` but stop rebuilding the filter while the
camera pans. Set the region once per page to the page bounds (`camera.ts apply()`: write
`x/y/width/height` only when `bounds` change, not per unit of camera travel). Browsers clip the
filter's work to the visible part, so the cost per frame does not grow, and the four attribute
writes per frame and the filter rebuild go away. Smaller gain than (a); one-line change.

(c) Last resort, a look decision (parked for the player, not recommended before measuring):
filter only figures that changed stroke geometry, i.e. bake the wobble into path data at
`assemble` time and drop the live filter. Loses the 2 fps "boil"; DESIGN §3 names the wobble on
the world group, so this is a DESIGN change.

**Expected gain:** large. If the filter is what I think it is, (a) alone should bring the smoke
frame under the 16.7 ms floor. **Look risk:** (a) none if the tile has the same frequency and
scale; compare `npm run shot` before/after at 400 % on a figure's contour. **Determinism:** none
(render only; the wobble seed is not the run's rng).

### P-2. The camera is a `viewBox` write, so nothing on the page is ever reused
**Where:** `render/camera.ts apply()` (~l.119-127), `index.html` (`#page`, `#world`, `#fx` in one
`<svg id="stage">`), `render/obstacles.ts:678-751` (page drawing: paper `rect fill=url(#paper)`,
props, header), `style.css:146-152`.

**Per frame:** while the hero walks the camera eases (`follow`, exponential), so the view string
changes on every frame and for roughly a second after he stops. A `viewBox` change repaints the
entire SVG: the paper pattern over the whole view, every prop path of a 1200 x 1600 page that
intersects the view (`obstacles.ts` is 945 lines of drawing; dozens to hundreds of paths), the
header text, then world and fx. None of it can be kept as a texture because SVG children are not
compositor layers.

**Patch (not applied; L, only if P-1 does not close the gap):** split the stage into two stacked
`<svg>` elements with the same `viewBox` logic: `#stage-page` (paper, props, header: static
between page turns) and `#stage` (world, fx). Give the page SVG a fixed `viewBox` equal to the
page + overscan and move it with a CSS transform on the element (`will-change: transform`;
`translate3d(-left*zoom, -top*zoom, 0)`), so it is rasterised once per page turn and panned by the
compositor. The world SVG keeps the `viewBox` camera. `screenToWorld` keeps using the world SVG.
`propYield`/`headerYield` class toggles then repaint the page layer only when a prop actually
yields.

**Risk:** medium. A 1200 x 1600-unit page at DPR 3 is a large texture (Chromium tiles it, WebKit
may not: test on an iPhone before committing); text in the header must stay crisp (it will, the
layer is rasterised at device scale as long as the transform is a pure translate); z-order between
`#page` holes/exits and `#world` is unchanged. **Gain:** large on paper, but unproven: measure
P-1 first and take a profile's "Paint" share with the filter gone before starting this.

A cheap partial: the paper grain is the largest painted area. If the profile shows the pattern
fill as hot, draw the grain as the CSS background of `#stage` (the `--paper-noise` variable
already exists, `render/paper.ts`) with `background-position` set from the camera per frame, and
drop the in-SVG `rect`. Same look, one tiled blit instead of a pattern raster.

### P-3. Drawing in and rubbing out: computed style and path length for every path, a tween per path
**Where:** `render/ink.ts:37-54` (`collect`: `getComputedStyle(node)` and `getTotalLength()` per
geometry node), `:57-92` (`dashAnim`: one `tween` and one closure per part), `:116`
(`worldBox`: `getBBox()`), `:146-172` (`strike`: `getBBox`, two `getTotalLength`, `eraseOut`),
`render/view.ts` sync (~l.108: `drawIn(g, ms)` on every new view), `render/bindings.ts`
(`enemy:died` → `strike`).

**Per event:** a contraption is roughly 15–30 paths. A spawn costs that many `getComputedStyle`
(each forces a style recalc of a dirty tree; the tree is dirty every frame because 40 transforms
were just written) and as many `getTotalLength` (path geometry build). A wave of 40 at page entry
is ~1000 of each in one frame, then ~1000 live tweens writing `style.strokeDashoffset` each frame
for 0.3 s. A kill does it again for the struck figure (`eraseOut`), preceded by `getBBox` (forced
layout). Five kills in one frame of a swarm: ~150 style reads, 150 tweens. The trickle spawner and
every projectile/zone/summon with `drawInMs` pay the same per unit.

**Patch (not applied):**
```ts
// render/ink.ts
const lenByD = new Map<string, number>();            // part-library paths repeat: one measurement per shape
function lengthOf(node: SVGGeometryElement): number {
  const d = node.getAttribute('d');
  if (d === null) return node.getTotalLength();
  let len = lenByD.get(d);
  if (len === undefined) { len = node.getTotalLength(); if (lenByD.size < 4000) lenByD.set(d, len); }
  return len;
}
const partsOf = new WeakMap<Element, Part[]>();      // a figure drawn in is rubbed out later: same parts
function collect(root: Element): Part[] {
  const kept = partsOf.get(root);
  if (kept && kept.every((p) => p.node.isConnected)) return kept;
  ... as now, with lengthOf(node); stroked/filled from the node's own `stroke`/`fill` attributes and the
      inline style first, `getComputedStyle` only when neither says (classes) ...
  partsOf.set(root, out);
  return out;
}
```
and in `dashAnim` drive all parts of one figure from **one** tween (loop over the parts inside the
step, each with its own start offset) instead of n tweens. `strike` can take the box from the
figure's known half-width/top/feet (the enemy `FigState` has `hw`, `top`, `feet`) instead of
`getBBox`; pass it in from `bindings.ts` where available and keep `getBBox` as the fallback.
Invalidate `partsOf` when a figure is rebuilt (escalation: `buildFigure` in `patchEnemy`).

**Gain:** medium, on the worst frames (page entry, swarm kills, boss adds), i.e. the hitches a
player feels and the tail of the smoke average. **Risk:** none to the look (same animation);
the escalation rebuild must drop the cache or the new parts are not drawn in.

### P-4. Forty silent claim bubbles are still in the paint
**Where:** `style.css:1019-1024` (`.bubble.bubble-off { opacity: 0 }`),
`render/enemyFigures.ts` (`buildBubble`, one per enemy with a claim), `render/bubbleFocus.ts`
(`BUBBLE_CAP 2`).

**Per frame:** at most 2 bubbles speak; the other ~38 are a path plus 1–3 `<text>` each at
opacity 0 inside the filtered world group. Opacity 0 content is still laid out, still recorded on
every repaint of `#world` (every frame, see P-1) and still enlarges the group's bounds (bubbles
stand ~60 units above the figures, so the filtered source area is bigger than the figures need).

**Patch (not applied), CSS only:**
```css
.bubble { transition: opacity 0.18s linear, visibility 0s linear 0s; }
.bubble.bubble-off { opacity: 0; visibility: hidden; transition: opacity 0.18s linear, visibility 0s linear 0.18s; }
```
The fade stays; after it the bubble leaves the paint. `restack`'s selector
(`.bubble:not(.bubble-off)`) and `bindings.ts` (adds `bubble-off` on death) are unaffected.
**Gain:** small–medium (38 text runs out of every world repaint). **Risk:** none; check one shot
of a fight that the two speaking bubbles still fade in.

### P-5. A drying blot writes a `color-mix()` fill every frame for 2.6 s
**Where:** `render/ink.ts:238-250` (`mix()` in the wet tween 300 ms, the dry tween 1800 ms after a
500 ms hold), `BLOT_MAX = 20`.

**Per frame in a fight:** up to 20 pooled blots, each in a tween that sets
`node.style.fill = color-mix(in srgb, var(--ink) N%, var(--paper))` every frame: 20 inline style
writes, 20 style recalcs with a `var()` + `color-mix` resolution, 20 repaints in `#fx`. `N` is
already rounded to a whole percent, but the string is written even when `N` did not change.

**Patch (not applied):**
```ts
let lastPct = -1;
const mix = (pct: number): void => {
  const q = Math.round(pct / 4) * 4;                 // 4 % steps: 20 writes over the life instead of ~125
  if (q === lastPct) return;
  lastPct = q;
  node.style.fill = `color-mix(in srgb, var(--ink) ${q}%, var(--paper))`;
};
```
(`lastPct` lives in the pool slot; reset when the slot is reused.) **Gain:** small–medium in a
crowded fight. **Risk:** a 4 % step on a stain that takes 1.8 s to dry is not visible; the look
reviewer should confirm on one clip. Stream 1's LA3 touches blot code in `ink.ts` (lighter
obstacle blots, lingering blots): hand this to that builder, not a parallel one.

### P-6. The HUD reads layout twice and formats three strings on every frame
**Where:** `ui/hud.ts:213-265` (`update`), called from `main.ts:708` after `game.render`.

**Per frame:** `argument.blank.clientWidth` (l.237) and `racja.blank.clientWidth` (l.248) are
layout reads made right after the frame's writes (40 transforms, `viewBox`, tween styles), so each
frame pays a forced synchronous style + layout from script, twice when the Argument line was
rewritten in between (write at l.241-245, read at l.248). Also per frame: the racja string
(l.215), `racja.value.textContent` read back for the `long` class (l.216), `reputacjaText(s)`
(two template strings), and `t('ui.hud.pages', …)` with interpolation (l.230), all built before
`setText` finds them unchanged.

**Patch (not applied):** widths from a `ResizeObserver` on the two blanks (the `invalidate()`
entry already exists for exactly this; keep it as the manual trigger), stored in `cache`; read
both widths before any write. Key the texts on numbers:
```ts
const hp = Math.max(0, Math.ceil(p.hp));
if (hp !== cache.hp || p.hpMax !== cache.hpMax) { cache.hp = hp; cache.hpMax = p.hpMax; const v = `${hp}/${p.hpMax}`;
  racja.value.textContent = v; racja.value.classList.toggle('long', v.length > LONG_RACJA); }
// same for (level, round(xp), reversed) and (phase, pageIndex, pageCount)
```
**Gain:** small (the layout would run at the end of the frame anyway; what is saved is the second
pass and ~6 short-lived strings per frame), but it makes the profile readable: "Layout" stops
being billed to script. **Risk:** a width that changes without a resize (text size setting,
orientation): both already call `invalidate()`; verify with the text-size shot.

### P-7. Enemy patch: strings and DOM reads per enemy per frame
**Where:** `render/view.ts` sync (~l.112-117), `render/enemyFigures.ts:829` (`g.dataset['tier']`),
`:914` (`claimSig(e)`), `:936` (`bubbleTransform`), `:954` + `render/statusMarkers.ts:90-93`.

**Per frame at 40 enemies:**
- view sync: 46+ entities x (2 x `r1()` number→string + 1 template string) built before the
  compare, also for entities that did not move: ~140 strings.
- `g.dataset['tier'] !== String(e.tier)`: 40 dataset reads (attribute lookup through the
  `DOMStringMap`) + 40 strings.
- `claimSig`: 40 template strings. `bubbleTransform`: 40 strings, and in landscape (zoom < 1) 40 x
  (3 x `n2` + a template + `.trim()`).
- `syncStatusMarkers`: 40 x (`MARKER_ORDER.filter` with a `statuses.some` closure per kind, a
  `join`, a `dataset['sig']` read).
- three `rtOf(e)` calls per enemy (cheap), `attackAt` WeakMap lookup (fine).
About 400 short strings, 80 DOM reads and 80 small arrays per frame: of the order of 0.2–0.4 ms
plus young-generation GC every few seconds.

**Patch (not applied):** compare numbers, build strings only on change.
```ts
// view.ts Slot: { g, x10: number, y10: number, flip: number, seen }
const x10 = Math.round(e.x * 10), y10 = Math.round(e.y * 10);
if (x10 !== slot.x10 || y10 !== slot.y10 || flip !== slot.flip) { ...; slot.g.setAttribute('transform', `translate(${x10 / 10} ${y10 / 10})${flip < 0 ? ' scale(-1 1)' : ''}`); }
// enemyFigures.ts FigState: tier: number; claimKey: string; claimStruck: boolean; bubbleK: number (zoom factor),
//   compare (st.bubbleSx, st.bubbleSy, k) before bubbleTransform(); statusSig as a bit mask:
let mask = 0; for (const s of e.statuses) mask |= STATUS_BIT[s.kind];   // statusMarkers.ts, no filter/some/join
if (mask === st.statusMask) return; st.statusMask = mask; ...existing body...
```
**Gain:** small. **Risk:** none; `x10 / 10` prints the same text `r1` does, so the screenshots
are byte-identical. The LA2 batch owns "the enemy part of view patching": fold this into LA2
rather than opening the file twice.

### P-8. Render-frame garbage in `game.render`
**Where:** `game.ts:207-225`; `render/camera.ts keepOutBlocks` (`.map` + object per block) called
twice per frame (l.218, l.219) and again by every stamp; `freeViewRect`; `headerYield.frame([s.player,
...s.enemies])` (a 41-element array + a `.some` closure per frame, `headerYield.ts:16`);
`bubbleFocus.ts updateBubbleFocus` (`new Set(pickBubbles(...))`, the `best` array and its
objects, `best.map`); `enemyFigures.ts bubbleShift` for each speaking bubble: `dataset['box']`
string split + `map(Number)` twice, two `inflate` maps, `avoidBoxes` closures and arrays.

**Patch (not applied):** compute `const blocks = keepOutBlocks(camera)` once per frame and pass it
to both callers; `headerYield.frame(player, enemies)` with two loops, no spread; keep the bubble
box as numbers on `FigState` (set where `data-box` is written, `enemyFigures.ts:246`) instead of
parsing the dataset; reuse one `Set` in `updateBubbleFocus` (`shown.clear()` then add) and compare
before swapping. Skip `headerYield`/`propYield` entirely when the camera's view string did not
change and no figure is within the header band (`y < HEADER_BAND + r`).
**Gain:** small. **Risk:** none.

### P-9. Sim step: per-step garbage and two quadratic scans
**Where:** `world/enemyInfo.ts:22` (`trackEnemies`: one new object per enemy per step, and the
`seen` map only grows: `forgetEnemies()` has no caller outside tests in this tree);
`enemies/ai.ts:440-468` (`[...s.enemies]`, `new Map` per step, `ownAffixes(lead).filter(...)` per
enemy per step, the `zweryfikowany` aura loop k x n, and `s.enemies.includes(e)` inside the loop =
n² = 1600 compares per step); `systems/combat.ts:132` (`[...s.enemies]` again);
`enemies/ai.ts:286-306` (`steerStep`: every enemy tests every collider of every obstacle each
step: 40 x all colliders `hypot`); `systems/step.ts:45-49` (grid cleared and filled twice).

**Per step at 40 enemies:** ~40 objects + 3 arrays + 1 map + up to 40 filtered arrays; ~1600
compares; 40 x (colliders on the page) distance tests. Of the order of 0.1–0.3 ms per step, and at
20.7 ms per frame the stepper runs ~1.24 steps per frame.

**Patch (not applied):**
- `trackEnemies`: `if (!seen.has(e.id)) seen.set(e.id, describeEnemy(e))` (an enemy's family and
  boss flag never change; `elite` is set at spawn), and call `forgetEnemies()` from the run
  start (`world/run.ts createRun` or `game.start`). That also closes the unbounded map.
- `ai.ts`: keep `byId` and the copy as module-level scratch (`length = 0` / `clear()`); replace
  `s.enemies.includes(e)` with a `rt.dead`/`e.hp <= 0` flag or a per-step `Set` built once;
  compute `rt.shared` only when `rt.packOf !== undefined`, and reuse an empty frozen array
  otherwise.
- `steerStep`: a static grid of colliders built once per page (`createGrid` at 128), queried with
  `e.r + maxColliderR + 26`.
**Gain:** small. **Determinism:** the order of enemies and of rng draws must not change: keep
iteration over the same snapshot order; the collider grid changes the **order** in which push
terms are summed, which changes floating-point sums in the last bit and can diverge a seed.
Either iterate candidates sorted by obstacle index, or leave `steerStep` alone (my
recommendation: leave it; the gain does not pay for a replay risk).

### P-10. The tween list
**Where:** `render/tween.ts:35-51`.
**Per frame:** a `finished` array and `active.filter(...)` (new array of every live tween) each
frame; live tweens in a fight: 20 blots, up to 10 damage numbers (each writes a `transform`
string and `style.opacity`), struck figures (n per figure, see P-3), stamps, bubbles' red lines.
With P-3 unfixed the list holds hundreds of tweens for 0.3 s after a wave.
**Patch (not applied):** compact in place (write index) instead of `filter`; keep `finished` as a
module scratch array; damage numbers: skip the `opacity` write while `p < 0.45` (it is `1`).
**Gain:** small; mostly rides on P-3. **Risk:** tweens added from inside a `step`/`done` callback
must still survive the compaction (today they are pushed to the old array while `current` is
iterated; keep that property and cover it with the existing `tween.test.ts`).

### P-11. A slow frame is answered with more steps
**Where:** `core/loop.ts:2` (`MAX_FRAME = 0.25`) and `:8-15`.
**What happens:** a 250 ms hitch (a page entry with P-3, a GC, a tab switch) is followed by one
frame running 15 sim steps, which is itself slow, and so on down. At 20.7 ms average the loop is
already at 1.24 steps per frame.
**Patch (not applied):** cap catch-up at 3 steps per frame and drop the rest
(`let n = 0; while (acc >= step && n++ < 3) …; if (acc >= step) acc = 0;`).
**Gain:** small, on the tail only. **Determinism:** a run is a function of the seed and the
**number of steps and inputs**, not of wall time, so dropping time is safe for seeds; but the
smoke script counts wall time for some waits, so its legs that wait in seconds may need a few
more frames. Q2-410 (music note late after a hitch) is the same hitch seen from the audio side.

### P-12. Small things on the event path
- `render/view.ts` (~l.100): `layer.querySelector(':scope > [data-over]')` for every new figure,
  projectile and summon view: a scan of the layer's ~50 children per spawn. Keep the first
  `data-over` node in a variable (set on append, cleared in `clear()`/on its removal).
- `enemyFigures.ts:281` (`restack`): a four-level selector over the layer each time a bubble
  falls silent, plus a DOM move of the figure inside the filtered group. Rare (hysteresis in
  `pickBubbles`); leave.
- `ui/keepOut.ts:88-104`: every class toggle anywhere in `#ui` queues a mutation record, and
  `screenLayout()` (called 3+ times per frame) drains them and builds two arrays/sets per record
  in `moved`. Pad cooldown toggles (`cooling`) are frequent. Cheap, but when a non-paint class does
  flip (the `.upd` line, a note), the next reader runs `measureLayout`: ~12
  `getBoundingClientRect` and three class flips, in the middle of the render. Fine as is; just do
  not add per-frame class toggles under `#ui`.
- `audio/bindings.ts`: `enemyOf(id)` is a linear `find` per hit sound; sounds are voice-capped.
  No finding.
- `render/bindings.ts`: `spot()` builds a string key per death; `g.querySelectorAll('.bubble')`
  per death. No finding.

## Checked and found in order
- DOM growth: blots pooled at 20 (`ink.ts:194`), damage numbers pooled at 10, struck figures and
  their marks removed by their tweens, margin notes and tap marks removed, `struckAt` capped at
  24, `stage.world/fx.replaceChildren()` on start/adopt/stop. The only unbounded structure I
  found is `enemyInfo.seen` (P-9), which is data, not DOM.
- No `innerHTML` in the loop; no `getBBox`/`getBoundingClientRect` per frame (only per kill, P-3,
  and per layout change); no per-enemy `querySelector` in the steady state (only bosses with a
  survey/posts: `enemyFigures.ts:689-796`, one boss at a time).
- Pairwise separation uses the grid (`ai.ts:316`); player attacks use the grid
  (`combat.ts:116`). The grid reuses its cell arrays.
- The wobble is re-seeded twice a second, never per frame (`stage.ts`), as the architecture says.
- Leg animation writes `d` only on a phase flip; attack poses write `transform` only on change.

## Measured by reading, not profiled
- I did not run anything. Every millisecond figure above is an estimate from operation counts; the
  ranking between P-1 and P-2 in particular rests on how Chromium rasterises filters and SVG,
  not on a trace.
- The smoke machine is headless Chromium on two loaded cores, most likely without a GPU. That
  makes raster cost (P-1, P-2, P-4) look worse than on a phone with a GPU, and makes DPR 1 hide
  the area scaling a DPR 3 phone has. Both directions of error are possible: verify on one real
  phone before spending L effort on P-2.
- "40 enemies" in the smoke gate may include their spawn frame; if the average was taken across
  the wave's draw-in, P-3 is a larger share than I ranked it.
- I did not read `heroFx.ts`, `attackFx.ts` beyond `attackAt`/`setStroke`, `tunnelFx.ts`,
  `wash.ts` or `obstacles.ts` in full, nor the anomalia renderers. Wash groups (one or two per
  enemy, `enemyFigures.ts addWash`) are extra filled area under the filter; if they use
  `mix-blend-mode` or their own filter anywhere, that is a P-1-class cost I did not see.
- I assumed a contraption has 15–30 paths; the part count sets the size of P-3.

## Suggested measuring order for stream 1
One change at a time, same seed, same smoke leg (40 enemies, hero walking so the camera moves),
note avg and p95 frame time:
1. **Baseline split, no code change:** in DevTools or the smoke page, remove the attribute
   `filter` from `#world` at runtime and read the frame time. This one number says whether P-1 is
   the story. (Expect a drop of several ms. If it is under 1 ms, skip P-1 and go to step 4.)
2. **P-4** (two CSS lines), re-measure with the filter back on. Free, and it shrinks what the
   filter has to process.
3. **P-1 (a)** behind a flag (`?wobble=tile`), compare shots at 400 %, measure. If Safari is
   wrong, P-1 (b).
4. **Hero standing still vs walking** with 40 enemies: the difference is P-2's share (camera
   repaint). Only if it is more than ~3 ms is the split-stage work worth planning.
5. **P-3**: measure the single worst frame at page entry and at a 5-kill frame (p99, not the
   average) before and after.
6. **P-5, P-6, P-7, P-8** as one "per-frame churn" commit; expect well under 1 ms together on the
   average, fewer GC pauses.
7. P-9 to P-12 only if a profile still shows script above ~2 ms.

## Questions parked (the player is away)
1. If P-1 (a) cannot be made identical on iOS Safari: is a static wobble on WebKit only (no
   2 fps boil there) acceptable? Recommendation: yes, the boil is a nicety, a 60 fps fight is not.
2. P-1 (c) / dropping the live filter altogether is a DESIGN §3 change. Recommendation: do not,
   unless steps 1–3 fail.
3. P-11 (cap catch-up at 3 steps): accept that a hitch loses game time instead of replaying it?
   Recommendation: yes; the pause sheet already says "nothing is replayed on resume".
