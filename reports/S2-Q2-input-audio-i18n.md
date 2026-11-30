# S2 Q2 bug hunt by reading: input, audio scheduling, i18n (2026-11-30)

Branch work/quality-read-2026-11-30. Nothing committed, no source, JSON, docs or scripts changed. Q1-* defects not re-reported.
New files (all `*.q2.test.ts`, each run alone with `npx vitest run <file>`, all green: 7 `it.fails` + 4 passing contracts).
I flipped each `it.fails` to `it` once and confirmed it fails on its own `expect` (an AssertionError, not a setup throw), then flipped it back:

- `src/ui/keys.q2.test.ts` (Q2-401), `src/input.q2.test.ts` (Q2-402, Q2-405), `src/world/laws.q2.test.ts` (Q2-403),
  `src/systems/recovery.q2.test.ts` (Q2-406), `src/audio/music/scheduler.q2.test.ts` (Q2-410), `src/items/grammar.q2.test.ts` (Q2-420).

Not run (per brief): check, tsc, build, smoke, e2e, the full test suite. The test files stub `window`/`document` by hand because
vitest runs in `node`. I typed them for strict mode (no `any`, no `!`) but did not run tsc on them, so the lead's `npm run check`
is the first real typecheck.

## Defects, ranked by player impact

| # | id | defect | where | conf. | repro |
|---|---|---|---|---|---|
| 1 | Q2-401 | In mysz, holding Ctrl for a forced walk turns off every game key and hands it to the browser. Ctrl+R reloads, Ctrl+W closes the tab, Ctrl+1 switches tabs, Ctrl+E/F open the address bar or find | `src/ui/keys.ts:157` | high | keys.q2 > "Q2-401 a game key pressed while Ctrl is held…" |
| 2 | Q2-403 | Under "Nie przeszkadzać" a pad press that casts nothing still counts as noise: aggro radius x2 for 4 s, plus the noise trigger (footnote and sound). This happens for a cooling pad, a silenced or stunned hero, bot hours, and Q W E while the Załączniki sheet is open | `src/world/laws.ts:480-493` (listens to `skill:1..3`, not `skill:cast`) | high | laws.q2 > "Q2-403 a pad press that casts nothing…" |
| 3 | Q2-402 | In mysz, pressing or letting go of Shift while the button is held and the mouse is still changes nothing: the hero keeps walking until the mouse moves | `src/input.ts:97,122` (shift read from pointer events only) | high | input.q2 > "Q2-402 Shift pressed during a held click…" |
| 4 | Q2-404 | A mouse click leaves keyboard focus on a pad or HUD button. A later Space or Enter fires that button again: a skill cast, a pause, a tunnel or a potwierdzenie (desktop Chrome/Edge/Firefox; Safari does not focus buttons on click) | `src/ui/pads.ts:533-536`, `src/ui/hud.ts:47-50,75-78`, `src/ui/pause.ts:35-38` | high (by reading) | scripted, see below |
| 5 | Q2-405 | With Celowanie set to Auto and a mouse, in a landscape window (default steering is joystick): a click does not walk. On the right half it does nothing; on the left half it draws a stick under the cursor. DESIGN 2 says Auto mouse clicks "keep the tap-mode meaning" | `src/input.ts:101` | medium (depends on how DESIGN 2 is read) | input.q2 > "Q2-405 in Auto a mouse click…" |
| 6 | Q2-406 | 1, F or the Potwierdzenie note spends a held slip while a law banner (cookies, update, code) holds the clock. DESIGN 2: keys do nothing while a form has focus | `src/systems/recovery.ts:61` (no `s.modal` check) | high | recovery.q2 > "Q2-406 …while a banner holds the run" |
| 7 | Q2-410 | Music: after a frame gap between 0.1 s and 0.5 s (GC, page-turn rebuild, a briefly hidden window) the scheduler hands out steps that are already in the past. `start(t < currentTime)` plays them at once, so a note sounds late by up to 0.4 s; at boss tempo two can land together | `src/audio/music/scheduler.ts:42` | high | scheduler.q2 > "Q2-410 a 0.45 s frame gap…" |
| 8 | Q2-420 | Item names: an adjective that carries its own complement ("zgodny z regulaminem", "wycofany z obiegu", unwanted "zsynchronizowany z chmurą") can come before a plain adjective, which then reads as if it described the complement's noun: "kabel różny zgodny z regulaminem markowy" | `src/items/grammar.ts:37,52` | high | grammar.q2 > "Q2-420 an adjective with a complement…" |
| 9 | Q2-421 | JSON: `screens.error.nameLong` reads "najwyżej {max} znaków" with NAME_MAX = 24, which needs "znaki". Unreachable today because the input has `maxLength = NAME_MAX` | `src/i18n/pl/screens.json:162` | high (text), low (impact) | reading |
| 10 | Q2-422 | Nits: `t('enemies.named.footnote', { serial })` passes a placeholder the string lacks (`src/enemies/ai.ts:257`). The doc comment at `src/ui/pads.ts:410-414` still says "keys 1..3 hold the skill pads, 4 casts the ultimate"; the keys are Q W E R | – | high | key scan (node script, below) |

### Q2-401 Ctrl held = browser shortcuts (desktop, mysz)
- **Player impact:** DESIGN 2 makes Ctrl the forced-walk modifier, so Ctrl is held during fights. Pressing R for the ultimate
  reloads the page (the autosave on visibility keeps the page bookmark, but the page's progress is lost). Pressing W for skill 2
  closes the tab. Pressing 1 for a slip jumps to the first tab. While Ctrl is held, nothing in the game fires.
- **Expected:** during play, a game key works the same with Ctrl held and never reaches the browser. **Actual:** `onKeyDown`
  returns on `ev.ctrlKey` before `preventDefault` (keys.ts:157).
- **Fix** (Chrome reserves Ctrl+W, Ctrl+T and Ctrl+N; a page cannot stop those. See Questions):
```diff
--- a/src/ui/keys.ts
+++ b/src/ui/keys.ts
@@ const onKeyDown = (ev: KeyboardEvent): void => {
-    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
+    if (ev.metaKey || ev.altKey) return;
+    // Ctrl is the forced walk of "mysz" (DESIGN 2): while the run takes input a game key with Ctrl held is still the game's
+    if (ev.ctrlKey && !h.input.enabled()) return;
```
- **Risk:** low. During a run, Ctrl+R, Ctrl+F and Ctrl+E no longer reach the browser; outside a run, and on sheets, they still do.

### Q2-403 noise from presses that cast nothing
- **Impact:** any device, under the "Nie przeszkadzać" clause. Tapping a cooling pad again, or mashing Q, pulls enemies from
  twice the radius and prints the noise note. The header says "Umiejętności generują hałas", so only a real skill should.
- **Expected:** noise only when `skill:cast` fires. **Actual:** noise on every `skill:N` pad event (laws.ts:480).
```diff
--- a/src/world/laws.ts
+++ b/src/world/laws.ts
@@ export function bindLaws(bus: Bus, getState: () => RunState | null): () => void {
-  for (const ev of ['skill:1', 'skill:2', 'skill:3'] as const) {
-    off.push(
-      bus.on(ev, () => {
-        const s = getState();
-        if (s && s.law.noiseAggroMul > 1) {
-          const quiet = s.time >= s.law.noisyUntil;
-          s.law.noisyUntil = s.time + NOISE_S;
-          if (quiet && s.law.id && s.law.noiseNoted < 2) {
-            s.law.noiseNoted++;
-            bus.emit('law:trigger', { law: s.law.id, kind: 'noise' });
-          }
-        }
-      }),
-    );
-  }
+  // only a skill that was cast is loud (a refused press: cooldown, silence, pause, bot hours, is not)
+  off.push(
+    bus.on('skill:cast', () => {
+      const s = getState();
+      if (s && s.law.noiseAggroMul > 1) {
+        const quiet = s.time >= s.law.noisyUntil;
+        s.law.noisyUntil = s.time + NOISE_S;
+        if (quiet && s.law.id && s.law.noiseNoted < 2) {
+          s.law.noiseNoted++;
+          bus.emit('law:trigger', { law: s.law.id, kind: 'noise' });
+        }
+      }
+    }),
+  );
```
- **Risk:** low. Free casts (copies, Opóźnienie refunds) also emit `skill:cast` and will count as noise; add `if (e.free) return`
  if they should not. The bot reply of "godziny konsultanta" also answers refused presses (laws.ts:477); that looks intended,
  so I left it.

### Q2-402 Shift without a mouse move
- **Impact:** desktop, mysz. The player is walking with the button held and presses Shift to stand and fight. The hero keeps
  walking until the mouse moves a pixel, and letting go of Shift does not resume the walk. This happens whenever the hand rests
  on the mouse.
```diff
--- a/src/input.ts
+++ b/src/input.ts
@@ export function createInput(
   svg.addEventListener('pointerup', release);
   svg.addEventListener('pointercancel', release);
+  // Shift (stand) and Ctrl (force) change the held click at once, not on the next mouse move
+  const onModifier = (ev: KeyboardEvent): void => {
+    if (mouseId !== null) mouseHold = { ...mouseHold, stand: ev.shiftKey, force: ev.ctrlKey };
+  };
+  window.addEventListener('keydown', onModifier);
+  window.addEventListener('keyup', onModifier);
```
- **Risk:** low. Input is created once at boot, so the listeners are never stacked.

### Q2-404 focus left on a clicked button (scripted repro)
1. Desktop Chrome in a run, Celowanie mysz. Click the HUD "Tunel" note (or a skill pad) with the mouse.
2. Wait more than 0.7 s, then press Space. The button's `click` handler runs (`CLICK_AFTER_PRESS_MS` has passed, the event is
   trusted, and `guardGhostClicks` sees no press in its tail), so the tunnel opens again or the skill is cast. Enter does the
   same on keydown. For the pause note: click Wstrzymaj, Esc to resume, press Space, and the game pauses again.
- **Fix:** stop mouse presses from moving focus onto the game buttons. Keyboard users still reach the buttons with Tab.
```diff
--- a/src/ui/keys.ts
+++ b/src/ui/keys.ts
@@ export function installKeys(h: KeyHandlers): () => void {
+  // a click must not leave focus on a pad or HUD note: Space / Enter would press it again
+  const onMouseDown = (ev: MouseEvent): void => {
+    if (ev.target instanceof Element && ev.target.closest('.pad, .pause-btn, .tunnel-btn, .potw-btn')) ev.preventDefault();
+  };
+  window.addEventListener('mousedown', onMouseDown, true);
   ...
   return () => {
+    window.removeEventListener('mousedown', onMouseDown, true);
```
- **Risk:** low. `preventDefault` on mousedown stops only focus and text selection; pointerdown and click still fire.

### Q2-405 Auto + mouse in a landscape window
- **Expected (DESIGN 2):** "In *auto* a key casts like a tap and mouse clicks keep the tap-mode meaning", that is, a click walks.
  **Actual:** a non-mysz mouse takes the joystick path when the steering is joystick (input.ts:101), which is the default in
  landscape. Auto is only active when the player chose it; unset means mysz once a mouse has moved.
```diff
--- a/src/input.ts
+++ b/src/input.ts
@@ svg.addEventListener('pointerdown', (ev) => {
-    if (mode === 'joystick') {
+    if (mode === 'joystick' && ev.pointerType !== 'mouse') {
```
- **Risk:** low. Touch and pen are unchanged. In Auto with joystick steering, mouse clicks walk like taps.

### Q2-406 slip used under a law banner
```diff
--- a/src/systems/recovery.ts
+++ b/src/systems/recovery.ts
@@ export function useHeld(s: RunState, bus: Bus, auto = false, incoming = 0): boolean {
-  if (s.status !== 'running' || s.phase !== 'run' || p.suspended || p.hp <= 0) return false;
+  if (s.status !== 'running' || s.phase !== 'run' || s.modal || p.suspended || p.hp <= 0) return false;
```
- **Risk:** very low. The automatic use cannot happen under a modal anyway, because the step is held.

### Q2-410 late music steps
```diff
--- a/src/audio/music/scheduler.ts
+++ b/src/audio/music/scheduler.ts
@@ run(now, stepDur, onStep) {
       // After a long stall (tab in the background) do not play the missed steps in a burst.
       if (nextTime < now - 0.5) nextTime = now;
+      // A shorter stall: the steps already past are skipped, not played late (start(t < currentTime) sounds at once)
+      while (nextTime < now) {
+        nextTime += Math.max(0.02, stepDur());
+        counter++;
+      }
```
- **Risk:** low. A skipped step's note is dropped, and the engine's `pos` stays one step behind the counter. The roll then
  plays one step later, which no one can hear. The existing scheduler tests do not reach this path.

### Q2-420 adjective order in item names (i18n, mechanical)
- **Impact:** any rolled item with two adjective affixes where the one with a complement rolled first. The name is printed on
  the card, in the inventory and in loot footnotes, e.g. "kabel różny zgodny z regulaminem markowy". Expected:
  "kabel różny markowy zgodny z regulaminem". Gender agreement itself is correct for all 40 bases, including the plurale
  tantum (słuchawki, okulary, rękawiczki, szelki = pl).
```diff
--- a/src/items/affixes.ts   (add `complement?: boolean` to Affix; set it on zgodny, wycofany, chmura)
--- a/src/items/grammar.ts
+++ b/src/items/grammar.ts
@@ export function nameParts(affixes: readonly Affix[]): NameParts {
-    adjectives: [...rest.filter((a) => !a.phrase), ...unwanted.filter((a) => !a.phrase)],
+    // an adjective with its own complement ("zgodny z regulaminem") goes last, or the next adjective reads as the complement's
+    adjectives: [...rest, ...unwanted].filter((a) => !a.phrase).sort((a, b) => Number(a.complement === true) - Number(b.complement === true)),
```
- **Risk:** low. Names are stored on the item when it is made, so old items keep their old order until `renameItem` runs.
  Name snapshot tests, if any exist, would need updating.

### Q2-421 JSON text for the voice editor
| key | current | corrected |
|---|---|---|
| `screens.error.nameLong` | Numer sprawy może mieć najwyżej {max} znaków. | Numer sprawy może mieć najwyżej {max} znaki. (better: a plural entry with `{count}` and `errorText` passing `count: NAME_MAX`, so a later NAME_MAX change keeps the form right) |

## Suspicions dismissed (checked in the code)
- **Multi-touch:** each pad follows its own pointer id with its own window listeners (pads.ts:497-531). The stage keeps a
  separate steering id and walking id, and pads are HTML buttons that never reach the stage. No mix-up.
- **Key repeat:** actions return on `ev.repeat`, and `padsDown` guards the pad keys. A key cannot cast twice.
- **Typing:** `inFormControl` blocks every game key except Esc in input, textarea, select and contenteditable. The profile name
  field and the volume range are covered.
- **Stuck movement:** blur and visibilitychange clear keys (keys.ts:212-214). Pause calls `setEnabled(false)`, which calls
  `releaseAll` and ends the stick. The app hiding calls pauseRun. A pad releases on pointercancel and window blur. An
  orientation flip that changes steering resets the input.
- **Pause and modal gating:** pads, T and 1 check `input.enabled()`. `castSkill` and `openTunnel` refuse while paused or under
  a modal. The inventory's `open()` refuses unless the run is running. The exceptions are Q2-403 and Q2-406.
- **Mouse to world:** `camera.screenToWorld` uses the live `getScreenCTM().inverse()`. `cursorWorld()` and the mysz hold are
  converted again every step, so they stay right after camera moves, rotation and resize.
- **Listener leaks:** input, keys, pads, the ghost-click guard, audio bindings and the unlock are installed once at boot.
  Per-press pad listeners are removed on up, cancel and blur. `attachScrollCue` users call `dispose`.
- **Ghost clicks:** pads and HUD notes swallow a click within 700 ms of their own press. Sheets are covered by `guardGhostClicks`.
- **Left-handed:** the steering half is mirrored (input.ts:74). Pad hit tests use the live `getBoundingClientRect`. The camera
  reads `.lefty`.
- **Key collisions:** 1 means only the potwierdzenie. Q W E R are the pads and are not steering. The arrows steer only.
- **Audio voice caps:** sfx are capped at 26 voices (16 for low priority) plus a per-recipe `minGap`. Music is capped at 8
  voices, and the scheduler emits at most 64 steps per run. Hit-stop has a 90 ms rest, so a swarm of kills cannot lock the game.
- **Ducking:** `cancelScheduledValues(at)` cancels only future events, and every duck schedules its own release to 1.
- **Node leaks:** every voice, tick, beep, sfx chain and the hum disconnect in `onended`. The tape chain disconnects when the
  hiss stops. `stopMusic` runs on run:ended, base:entered, screens other than run and baza, and before a restart.
- **Context and volumes:** the context is suspended when the page hides and resumed when it shows. The unlock keeps listening on
  five gesture types until the context runs (covers iOS 'interrupted'). Volumes set before the context exists are kept and
  applied immediately in `make()`.
- **Seeding:** the audio has no `Math.random`. The music runs on the run's rng fork; sfx variation uses a fixed-seed rng.
- **Long stalls:** a stall over 0.5 s skips the missed steps, as it should. The stamp sound's delay mirrors the render's stamp
  queue (same 400 ms rule).
- **i18n:**
  - `pluralCategory` is right for 0, 1, 2-4, 5-21, 12-14, 22-24, 101, 102, 112-114, 122, 1001 and negatives (contract test).
  - All 33 plural entries have one, few and many, each with `{count}`.
  - The static scan of every `t('literal', {…})` call found no missing key and no placeholder that callers fail to supply.
  - Dynamic key families match their TS unions: combat.type and status, osobowa.resist, family, tag, dtype, slotShort,
    heroes.types, error codes.
  - All 40 affixes and 14 elite adjectives have m, f, n and pl forms, with the non-virile plural.
  - The one-letter binding handles chains ("a w"), punctuation and capitals.
  - Case after prepositions is right in every template I read: "z rodziny «{family}»", "w {corner} rogu" (locative corner
    forms), "do {max} znaków", and each plural form of the quest and story texts.

## Not proven
- **Mysz hold through a window blur:** input.ts has no blur or lostpointercapture handler for `mouseId` (input.ts:71,131). If
  the window loses focus with the button down (Alt-Tab) and the browser sends no pointerup or pointercancel to the captured
  pointer, the hero walks to the cursor until the next click. This needs a manual check on Windows Chrome, because Playwright
  cannot fake an OS focus loss. A cheap guard is `window.addEventListener('blur', () => (mouseId = null))`.
- **Fractional plural counts:** `pluralCategory(1.5)` gives 'one' and `(0.5)` gives 'many', but Polish wants the genitive
  singular ("1,5 sekundy"). No caller passes a fractional count today; all are integer counts, so this is latent.
- **sfx StereoPanner left connected:** when every layer of a recipe is skipped (gain below 0.002), only `out` is disconnected
  and the panner stays attached to the bus (sfx.ts:213-219). I found no recipe and scale combination that reaches this.

## Questions for the player
1. Ctrl is both the forced walk and the browser's shortcut key, and Chrome never lets a page keep Ctrl+W (close tab) or
   Ctrl+T. Keep Ctrl for the forced walk with the Q2-401 fix, which saves R, 1, E, F, Q, I and the arrows but not W? Or move
   the forced walk to another key (Alt, or holding the right button)?
2. Q2-405: should a mouse in Auto always walk where clicked (my reading of DESIGN 2), or follow the steering setting (joystick
   under the cursor)?
3. Should the boss tape-motor hum keep running under the hold music while the pause sheet is open? It does today
   (bindings.ts:287).

## Tools used
I wrote a throwaway node script, `/tmp/q2/keys.mjs`, outside the repo and not committed. It flattens `pl/*.json` the way
`t()` does, scans every `t('literal', {…})` call in `src`, and reports missing keys, plural entries called without `count`,
placeholders callers do not supply, and params the string lacks.
