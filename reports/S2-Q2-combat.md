# S2 Q2 bug hunt: combat, enemies, bosses, hero skills 6-10 and ultimates (by reading), 2026-11-30

Branch work/quality-read-2026-11-30, nothing committed, no game code touched. Read: systems/combat.ts, systems/enemies.ts,
combat/* (damage, claims, status, spor, meter), enemies/ai.ts, spawn.ts, runtime.ts, projectiles.ts, make.ts, elites.ts, named.ts,
hooks.ts, bosses.ts, bossBody.ts, anomalia/bodies.ts (swap only), heroes/ultimate.ts, steps2.ts, system.ts (step + dash), skills.ts,
specializations.ts, shield.ts, aim.ts (direction), every */ultimates.ts, petlowiec/skills.ts, parts of the other skills files.
New test files (each run alone with `npx vitest run <file>`, all green; every `it.fails` checked to fail on its own final assertion
by running a flipped copy, which was then deleted):

- `src/enemies/combatRules.q2.test.ts` (1 contract, 2 `it.fails`)
- `src/heroes/ultimate.q2.test.ts` (1 contract, 4 `it.fails`)
- `src/enemies/anomalia/retired.q2.test.ts` (1 contract, 1 `it.fails`)
- `src/enemies/anomalia/gateBypass.q2.test.ts` (1 contract, 1 `it.fails`)

Note: a parallel Q2 stream briefly wrote `src/systems/combat.q2.test.ts` over my first file of that name (now theirs, renamed
`victoryDeath.q2.test.ts`); my tests moved to the names above. Not run (per brief): check, build, smoke, e2e, balance, full `npm test`, tsc.

## Defects, ranked by player impact

| # | id | defect | where | confidence | repro (file > test) |
|---|---|---|---|---|---|
| 0 | Q2-303 | The finale ends at its first form for a Kartograf with passive 8 (or a Naleśnik's passive-9 Pływy): the hero's damage factor is applied after the Anomalia's gate, the stage's last blow kills the body, `boss:died` files the ticket won and closes the case (no face, no phase 3) | `systems/combat.ts:59-63`, `enemies/anomalia/gate.ts:35` | high | `src/enemies/anomalia/gateBypass.q2.test.ts` > "Q2-303 Kartograf's distance bonus does not carry a blow past the gate" |
| 1 | Q2-301 | Pętlowiec skips pages: Pętla cast in the first ~3 s of a page puts him back where he stood on the previous sheet, which 3 times in 5 is the new page's exit corner; the page turns at once | `heroes/petlowiec/skills.ts:110-120`, `world/pageTurn.ts:133-151` | high | `src/heroes/ultimate.q2.test.ts` > "Q2-301 Pętla right after a page turn does not put him at the new page's exit" |
| 2 | Q2-302 | Soft-lock: when the boss cannot be placed the last page has no boss and no exit, and the footnote says the page closes; nothing closes it | `world/pageTurn.ts:110-113` | high (rare trigger) | `src/enemies/combatRules.q2.test.ts` > "Q2-302 the run can still be finished when the boss could not be placed" |
| 3 | Q2-306 | The finale's struck bodies pay as kills: 10 xp, gwiazdki mods, life on kill, appeal roll, Opłata fee, side-ticket kill, first-kill note (only loot checks `isRetired`) | `enemies/anomalia/bodies.ts:76-82` + listeners `heroes/layer.ts:112`, `world/laws.ts:496`, `world/quests.ts:328`, `narration/asystent.ts:173` | high | `src/enemies/anomalia/retired.q2.test.ts` > "Q2-306 a retired body costs no Opłata serwisowa fee" (gwiazdki 10 -> 7) |
| 4 | Q2-310 | Switching the ultimate in Konfiguracja (pause sheet) while one runs drops it without its `end`: Naleśnik's Pełnia leaves +20 upór for the rest of the run (Koniec kolejki's queue is never disconnected, Zderzenie's stamp never lands) | `heroes/ultimate.ts:192-195` | high | `src/heroes/ultimate.q2.test.ts` > "Q2-310 Pełnia's upór is given back when the ultimate is switched while it runs" (upór 78, expected 58) |
| 5 | Q2-305 | «Obieg» amplifies the rebutting blow itself by 1.3 (zgłoszony is laid inside modifyDamage before `statusDamageTakenMul`) | `enemies/hooks.ts:64,78`, `items/setFx.ts:68-73` | high (intent: lead's call) | `src/enemies/combatRules.q2.test.ts` > "Q2-305 the rebutting blow itself is not amplified by the zgłoszony it lays" (26 vs 20) |
| 6 | Q2-307 | Skills and the ultimate fire while the page turns (taps are blocked, pads are not): the meter / cooldown is spent on the sheet that is cleared | `heroes/skills.ts:34-36`, `heroes/ultimate.ts:70-71` | high | `src/heroes/ultimate.q2.test.ts` > "Q2-307 no skill and no ultimate is cast while the page turns" |
| 7 | Q2-308 | Odwirowanie drags bosses (every other move in the kits spares them); a dragged Weryfikacja (speed 0) is parted from its captcha grid for the rest of the fight | `heroes/system.ts:107-113` | high (intent: question) | `src/heroes/ultimate.q2.test.ts` > "Q2-308 Odwirowanie does not drag a boss" (moved 159) |
| 8 | Q2-312 | Konsultant's Numer sprawy survives a page turn without its marker: its +35% passes to an enemy of the new page near the old coordinates, undrawn | `heroes/steps2.ts:76-102`, `world/pageTurn.ts:141` | high by reading | no unit test (scripted repro below) |

### Q2-303 A hero's damage factor carries the stage-ending blow past the Anomalia's gate (highest)
- **Player impact.** The finale (the campaign's last ticket) for a Kartograf who took passive 8 *Odległość w linii prostej* (+1% per
  10 units, max +20%; his auto is ranged, so nearly always +10..20%), and for a Naleśnik with passive 9 while Pływy runs. Every stage
  of the Anomalia ends on the blow the gate clamps to `hp - 1` (`enemies/anomalia/gate.ts:35`); `applyDamage` then multiplies that
  clamped amount by `dealtMul` (`systems/combat.ts:60-63`), so whenever `(hp - 1) * bonus >= 0.5` (remaining racja >= 4 at +20%) the
  body dies to the blow: `killEnemy` -> `enemy:died` tier boss (every body is a boss) -> `boss:died` -> `victoryAt`
  (`world/pageTurn.ts:197`) -> `run:ended 'ukonczono'` 2.8 s later -> `closeTicket` on a `final` plan sets `caseClosed`
  (`world/campaign.ts:561-564`). The case is closed on the first form, without the face, phase 3, the closing stamp or the notes;
  the finale core stops (`core.ts:127` finds no current body). Likely on most finales of such a build.
- **Expected** the body held at 1 racja (the contract test without passive 8 shows it). **Actual** struck by the blow, `boss:died`.
- **Fix** (apply the hero's factor before the rules of the defender, so the gate stays the last word):
```diff
--- a/src/systems/combat.ts
+++ b/src/systems/combat.ts
@@ export function applyDamage(s: RunState, bus: Bus, defender: Fighter, amount: number, crit: boolean, type?: DamageType, credit = true): boolean {
   const rebuttal = credit && type !== undefined && defender.kind === 'enemy' && isRebuttal(defender.claim, type);
-  ({ amount, crit } = modifyDamage(bus, defender, amount, crit, type, s)); // claims, existence, zgloszony
-  if (credit && defender.kind === 'enemy' && amount > 0) {
+  if (credit && defender.kind === 'enemy' && amount > 0) {
     const mul = dealtMul(s, defender); // the hero's quirk (Kartograf, Odleglosc w linii prostej)
     if (mul !== 1) amount = Math.max(1, Math.round(amount * mul));
   }
+  ({ amount, crit } = modifyDamage(bus, defender, amount, crit, type, s)); // claims, existence, zgloszony; the Anomalia's gate last
```
  **Risk:** rounding order moves numbers by at most 1 per blow for those two passives (seeded outcomes of tests with passive 8 may
  shift by a point); no save impact. Any future post-gate factor must also go before `modifyDamage` (a comment there would help).

### Q2-301 Pętla right after a page turn (high)
- **Duplicate:** the world stream filed the same root cause as Q2-201 (`src/world/pageTurn.q2.test.ts`); one fix closes both. My
  repro adds the consequence (the new exit corner, the page turns at once).
- **Player impact.** Any Pętlowiec from level 1 (Pętla is skill 3, always open, cd 16 s). Cast within ~3 s of arriving (by intent, or
  by reflex when the entry wave is in view) he blinks across the page; in 60% of page turns that is into the new exit corner and the
  page turns immediately. Repeated, a ticket can be run nearly page-skip by page-skip (gates and the 2FA clause still stop it).
- **Where.** `petlowiec/skills.ts:114` `ringBack(s.hero.ring, s.time, 3 * dur)`; the ring is never cleared (`world/pageTurn.ts:133-151`
  `enterPage` clears enemies/zones/pickups and moves the player, not `hero.ring`); `teleport` has no `resolve` (`:115`). Page i+1's
  entry is the corner opposite page i's exit (`world/pages.ts:525-535`) and its exit is that far corner with weight 3/5
  (`pickExitCorner`), so the old exit spot is the new exit. Cofnięcie (the ultimate) already filters by page (`petlowiec/ultimates.ts:88`).
- **Expected** Pętla only returns to spots of the current page (nothing to return to = no cast, no cooldown). **Actual** he lands in the
  new exit corner (`atExit` true).
- **Fix.**
```diff
--- a/src/world/pageTurn.ts
+++ b/src/world/pageTurn.ts
@@ export function enterPage(s: RunState, bus: Bus, index: number): void {
   s.player.x = page.entry.x;
   s.player.y = page.entry.y;
   s.player.target = null;
   s.player.moving = false;
+  s.hero.ring.length = 0; // Pętla returns within the page only (as Cofnięcie): no spot of the last sheet
--- a/src/heroes/petlowiec/skills.ts
+++ b/src/heroes/petlowiec/skills.ts
@@ const petla = cast(2, [
-    teleport(c, { x: then.x, y: then.y });
+    teleport(c, { x: then.x, y: then.y, resolve: true });
```
- **Risk / save.** Only Pętla reads the ring (`death/outcomes.ts:145` already resets it). With an empty ring Pętla returns false (no
  cooldown) until the first sample (RING_STEP). No save impact.

### Q2-302 Last page without a boss (soft-lock, rare)
- **Player impact.** If `spawnBoss` finds no spot in 3 x 60 tries (very rare; narrow aisles of archiwum/serwerownia are the case the
  code already worries about) the player reads "Przeciwnika ostatniej strony nie przydzielono. Strona zostaje zamknięta bez niego."
  and then nothing happens: the last page has no exit, no boss can fall, `victoryAt` stays null. Only Zakończ (a bookmark of the same
  page, same seed: the same failure on resume) or death ends it.
- **Where.** `world/pageTurn.ts:110-113`.
- **Expected** the page closes (the ticket is won, or at least can be left as the footnote promises). **Actual** stuck.
- **Fix** (file the page as the text says; alternative: fall back to `placeBoss` at the page centre resolved against obstacles):
```diff
--- a/src/world/pageTurn.ts
+++ b/src/world/pageTurn.ts
@@
   if (last) {
-    if (!spawnBoss(s, s.ticket.family)) bus.emit('footnote', { text: t('screens.noBoss') });
+    if (!spawnBoss(s, s.ticket.family)) {
+      bus.emit('footnote', { text: t('screens.noBoss') });
+      if (s.victoryAt === null) s.victoryAt = s.time + 2.8; // "the page is closed without it"
+    }
   }
```
- **Risk / save.** A boss-less win pays no boss drop; the lead may prefer the forced placement. Not for the finale (its plan places
  the Anomalia itself). No save impact.

### Q2-306 The Anomalia's struck bodies pay kill rewards
- **Player impact.** Every finale: each body swap (3 forms -> face -> last, 4 swaps) counts as a common kill: +10 xp each, the hero's
  gwiazdki-per-kill mod and the Konsultant's buffed-kill gwiazdki, life-on-kill heal mid-fight, an appeal drop roll, the
  Asystent's first-kill note for the family, a side ticket kill, and under Opłata serwisowa a fee per body. Small numbers, but the
  bodies were never killed (the code comment says "no drop and no victory").
- **Where.** `enemies/anomalia/bodies.ts:76-82` emits `enemy:died` tier common; only `systems/loot.ts:266` checks `isRetired`.
- **Expected** no listener pays a retired body. **Actual** fee taken 3 times on the way to the face (repro: gwiazdki 10 -> 7).
- **Fix** (one flag on the event, checked by the paying listeners):
```diff
--- a/src/core/events.ts
+++ b/src/core/events.ts
-  'enemy:died': { id: number; x: number; y: number; tier?: 'common' | 'elite' | 'boss'; family?: 'urzadzenia' | 'powiadomienia' | 'wygenerowane' };
+  'enemy:died': { id: number; x: number; y: number; tier?: 'common' | 'elite' | 'boss'; family?: 'urzadzenia' | 'powiadomienia' | 'wygenerowane'; retired?: true };
--- a/src/enemies/anomalia/bodies.ts
+++ b/src/enemies/anomalia/bodies.ts
-    bus.emit('enemy:died', { id: old.id, x: old.x, y: old.y, tier: 'common', family: old.family });
+    bus.emit('enemy:died', { id: old.id, x: old.x, y: old.y, tier: 'common', family: old.family, retired: true });
--- a/src/heroes/layer.ts
+++ b/src/heroes/layer.ts
   bus.on('enemy:died', (ev) => {
     const s = state();
-    if (!s) return;
+    if (!s || ev.retired) return; // a body the Anomalia left is not a kill
--- a/src/world/laws.ts
+++ b/src/world/laws.ts
     bus.on('enemy:died', (e) => {
       const s = getState();
-      if (!s) return;
+      if (!s || e.retired) return;
--- a/src/world/quests.ts
+++ b/src/world/quests.ts
     bus.on('enemy:died', (e) => {
       const s = live();
-      if (s) happen(s, bus, { what: 'kill', ...(e.family ? { family: e.family } : {}) });
+      if (s && !e.retired) happen(s, bus, { what: 'kill', ...(e.family ? { family: e.family } : {}) });
--- a/src/narration/asystent.ts
+++ b/src/narration/asystent.ts
   bus.on('enemy:died', (e) => {
+    if (e.retired) return;
```
  (render/audio keep drawing/sounding the strike, which is wanted.) **Risk:** `enemies/spawn.ts:122 onEliteDied` and `systems/loot.ts`
  are unaffected; contract snapshot of event payloads may need the optional field. No save impact.

### Q2-310 An ultimate switched away from mid-cast keeps its effects
- **Player impact.** Konfiguracja opens from the pause sheet mid-run (`ui/konfiguracja.ts` header; `ui/konfLoadout.ts:38`). Cast Pełnia,
  pause, pick another ultimate, resume: +20 upór (of 58 in the repro) for the rest of the run, until a later Pełnia ends. Konsultant's
  Koniec kolejki: the queued enemies are never disconnected. Zderzenie: no stamp. Pralka is covered by her janitor
  (`pralka/running.ts:249`). Rare, but an exploitable buff.
- **Where.** `heroes/ultimate.ts:189-195`: `if (!def || def.id !== u.id) { run.active.splice(i, 1); continue; }` without `end`.
- **Expected** upór back to 58. **Actual** 78.
- **Fix** (end each record with its own definition):
```diff
--- a/src/heroes/ultimate.ts
+++ b/src/heroes/ultimate.ts
@@ export function stepUltimates(s: RunState, bus: Bus, dt: number): void {
   const run = ultRun(s);
   tickMeter(s, run, dt);
-  const def = ultimateOf(s);
+  const all = heroById(s.player.heroId).ultimates ?? [];
   for (let i = run.active.length - 1; i >= 0; i--) {
     const u = run.active[i];
     if (!u) continue;
-    if (!def || def.id !== u.id) {
+    const def = all.find((d) => d.id === u.id);
+    if (!def) {
       run.active.splice(i, 1);
       continue;
     }
```
  **Risk:** the running ultimate then finishes its time after a switch (correct: the meter paid for it). No save impact.

### Q2-305 «Obieg» amplifies the rebuttal it answers
- **Player impact.** Every rebuttal of a regulaminowy claim with three Obieg pieces deals 1.3x more than the set says (ITEMS 4.1: the
  rebuttal "also stamps zgłoszony 2 s", i.e. for the blows after). Balance only; planet 2's set.
- **Where.** `enemies/hooks.ts:64` emits `enemy:rebutted` mid-`modifyDamage`, `items/setFx.ts:72` lays zgłoszony synchronously,
  `hooks.ts:78` then applies `statusDamageTakenMul` to the same blow.
- **Expected** 20 (10 x2 rebuttal). **Actual** 26.
- **Fix** (take the status factor before the rebuttal can lay it):
```diff
--- a/src/enemies/hooks.ts
+++ b/src/enemies/hooks.ts
@@ export function modifyDamage(
   let a = amount;
   let c = crit;
   let answered = false;
+  const takenMul = statusDamageTakenMul(defender); // before a rebuttal's own effects (Obieg) land
   if (defender.kind === 'enemy') {
@@
-  a *= statusDamageTakenMul(defender);
+  a *= takenMul;
```
  **Risk:** none beyond the 1.3 on that one blow. If the lead wants the current behaviour, delete the `it.fails`.

### Q2-307 Pads fire during the page turn
- **Player impact.** The turn animation holds the clock and blocks taps (`game.ts:228,258`), but the pads/keys reach `castSkill` /
  `castUltimate`, which check `status`, `phase`, `modal`, not `turning`: the cast hits the old sheet's enemies (kills there give xp, their
  drops are cleared by `enterPage`), the cooldown starts (and does not run during the turn), and a full meter can be spent on an
  ultimate whose zones and marks vanish. Occasional (a pad pressed as the exit is reached).
- **Fix.**
```diff
--- a/src/heroes/skills.ts
+++ b/src/heroes/skills.ts
-  if (s.modal) return false; // a sheet or banner holds the clock: no skill is cast under it
+  if (s.modal || s.turning) return false; // a sheet, a banner or a turning page holds the clock: no skill is cast under it
--- a/src/heroes/ultimate.ts
+++ b/src/heroes/ultimate.ts
-  if (s.status !== 'running' || s.phase !== 'run' || s.modal) return false;
+  if (s.status !== 'running' || s.phase !== 'run' || s.modal || s.turning) return false;
```
  **Risk:** Pralka's błąd programu (`free` casts from a hit) cannot happen during a turn (no hits). No save impact.

### Q2-308 Odwirowanie drags a boss
- **Player impact.** Pralka's Odwirowanie (skill 3, level 1) drags the nearest enemy along the dash, a boss included; it is then
  zablokowany 1.5 s. The Weryfikacja stands still by design (speed 0) next to its 3x3 captcha grid (`enemies/bosses.ts:226`, fixed at
  the spawn spot): dragged once, it never walks back, and the grid's block is far from it. The release push already spares bosses
  (`system.ts:120`), as every pull/push in the kits does, so the drag looks like an oversight. Ask the player if unsure.
- **Fix.**
```diff
--- a/src/heroes/system.ts
+++ b/src/heroes/system.ts
   if (d.drag === null) {
     const near = nearestEnemy(s, p.x, p.y, p.r + 18);
-    if (near) d.drag = near.id;
+    if (near && !near.boss) d.drag = near.id;
   }
```
  **Risk:** a dash next to a boss no longer stuns it (the 1.5 s lock and the damage come from the drag). Balance note for the lead.

### Q2-312 Numer sprawy crosses the page invisibly (by reading)
- `heroes/steps2.ts:84-101`: after `enterPage` the numbered enemy is gone, so `stepNumer` hands the number to the nearest enemy within
  `NUMER_HANDOVER_R` of the *old page's* coordinates on the new page (if one stands there) and looks for the `numer` zone to move, but
  `enterPage` cleared `s.zones`: the +35% (`bindNumerBonus`) applies to an enemy that carries no drawn number. Repro (script): Konsultant,
  stamp an enemy with Numer, walk to the exit within its time with an entry enemy of the next page near the same coordinates; the
  enemy loses 1.35x per hit, no marker. Fix: in `enterPage` drop `s.hero.numer = null` (with the ring above). Low impact.

## Suspicions from Q1, settled

- **Finale bodies pay kill rewards**: proven, Q2-306.
- **Obieg amplifies the rebutting blow**: proven, Q2-305 (intent is the lead's call; the test documents it).
- **Oddzwaniający counted twice**: confirmed by reading, not filed as a defect. The return is a new id with `rt.returned` (spawn.ts:175-187);
  its second death is a full elite kill through `killEnemy` (systems/combat.ts:86-94): loot rolls an elite drop again, 40 xp again,
  the meter's elite fill again, a quest kill again; it cannot return a third time (`!rt.returned`, spawn.ts:132) and a named elite's
  guarantee is not paid twice (new id, no record). DESIGN/STORY 8.11 say only "returns once at 30% racja": question for the player below.

## Suspicions dismissed (read, no defect)

- Spór wrong reply killing the player through a damage-taken factor: the player never carries zgłoszony (no `applyStatus(player,'zgloszony')`), the cost is clamped to hp-1, shield only lowers it.
- Escalated Powiadomienia keeping a stale ranged spec: notice bodies have no ranged part at any tier (partsNotices.ts), so `rt.ranged` never changes.
- Boss phase skipped while stunned (Prototyp, Ankieta): the half-racja check runs on the first unstunned step; each phase posts its Spór once (`answered`).
- Weryfikacja chain-lock: needs 2 more seconds on the hydrants after every 3 s block (by design: "2 s in total").
- Pełnia / Uznanie / Wniosek / Muzyka buffs leaking into the next run: they live on `baseStats`, which is rebuilt per run (progression/persist.ts:62); Pralka has a janitor for Uznanie.
- Double `mods.dmg` on ultimates: `u.dmg` carries it once; no ultimate also calls `power()`.
- Capstones applied twice: `withCapstone` lays the patch once per `fire`; per-step effects read the paragraph patch only (capstones are dur/area set at the cast, and the dmg ones Triangulacja/Numer/Księżyc/Bęben are read at the cast).
- Division by zero in aim/skills: `resolveDirection` guards `|| 1` / `1e-6`, Zderzenie `d < 8`, Pływy `d < 0.001`, knockback `d < 0.001`, polubiony/existence clamped; `hitChance` with A+D <= 0 returns HIT_MAX.
- Unseeded randomness in enemies/combat/heroes/systems: none (`Math.random`, `Date.now` absent).
- Summons unbounded: boss summons cap 6 alive per family (bosses.ts:270-276); powielony copies are not elites (no chain); trickle cap ENEMY_COUNT.
- Juz to bylo repeating a dead target: `concreteAim` drops the target (skills.ts:23-27).
- Spawns inside obstacles/outside the page: every spawner goes through `placeEnemy`'s resolve check; summons too.

## Not proven

- **oddzwaniający return into a filled spot**: the doc comment of `tickReturns` (spawn.ts:159-163) promises "a return into a spot the page has
  since filled is dropped", but there is no resolve check (spawn.ts:175-185). Pages do not gain obstacles mid-page today, so no player-
  visible case found; a gate barrier drawn later could be one (world/gate.ts not read).
- **Pomiar kontrolny** hits an enemy at the crossing once per ray (3 crits of 1.8x, 6 in § 2): reads as "1.8x each line"; may be meant as one crit.
- **Konsultant's Ankieta (ultimate)** locks bosses for 2 s (bosses.ts not excluded, unlike Reklamacja § 2 / Pełny cykl): may be intended.

## Questions for the player

1. An oddzwaniający elite that returns: should its second fall pay again (drop, xp, meter, quest kill), or only the first?
2. «Obieg»: does the rebuttal that lays zgłoszony already count as zgłoszony (1.3x on that blow), or only the blows after it?
3. Odwirowanie next to a boss: drag it (today) or only stun/hit it like the other moves?
4. A last page whose boss cannot be placed: count the ticket as done, or force the boss onto the page?
