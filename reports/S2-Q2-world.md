# S2 Q2 bug hunt: world, laws, step order, movement (code reading + unit repros), 2026-11-30

Branch work/quality-read-2026-11-30, nothing committed, no game code touched. Q1-* defects are fixed in this tree and not repeated.
New files (each run alone with `npx vitest run <file>`, all green):

- `src/world/pageTurn.q2.test.ts`: 4 `it.fails` (Q2-201, Q2-202 x2, Q2-203)
- `src/world/quests.q2.test.ts`: 1 `it.fails` (Q2-205)
- `src/world/content.q2.test.ts`: 1 `it.fails` (Q2-206)
- `src/core/loop.q2.test.ts`: 1 `it.fails` (Q2-204)
- `src/world/generation.q2.test.ts`: 1 passing contract (every page of 9 planets + plan-less tickets: entry free; exit, folders, seal,
  event, addressee, stop, kiosk, key folder reachable for a 13-unit player). ~5 s.

Every `it.fails` was flipped to `it` in a throwaway copy and fails on its own last assertion (not on setup): Q2-201 "expected 1572.8
to be less than 200", Q2-202 "expected 'cookies' to be null" / "expected true to be false", Q2-203 "expected false to be true",
Q2-204 "expected ['a','b'] to deeply equal ['a']", Q2-205 "expected [h:p1:a, ...] to not include 'h:p1:a'", Q2-206 "expected
[4 drops] to deeply equal []".
Not run (per brief): check, build, smoke, e2e, balance, tsc, full `npm test`.

## Defects, ranked by player impact

| # | id | defect | where | conf. | repro |
|---|---|---|---|---|---|
| 1 | Q2-203 | Final ticket under *Wymagana aktualizacja* (1 finale in 3): the update is never offered, the weapon stays at -50% for the whole finale | `world/laws.ts:266` (`pageIndex >= 2`), `:508` (elite kill only) | high | `src/world/pageTurn.q2.test.ts` > "Q2-203 the finale under Wymagana aktualizacja offers the update" |
| 2 | Q2-201 | Pętla (Pętlowiec, pad 3) cast within ~3 s of a page turn rewinds to a spot of the *previous* page read in the new page's coordinates: ~1400 units away, usually beside the new exit corner (page skip), and on a gated page behind the barrier (trapped until the gate lifts; only Zakończ + resume frees him) | `world/pageTurn.ts:133-163 enterPage` (ring not cleared), `heroes/petlowiec/skills.ts:114-116` (teleport without `resolve`) | high | `src/world/pageTurn.q2.test.ts` > "Q2-201 Pętla cast right after a page turn stays on the path walked on the new page" |
| 3 | Q2-205 | A hand-written side ticket comes back on the board after 24 more side tickets, reward included (stars; a set piece for p5 "Ostatnia mila" and p8 "Domniemanie") | `world/quests.ts:275` and `:97` (log capped at `LOG_CAP` 24), `:163` (offers hide only ids still in the log) | high | `src/world/quests.q2.test.ts` > "Q2-205 a hand-written ticket stays off the board after 24 more side tickets" |
| 4 | Q2-206 | A folder's drop (item card, gwiazdki or potwierdzenie) can land inside a prop or a sealed pocket: drawn on the paper, never pickable. ~1 folder opening in 80 (9 of ~700 in a sweep of 9 planets x 3 seeds x 8 sides) | `world/content.ts:160-169 around` (no obstacle check), used by `teczkaLoot`, `payStars`, `paySlip` (also the formularz / przesyłka / audyt stars and slip) | high | `src/world/content.q2.test.ts` > "Q2-206 every drop of a folder opened from any side is within the pick-up reach of a walkable spot" |
| 5 | Q2-202 | A form opened inside a step does not stop the rest of that step: the update form (opened by `heroStep`) can get the Ciasteczka banner or the SMS-code sheet on top of it, or the page can turn under it; a death on the step the player reaches the exit also turns the page under the death slip | `systems/step.ts:54-64`, `world/pageTurn.ts:167`, `world/laws.ts:368` (no `status` check) | high (reading + repro), rare (needs the same 1/60 s step) | `src/world/pageTurn.q2.test.ts` > "Q2-202 the Ciasteczka banner does not open over the update form opened in the same step", "Q2-202 the page does not turn under the update form opened in the same step" |
| 6 | Q2-204 | `createTimers().update`: a timer cancelled by another timer due in the same step still fires. Latent: nothing calls `loop.after` today | `core/loop.ts:40-48` | high | `src/core/loop.q2.test.ts` > "Q2-204 a timer cancelled by another timer due in the same step does not fire" |

### Q2-203 Wymagana aktualizacja never offered in the finale
- Player impact: the final ticket (`campaign.ts:513`, `finale.ts:46`) draws its clause from planet 1's pool
  (`wymagana-aktualizacja`, `ciasteczka`, `parzystosc`), so about one finale in three prints "Twoja broń wymaga aktualizacji". The
  update is offered only on entering page index >= 2 (`laws.ts:266`) or on an elite kill (`laws.ts:508`). The finale is one page
  (index 0) and has no elites (the Anomalia's bodies die as `common`, she as `boss`; no `placeElite`/`spawnWave` under
  `enemies/anomalia/`). The weapon damage range stays halved (`lawPre`, `weaponDamageMul` 0.5) for the ~4 min fight, and the
  clause's own comment says this must not happen ("must not stay missing for a whole run").
- Expected: `updateOffered` true at some point of the finale. Actual: false after entry and after common/boss kills.
- Fix (not applied):
```diff
--- a/src/world/laws.ts
+++ b/src/world/laws.ts
@@ -263,5 +263,6 @@ export function onPageEntered(state: RunState, bus: Bus): void {
   if (L.cookies) askCookies(state, bus);
-  // The update must not stay missing for a whole run if no elite ever turns up.
-  if (L.weaponNeedsUpdate && !L.updateOffered && state.pageIndex >= 2) offerUpdate(state, bus);
+  // The update must not stay missing for a whole run if no elite ever turns up (a one-page ticket, the finale, offers it at once).
+  if (L.weaponNeedsUpdate && !L.updateOffered && state.pageIndex >= Math.min(2, state.pageCount - 1)) offerUpdate(state, bus);
 }
```
  Alternative (lead/player call): the final ticket takes no clause that needs a page or an elite. Risk: none for saves; 4-6 page
  tickets unchanged (min(2, 3..5) = 2).

### Q2-201 Pętla reads the last page's positions after a turn
- Player impact (Pętlowiec only): `s.hero.ring` (the last ~3.2 s of position and racja, `heroes/state.ts:247`) survives
  `enterPage`; the sim does not run during the 400 ms sweep, so for the first ~3 s on a new page `ringBack(ring, now, 3)` returns a
  sample from the previous page. Pętla teleports there (`petlowiec/skills.ts:115`, no `resolve`), i.e. to the same x, y on the new
  sheet. The new entry is the corner opposite the old exit (`pages.ts:535`), and the new exit is the old exit corner 3 times in 5
  (`pickExitCorner` far x3): Pętla 2-3 s after a turn drops him in the next exit's folded corner (page skipped, its folder/event
  missed). On a gated page (p2 page 2, p3/p6/p8 page 4, p5/p9 page 3) the old exit spot is inside the barrier arc (corner radius
  < 100, arc at 150): the page cannot be left (gate holds), the barrier keeps him in, the key folder (>= 380 away) or the gate
  elite (>= 440 away) are out of reach; Pętla again returns to the pocket; the tunnel brings him back to the same spot. Only
  Zakończ + Wznów (page regenerated at its entry) frees him. Also the racja of the old page is restored (`heal atLeast`).
- Expected: within 200 of the new entry. Actual: 1572.8 units away (seed 11).
- Fix (not applied):
```diff
--- a/src/world/pageTurn.ts
+++ b/src/world/pageTurn.ts
@@ -149,6 +149,7 @@ export function enterPage(s: RunState, bus: Bus, index: number): void {
   s.player.y = page.entry.y;
   s.player.target = null;
   s.player.moving = false;
+  s.hero.ring.length = 0; // Pętla rewinds on this page only: a sample of the last page would be read in this page's coordinates
   s.kioskPending = false;
```
  (An empty ring makes Pętla return false until the first sample: `ringBack` null -> no cast, no cooldown spent.) Optionally pass
  `resolve: true` to the teleport. Risk: none for saves (ring is run-only); the hero contract snapshot may move if it casts Pętla
  right after a turn (re-check `src/heroes/contract.snapshot.json`).

### Q2-205 hand-written side tickets come back after 24 completions
- Player impact: `completeQuest` trims `log` to the last 24 ids (`quests.ts:275`, also on load `:97`), and `offersFor` hides a
  hand-written ticket only while its id is in the log (`:163`). Every completion (2 procedural offers per planet, always renewed)
  pushes an id, so after 24 more side tickets the old story ticket is pinned again with its reward: stars, potwierdzenia, and the
  set piece of p5 "Ostatnia mila" / p8 "Domniemanie" (a farmable set piece). The comment at `:67` says the log exists so "a
  hand-written ticket is not offered twice".
- Expected: `h:p1:a` not offered after 24 procedural completions (also after a save round trip). Actual: offered.
- Fix (not applied): never trim hand-written ids (27 exist, so the log stays small).
```diff
--- a/src/world/quests.ts
+++ b/src/world/quests.ts
@@ -94,7 +94,7 @@ export function toQuests(raw: unknown): QuestState {
   out.done = ...;
-  if (Array.isArray(raw['log'])) out.log = raw['log'].filter((x): x is string => typeof x === 'string').slice(-LOG_CAP);
+  if (Array.isArray(raw['log'])) out.log = capLog(raw['log'].filter((x): x is string => typeof x === 'string'));
   return out;
 }
+
+/** The last LOG_CAP procedural ids, and every hand-written one (a story ticket is done once for good). */
+function capLog(log: string[]): string[] {
+  const rest = log.filter((id) => !id.startsWith('h:'));
+  const drop = new Set(rest.slice(0, Math.max(0, rest.length - LOG_CAP)));
+  return log.filter((id) => !drop.has(id));
+}
@@ -273,4 +280,4 @@ export function completeQuest(s: RunState, bus: Bus, id: string): boolean {
   q.done++;
   q.log.push(id);
-  if (q.log.length > LOG_CAP) q.log.splice(0, q.log.length - LOG_CAP);
+  q.log = capLog(q.log);
   payReward(s, def.reward);
```
  Risk / save impact: a save that already trimmed a hand-written id offers it again (cannot be recovered from the log; would need
  `done`/campaign heuristics, not recommended). No format change.

### Q2-206 folder loot inside a prop
- Player impact: `around` puts the k-th thing out of a folder 96-126 units from it, fanned away from the hero, with no check against
  `page.obstacles`. Folders keep only `c.r + 34 + 24` from a collider (`pages.ts:451`), so on prop-heavy location pages (magazyn,
  miasto, archiwum...) the fan reaches into a prop or a pocket between props. The hero sees the card or the pile and cannot reach it
  (`collectPickups` needs `p.r + k.r + 6`). Replayed: p1 seed 2931 page 2 folder 102 opened from sides 4/5 (drops at 279,900 and
  299,902); p4 seed 980 page 1 folder 2 from sides 6/7. A first coarse sampling (all fan extremes, no margin) flagged ~10% of
  openings; the real-`openTeczka` sweep with a 6-unit grid allowance flagged 9 of ~700.
- Expected: every drop within reach of a walkable cell connected to the entry. Actual: 4 drops out of reach in the replay.
- Fix (not applied): keep the ray and the rng draws (no extra draw, so no other roll moves), pull the spot in until it is walkable.
```diff
--- a/src/world/content.ts
+++ b/src/world/content.ts
@@ -165,5 +165,10 @@ function around(s: RunState, x: number, y: number, k = 0): { x: number; y: number } {
   const a = away + (k - 1) * 0.95 + rng.range(-0.2, 0.2);
   const d = 96 + rng.range(0, 30);
-  return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
+  // the fanned spot, else nearer the folder on the same ray, else the folder's own spot (placeContent keeps it clear)
+  for (const f of [1, 0.75, 0.5]) {
+    const at = { x: x + Math.cos(a) * d * f, y: y + Math.sin(a) * d * f };
+    if (walkableAt(s.page, at, WALK_R)) return at;
+  }
+  return { x, y };
 }
```
  (`walkableAt`/`WALK_R` from `world/base.ts`; `enemies/spawn.ts` and `world/gate.ts` already import from it, no new cycle.) A sealed
  pocket that is walkable but not connected stays possible (rarer); a full fix tests the spot against `reachableCells` of the page.
  Risk: no save impact; drop positions move only where they were inside a prop.

### Q2-202 the rest of a step runs after a form opened inside it
- Mechanism: `heroStep` emits `update:ready`; `heroes/layer.ts:137-139 -> 62-66 openUpdate` sets `status = 'paused'` and draws the
  form synchronously, but `createSim.step` goes on: `tickLaw` (cookie idle re-ask `laws.ts:406-416`, SMS code `:418-428`) can open a
  law sheet over it (`canOpenUpdate` only guards the other order), `tickPageTurn` (`pageTurn.ts:167`, checks `turning`/`modal`, not
  `status`) can start `page:turn` under it. Same for a death: `killPlayer`/the death slip set `status` mid-step and a player who
  reaches the exit corner on that step turns the page under the slip (zawieszenie keeps him in place: he arrives on the next page
  suspended; zgłoszenie: the page:entered autosave runs during the 6 s form).
- Frequency: needs the form/death and the other trigger on the same 1/60 s step (e.g. calm reaching 1.5 s on the step the
  30 s Ciasteczka idle ends, or on the step he walks into the exit). Rare; the outcome is two stacked sheets (both answerable) or a
  turned page; no lock found.
- Expected: no second sheet, no page:turn. Actual: `modal 'cookies'`; `page:turn` emitted.
- Fix (not applied), smallest:
```diff
--- a/src/world/pageTurn.ts
+++ b/src/world/pageTurn.ts
@@ -166,3 +166,3 @@
 export function tickPageTurn(s: RunState, bus: Bus): void {
-  if (s.turning || s.modal || s.phase === 'base') return; // the base page has its own watch (world/base.ts tickBase)
+  if (s.turning || s.modal || s.phase === 'base' || s.status !== 'running') return; // a form or a death slip opened in this step: wait for it
--- a/src/world/laws.ts
+++ b/src/world/laws.ts
@@ -367,3 +367,3 @@ export function tickLaw(state: RunState, bus: Bus, dt: number): void {
   const L = state.law;
-  if (!L.id || state.phase === 'base') return; // the clauses tick in the run proper only
+  if (!L.id || state.phase === 'base' || state.status !== 'running') return; // the clauses tick in the run proper only, not under a form opened in this step
```
  Risk: the victory check in `tickPageTurn` is skipped only on a step where status changed (one step later). No save impact.

### Q2-204 cancelled timer fires
- `update` collects `due` before running any, then runs them all; a cancel from inside an earlier one only sets `dead`.
```diff
--- a/src/core/loop.ts
+++ b/src/core/loop.ts
@@ -46,3 +46,3 @@
       timers = timers.filter((t) => t.left > 0 && !t.dead);
-      for (const t of due) t.fn();
+      for (const t of due) if (!t.dead) t.fn();
```
  Risk: none (no caller today).

## The three Q1 suspicions

- **Two modal forms at once**: proven, Q2-202 (plus the page-turn and death-slip variants of the same root cause).
- **Update form on the boss page before the boss appears**: confirmed by reading, judged as designed. After the turn into the boss
  page, `page:entered` sets `updateRequested` (`heroes/layer.ts:141-144`); on the first step after the sweep `heroStep` opens the
  form (no boss yet: `bossAlive` false) and the same step's `tickPageTurn -> populatePage` places the boss under the paused form.
  On "Podpisz" `flush` finds the boss alive, so a second queued level waits; after the fall `victoryAt` keeps it shut (`queue.ts:18`),
  and in the base it opens only from the HUD line (`heroBaseStep`). That matches DESIGN 8 ("never while a boss is alive") and the
  HUD line shows the queued level. See Questions.
- **Cancelled loop timer still fires**: proven, Q2-204 (latent).

## Suspicions dismissed (one line each)

- Impossible pages: `generation.q2.test.ts` (2 seeds x 9 planets + 4 plan-less runs in the suite; a one-off 40 seeds x 9 planets
  found nothing): entry never in a collider; exit, folders, key folder, seal, events and addressee, stop, kiosk all reachable.
- Gate elite never placed (gate holds forever): a one-off probe of p3/p5/p8 gate pages x 25 seeds placed it every time.
- Boss not placed / out of reach: one-off probe, 9 planets x 12 seeds: `spawnBoss` always succeeds and stands within reach.
- Planet gates on a page a ticket does not have / on the boss page: gate pages (1, 3, 2, 3, 3, 2) are all < `pages[0] - 1`.
- Hand-written "reach" tickets beyond the page count: n <= `pages[0]` on every planet; procedural n <= `pages[0]` by construction.
- Two-factor code lost (code known, no sheet): the code sheet can only be pre-empted by another clause's sheet, and one clause runs.
- Law sheet closed on `screen:changed` while `s.modal` stays: every screen change away from 'run' drops or holds a run with no modal.
- `offerUpdate` while a modal is open marks it offered without a sheet: only its own clause can open a modal, so not reachable.
- Laws flags set but never read: every flag in the header list has a reader (spawn, loot, ai, combat + 6 hero files, hud, music,
  kiosk, pageTurn); `botTime` is checked in every damage path (step, ai, bosses, projectiles, skills, ultimate, helpers, heroes).
- `lawPre`/`contentPre` undo order: LIFO and guarded by equality; seals and the clause compose on `p.speed` and `lootTierBonus`.
- Ciasteczka population: the banner opens in `enterPage` before population and `tickPageTurn` waits on `modal`, so the answer
  always applies to the page it is asked on.
- Reproducibility: `Math.random`/`Date.now` only in `main.ts freshSeed`; `fork` derives from the seed, not the stream state (music
  and update forks do not move sim draws); no render code draws from `s.rngs`.
- Campaign off-by-one (`toCampaign`, `closeTicket`, `extraPlan`, `travelList`, `isOpenPlanet`, `ticketHasStops` with
  `CAMPAIGN_LAST` = `PLANET_COUNT` = 9): consistent.
- Stop travel past a gate or onto the boss page (index 4 of a 5-page ticket): DESIGN 4.1 allows stops on even pages incl. the boss
  page and "as a bookmark does".
- Pickups from kills unreachable: `scatter` (6-26 units) from an enemy resolved with its radius >= 14 stays within pick-up reach
  next to a collider or a wall (worst case 39 - r_enemy <= 25 < 30).
- Stop tap / tunnel after the boss fell: `endTicket` files the win first (Q1-23 fix) and `tickTunnel`/`openTunnel` refuse.

## Not proven / design notes (low)

- Seeds are reproducible only per view size: `populatePage` passes `entryView(s)` (`currentViewSize()`) to `spawnGateElite` and
  `spawnEntryWave`, which filter candidate spots by it and then draw `r.int(0, pool.length - 1)`: the spawn stream diverges between a
  portrait and a landscape device for the same seed. A bug report's seed replays differently on another screen.
- *Nie przeszkadzać*: noise comes from the pad events (`skill:1..3`), so a pad pressed on cooldown or in bot time makes noise, while
  ultimates and Pralka's free casts never do. DESIGN only says "skills".
- Audyt fails on a racja price paid for a paragraph (`content.ts:298` compares racja to the last step), not only on a hit.
- Zakończ during the 400 ms sweep: the tween's `done` stamps "Strona N" after `game.stop()` cleared the stage (render only).
- *Grawitacja* drift and *Czas wsteczny* push also move bosses and stunned enemies (by the letter of DESIGN 4, probably intended).
- `movePlayer`: a walk target along a wall stops at the first wall contact (`side` clears the target), so a tap on the folded corner
  from along the edge stops short; reaching the corner diagonally works. Not tested in the real input path.

## Questions for the player (parked)

1. Final ticket and *Wymagana aktualizacja* (Q2-203): offer the update at the finale's start, or keep the clause off the final ticket?
2. Update form on entering the boss page with two levels queued: one form now and the second at the base (today), or both before
   the boss is placed?
3. Pętla right after a page turn (Q2-201): rewind only on the new page (proposed), or allow the rewind to the entry corner?
