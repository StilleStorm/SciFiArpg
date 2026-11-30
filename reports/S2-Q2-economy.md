# S2 Q2 bug hunt: economy, progression, death and history (by reading + unit repros), 2026-11-30

Branch work/quality-read-2026-11-30, nothing committed, no source touched. Area: src/economy/**, ui/sklep.ts, src/progression/**,
ui/update.ts, src/death/**, save/history.ts, ui/deathForms.ts, plus the five Q1 suspicions. Q1-* fixes taken as done.

New test files (each run alone with `npx vitest run <file>`, all green; every `it.fails` flipped to `it` once and seen failing on
its own assertion, line noted):
- `src/economy/sklep.q2.test.ts` (2 `it.fails`: Q2-104 fails at the price `expected 66 to be 110`; Q2-105 at line 54, the
  after-update comparison; 1 contract `it`)
- `src/systems/victoryDeath.q2.test.ts` (Q2-101 fails `expected true to be false` at line 26; 1 contract `it`)
- `src/progression/xp.q2.test.ts` (Q2-108 fails `expected 400 to be +0` at line 19)

**Incident (please read):** my first write of the Q2-101 repro went to `src/systems/combat.q2.test.ts`; the Write tool reported
it "updated", so a file of that name already existed, most likely from the parallel combat hunter (reports/S2-Q2-combat.md). Its
content was overwritten and is lost (untracked). I moved my test to `src/systems/victoryDeath.q2.test.ts`, so
`src/systems/combat.q2.test.ts` no longer exists. Ask the combat hunter to write it again.

## Defects, ranked by player impact

| # | id | defect | where | conf. | repro |
|---|---|---|---|---|---|
| 1 | Q2-100 | "Nowe zgłoszenie" after Zakończ prints the same ticket again: same seed, number, plan, clause, pages, enemies and seeded drops | `main.ts:278-283`, `:143`, `:688`, `:415-416` | high (reading) | scripted leg below |
| 2 | Q2-101 | A death in the 2.8 s after the boss fell can file a won ticket as lost (Zgłoszenie outcome): the planet stays open; in the finale the case is not closed | `systems/combat.ts:57-100`, `heroes/layer.ts:172-181`, `world/pageTurn.ts:170` | high | victoryDeath.q2.test.ts > "Q2-101 a lethal blow after the boss fell does not kill the player" |
| 3 | Q2-102 | Death-form save scum: a Zgłoszenie is decided and shown but nothing is written for 6 s; a reload offers "Wznów zgłoszenie" and the lost ticket goes on | `heroes/layer.ts:172-181`, `save/autosave.ts:45` | high (reading) | scripted leg below |
| 4 | Q2-103 | The base Sklep's stock is one localStorage record for every case file and keyed only by `runsCompleted` (roster-wide): case file B sees A's stock (A's planet band, A's "sold" plates, A's update count), and free travel to another planet does not re-roll it (ITEMS 7.1 "re-rolls on planet change") | `ui/sklep.ts:65`, `economy/sklep.ts:223-251`, `save/save.ts:204` | high (reading) | scripted leg below |
| 5 | Q2-104 | A zestaw piece on offer is priced as a rzadki (x6) instead of x10 (ITEMS 7.1); the bin pays 10% of the same low price; Reklamacja prices the same item at x10 | `items/generate.ts:104-107`, `items/level.ts:51-52` | high | sklep.q2.test.ts > "Q2-104 a zestaw piece on offer is priced with the zestaw factor (x10), not the rzadki one" |
| 6 | Q2-106 | A stop-board trip taken while a bookmark exists reuses the given-up ticket's seed and number; that ticket's page parcels stay addressed to "page N" and turn up on the trip's page N (another planet) | `main.ts:261-271` (`seed: s.seed`), `items/delivery.ts:186-191` | medium-high (reading) | scripted leg below |
| 7 | Q2-109 | Gear equipped or binned at the base (HUD Załączniki) is missing from a desk export made right after | `main.ts:524-525` (`baza.open(meta)`), `ui/inventory.ts:393-395` (`changed` does nothing) | high (reading) | scripted leg below |
| 8 | Q2-105 | A kiosk's stock after "Zgłoś problem" x3 is the same in every run (re-stocked from BASE_STORE_SEED, not the run seed) | `ui/sklep.ts:294`, `economy/sklep.ts:212-218` | high | sklep.q2.test.ts > "Q2-105 two runs with different seeds do not get the same kiosk stock after an update" |
| 9 | Q2-107 | With two or more queued levels the "Aktualizację 1.N zainstalowano" note prints the current level, not the form's version: both notes say 1.7 for forms 1.6 and 1.7 | `heroes/layer.ts:82` | high (reading) | scripted leg below |
| 10 | Q2-108 | At level 40 the reputacja left over from the last level-up stays: HUD and Karta show e.g. "400/888" for a level that never comes (zeroed only on the next load) | `progression/xp.ts:30-44` | high | xp.q2.test.ts > "Q2-108 reaching MAX_LEVEL leaves no reputacja towards a level that does not exist" |

## Per defect

### Q2-100 Nowe zgłoszenie after Zakończ repeats the ticket (Q1 suspicion 1: PROVEN)
- Player impact: every Zakończ followed by "Nowe zgłoszenie" in the same session (a common way to drop a bad ticket). The "new"
  ticket has the abandoned one's number, planet, clause, pages and enemy layout; the loot rng is the same, so the same kills drop
  the same items (farmable). The given-up ticket's page parcels are not moved to the base (`run:started` sees the same seed).
  After an app reload `nextSeed` is fresh, so it only happens within a session.
- Why: the base's seed is `nextSeed` (`main.ts:415`), the run continues that state, and `nextSeed` changes only on `run:ended`
  (`:688`). Zakończ saves a bookmark with that seed; `newTicket` drops the bookmark and calls `enterBase()`, which takes `nextSeed`
  again (unchanged) and `nextTicketNumber(meta)` (unchanged, nothing was filed); `defaultPlan(campaign, priority, seed)` is the same.
- Expected: a new seed (another ticket). Actual: the same seed.
- Repro (smoke leg; main.ts cannot be unit-loaded): start a case file, `walkToExit`, note `state().seed` and the ticket number,
  turn to page 2, pause -> Zakończ, at the desk tap "Nowe zgłoszenie", accept, `walkToExit`; assert `state().seed !==` the noted
  seed (actual: equal, and the number is equal).
- Fix:
```diff
--- a/src/main.ts
+++ b/src/main.ts
@@ function newTicket(): void {
   if (screen === 'baza' && meta.bookmark && !hold.peek()) {
+    nextSeed = freshSeed(); // the given-up ticket's seed was nextSeed when it was walked into: another ticket, not the same one again
     save(withoutBookmark(meta));
     closeSheet();
     enterBase();
```
- Risk: none for saves. The given-up ticket's page parcels then move to the base on `run:started` (the intended path). The number
  is still reused (see Questions).

### Q2-101 Death after the boss fell (Q1 suspicion 3: PROVEN)
- Player impact: rare but severe. After `boss:died` the run is won only when the clock reaches `victoryAt` (2.8 s). Adds, a
  projectile in flight or a returning oddzwaniający can still kill the player in that window. On a Zgłoszenie outcome (1 in 3,
  always when suspended) `heroes/layer.ts` pauses the run (the clock stops, so `victoryAt` never fires) and 6 s later emits
  `run:ended 'zgloszenie'`: `settleCampaign` closes nothing, the Historia files a loss. In the finale the unique has dropped but
  the case is not closed. Pętla/Zawieszenie respawn and the win is filed after the slip.
- Expected: no death once `victoryAt !== null`. Actual: `applyDamage`/`killPlayer` ignore it (test: `player:died` emitted).
- Fix (smallest; the player cannot drop below 1 racja in the victory window):
```diff
--- a/src/systems/combat.ts
+++ b/src/systems/combat.ts
@@ export function applyDamage(...)
   if (defender.kind === 'player') amount = absorbShield(defender, amount);
+  // the boss fell: the ticket is won and filed when victoryAt comes; nothing may turn it into a lost one (Q2-101)
+  if (defender.kind === 'player' && s.victoryAt !== null) amount = Math.min(amount, Math.max(0, defender.hp - 1));
   if (amount <= 0) return false;
```
- Risk: none for saves; no seeded number moves before a boss death. Alternative: in `heroes/layer.ts` `player:died`, when
  `s.victoryAt !== null && s.victoryAt >= 0`, emit `run:ended 'ukonczono'` instead of choosing an outcome.

### Q2-102 Death-form save scum (Q1 suspicion 4: PROVEN)
- Player impact: deliberate exploit, any Zgłoszenie. During the 6 s form the state is `paused` with racja <= 0, so `savable` is
  false and nothing is written; the bookmark from the last page turn stays. Closing or reloading the app in those seconds brings
  the desk's "Wznów zgłoszenie" back: the ticket the game just closed goes on (racja full, page regenerated). Also no Historia entry.
- Expected: the decided Zgłoszenie is final the moment it is shown. Actual: a reload undoes it.
- Repro (smoke leg): in a run, `hero.die('zgloszenie')`, within 2 s read
  `localStorage['zgloszenie.save']` (or `getMeta().bookmark`): the bookmark is still there; `page.reload()`, open the case file:
  the desk offers "Wznów zgłoszenie nr ...".
- Fix (main.ts listens after the hero layer, which is registered first in `createGame`; only a Zgłoszenie leaves racja <= 0, Pętla
  and Zawieszenie respawn first):
```diff
--- a/src/main.ts
+++ b/src/main.ts
@@ bus.on('run:ended', (e) => {
+// A Zgłoszenie runs its form 6 s before run:ended: the bookmark is torn up at once, so a reload in those seconds cannot
+// resume the closed ticket (Q2-102). Pętla and Zawieszenie have respawned (racja full) by now and keep it.
+bus.on('player:died', () => {
+  const s = game.state;
+  if (screen === 'run' && s && s.player.hp <= 0 && meta.bookmark) save(withoutBookmark(meta));
+});
```
- Risk: depends on handler order (the hero layer's `player:died` runs first); a sturdier variant is an explicit
  `death:filed` event emitted by `heroes/layer.ts` in the Zgłoszenie branch. No save shape change. A reload in the window then
  loses the Historia line of that ticket (acceptable; or write `settleRun` here and skip it in `run:ended` with a flag).

### Q2-103 Base Sklep stock shared between case files, not re-rolled on planet change
- Player impact: anyone with two case files, or who uses free travel at the desk. Case file A (planet 8) opens the Sklep: stock
  rolled at planet-8 ilvl, saved under the global key `zgloszenie.sklep` with `stockFor = runsCompleted`. Switch to case file B
  (planet 1, level 3): `runsCompleted` is roster-wide (`save/save.ts:204` OWN), so `stockFor` matches and B gets A's planet-8
  plates (and A's bought plates show "sold", A's report count and lie rate). Free travel from planet 5 to planet 2 at the desk
  keeps the planet-5 stock. The stock is also absent from the archive export.
- Expected (ITEMS 7.1): stock per planet, re-rolled on planet change; per case file. Actual: per `runsCompleted` only.
- Repro (smoke leg): case file A with `campaign.current` 7 opens the base kiosk (`station('kiosk')`), read the plate levels
  (`.sk-row` names or `localStorage['zgloszenie.sklep'].stock[].item.level`); create case file B (planet 0), open its kiosk:
  same stock (levels of planet 8's band). Second leg: desk free travel to another open planet, reopen the kiosk: same stock.
- Fix:
```diff
--- a/src/economy/sklep.ts
+++ b/src/economy/sklep.ts
@@ export interface SklepState {
   stockFor: number;
+  /** The planet and the case file the base stock was rolled for (absent in stock saved before Q2). */
+  planetFor?: number;
+  owner?: string;
   nextListingId: number;
@@ export function loadSklep(): SklepState {
       nextListingId: typeof o.nextListingId === 'number' ? o.nextListingId : 1,
+      ...(typeof o.planetFor === 'number' ? { planetFor: o.planetFor } : {}),
+      ...(typeof o.owner === 'string' ? { owner: o.owner } : {}),
     };
--- a/src/ui/sklep.ts
+++ b/src/ui/sklep.ts
-export function mountSklep(container: HTMLElement, meta: { runsCompleted: number }, player: Purse, opts: SklepOptions = {}): SklepHandle {
+export function mountSklep(container: HTMLElement, meta: { runsCompleted: number; owner?: string }, player: Purse, opts: SklepOptions = {}): SklepHandle {
   const mode = opts.mode ?? 'base';
   const state = opts.state ?? loadSklep();
   const level = shopIlvl(opts.planet ?? 0);
-  if (mode === 'base' && state.stockFor !== meta.runsCompleted) {
+  const planet = opts.planet ?? 0;
+  if (mode === 'base' && (state.stockFor !== meta.runsCompleted || state.planetFor !== planet || state.owner !== meta.owner)) {
     restock(state, BASE_STORE_SEED, meta.runsCompleted, level, opts.planet ?? 0);
+    state.planetFor = planet;
+    if (meta.owner !== undefined) state.owner = meta.owner;
     saveSklep(state);
--- a/src/main.ts
+++ b/src/main.ts
-      shop = mountSklep(stage.ui, { runsCompleted: meta.runsCompleted }, s.player, {
+      shop = mountSklep(stage.ui, { runsCompleted: meta.runsCompleted, ...(meta.activeCharacterId ? { owner: meta.activeCharacterId } : {}) }, s.player, {
```
- Risk: own key only, no meta change. The first open after the update re-rolls once (old record has no `planetFor`). Restocking
  on every owner switch also resets the report count per switch (fine). The seed could include the owner too, so two case files
  on the same planet and visit do not see identical plates (optional).

### Q2-104 Zestaw piece priced as rzadki
- Player impact: whenever the oferta is a zestaw piece (10% of offers on planets with a set): it costs 60% of the ITEMS price;
  the bin pays 10% of the low figure; buy-out of a free version (`buyOutPrice`) also reads `itemValue`. The kiosk's own
  Reklamacja line prices the same item at x10, so the sheet shows two inconsistent tiers.
- Expected 110, actual 66 (test, ilvl 12, base `obieg` piece).
- Fix:
```diff
--- a/src/items/level.ts
+++ b/src/items/level.ts
-import { TIER_BASE_MUL, TIER_BUDGET, TIER_PRICE_MUL } from '../balance/loot';
+import { TIER_BASE_MUL, TIER_BUDGET, TIER_PRICE_MUL, ZESTAW_PRICE_MUL } from '../balance/loot';
-/** price1 * (1 + 0.1 * ilvl) * tier, before the service fee. */
-export const listPrice = (price1: number, ilvl: number, tier: ItemTier): number =>
-  Math.max(1, Math.round(price1 * (1 + 0.1 * Math.max(ILVL_MIN, ilvl)) * TIER_PRICE_MUL[tier]));
+/** price1 * (1 + 0.1 * ilvl) * tier (a zestaw piece x10, ITEMS 7.1), before the service fee. */
+export const listPrice = (price1: number, ilvl: number, tier: ItemTier, zestaw = false): number =>
+  Math.max(1, Math.round(price1 * (1 + 0.1 * Math.max(ILVL_MIN, ilvl)) * (zestaw ? ZESTAW_PRICE_MUL : TIER_PRICE_MUL[tier])));
--- a/src/items/generate.ts
+++ b/src/items/generate.ts
-export function itemValue(item: Pick<Item, 'baseId' | 'tier' | 'level'>): number {
+export function itemValue(item: Pick<Item, 'baseId' | 'tier' | 'level'> & Partial<Pick<Item, 'setId'>>): number {
   const base = BASES_BY_ID.get(item.baseId);
-  return listPrice(base?.price ?? 4, item.level, item.tier);
+  return listPrice(base?.price ?? 4, item.level, item.tier, item.setId !== undefined);
 }
```
  (`binValue` in economy/kosz.ts must widen its Pick the same way to pass `setId`.)
- Risk: balance (set pieces +67% in the Sklep, bin and buy-out); no save change; run the whole suite for pinned prices.

### Q2-106 Stop travel reuses the bookmarked ticket's seed and number (Q1 suspicion 2: PROVEN, low impact)
- Player impact: with a bookmark on the desk, a tap on the stop board builds the trip from the base's seed, which is the bookmark's
  (`enterBase` took `b.seed`), and its number, then overwrites the bookmark. The given-up ticket is not filed (as for Nowe
  zgłoszenie). Its page parcels (`seed` = that seed) are not moved to the base by `run:started` (same seed) and appear on the trip's
  page of the same index, even on another planet; if the trip starts past that page they wait until `run:ended`.
- Repro (smoke leg): bookmark a ticket with an awizo on page 3 (`giveNamed` to page 3 / `awizos()`), Zakończ, `stops.travel(p, 0)`
  to another planet; assert `state().seed !==` the bookmark seed and that `awizos()` lists the parcel at page 0 (actual: same seed,
  parcel still page 3).
- Fix:
```diff
--- a/src/main.ts
+++ b/src/main.ts
@@ function travelToStop(planet: number, index: number): boolean {
-  const trip = planStopTravel(s.campaign ?? newCampaign(), s.stops, planet, index, { priority: ticket.priority(), level: s.player.level, seed: s.seed, number: s.ticket.number });
+  // a bookmark on the desk is given up by the trip: its seed is not reused, so its page parcels go to the base like Nowe zgłoszenie's
+  const seed = meta.bookmark && meta.bookmark.seed === s.seed ? freshSeed() : s.seed;
+  const trip = planStopTravel(s.campaign ?? newCampaign(), s.stops, planet, index, { priority: ticket.priority(), level: s.player.level, seed, number: s.ticket.number });
```
- Risk: none for saves.

### Q2-109 Base changes left out of an export (Q1 suspicion 5: PROVEN)
- Player impact: low. Equipping, unequipping or binning (with the bin's gwiazdki) in the base through the HUD Załączniki writes
  nothing (`mountInventory` host `changed()` is empty); the desk's export downloads `meta` as last saved. The live game is not
  affected (the next page turn / visibility change saves it), only the file.
- Repro (smoke leg): in the base `giveItem` + equip it through `openInventory`, open the desk (`station('biurko')`), export
  (intercept the download or call `exportText(getMeta())`): the item is not in the file.
- Fix:
```diff
--- a/src/main.ts
+++ b/src/main.ts
@@ function openSheet(kind: SheetKind): void {
     case 'biurko':
+      if (meta.character) save(withCharacter(meta, s)); // the bag and gear as they are now go into the desk's export
       baza.open(meta);
```
- Risk: none; same write `returnFromTunnel` already does from the base state.

### Q2-105 Kiosk stock after a store update is the same in every run
- Player impact: low (needs three reports at a kiosk). `ui/sklep.ts:294` calls `reportProblem(state, BASE_STORE_SEED, ...)` for the
  kiosk too, so the updated stock depends only on page index, update count and planet; predictable across runs.
- Fix (the store remembers the seed it was rolled from):
```diff
--- a/src/economy/sklep.ts
+++ b/src/economy/sklep.ts
@@ export interface SklepState {
+  /** The seed the stock was rolled from (an update re-rolls from it); absent in stock saved before Q2. */
+  seed?: number;
@@ export function restock(...)
   state.stockFor = visitKey;
+  state.seed = seed;
 }
@@ export function reportProblem(state: SklepState, seed: number, level: number, planet = 0): ReportResult {
-  restock(state, seed, state.stockFor, level, planet);
+  restock(state, state.seed ?? seed, state.stockFor, level, planet);
```
  plus `...(typeof o.seed === 'number' ? { seed: o.seed } : {})` in `loadSklep`.
- Risk: none (the base store's seed stays BASE_STORE_SEED).

### Q2-107 Update note prints the wrong version
- Repro (smoke leg): `hero.levelUp()` twice, let the form open, pick, read the footnote: "Aktualizację 1.7" under the form
  titled "Aktualizacja 1.6"; the second form prints 1.7 again.
- Fix: `heroes/layer.ts:82` `t('forms.update.installedNote', { n: offerVersion(s) })` (still before the decrement on :83;
  `offerVersion` is already imported). Risk: none.

### Q2-108 Reputacja left over at level 40
- Fix: `progression/xp.ts` after the while loop: `if (p.level >= MAX_LEVEL) p.xp = 0;`. Risk: none (persist.ts already zeroes it).

## Suspicions dismissed
- Purchase / Reklamacja / bin double tap: the second call finds `sold`, `reclaimedOn` or `dropItem` false and refuses; nothing is
  applied twice.
- Prices or purse negative: `spendStars` refuses below the price; `addStars` ignores <= 0; the audit fee is capped by the purse;
  the "cena" lie only raises `truePrice`.
- Sklep purchase lost when the app is closed with the sheet open: `bindAutosave`'s own `visibilitychange` writes the base
  character (live() covers the base). Only the export (Q2-109) misses it. The Android back button closing the Sklep without its
  `onClose` save only defers the write to the next save.
- Office-hours override leaking between runs/tickets: it only mirrors `law.officeOpen` and is reset on every `go('run')`/`enterBase`.
- Kiosk stock regenerated on a resumed bookmark: a plate bought before Zakończ can be bought again, but it is paid again; no gain.
- Update form opening twice / over another form: `canOpenUpdate` checks `update.isOpen`, status, modal, turning, boss, victory;
  pause cannot be taken while the form holds the run.
- XP level skip: the loop emits one `player:levelup` per level and queues each; `pendingLevels` is clamped 0..99 on load.
- Unseeded rng in the area: none (only `main.ts freshSeed` uses Math.random/Date.now, by design).
- History rewrite indices: computed and saved within one board visit; the cap (slice) cannot run in between.
- Pętla/Zawieszenie slip double tap: `hide()` runs synchronously on the first click.

## Not proven
- Two queued forms share the offer rng (`rollOffer` forks `update:<level>:<salt>` with the current level, not the form's version),
  so the second form is mostly the first minus the pick. Not a rule break; a seed-variety question.
- `onPick` returning on a failed `confirmUpdate` leaves the form `busy` with the run paused (softlock). I found no path where an
  offered, unlocked entry fails while the form is up.

## Questions for the player
1. A given-up ticket (Zakończ then Nowe zgłoszenie / a stop trip / another ticket) is not filed in the Historia, and the next
   ticket gets its number again. Intended?
2. Zawieszenie ends with Zakończ -> Wznów zgłoszenie (it is not in the bookmark or the character; DESIGN 4.1 lists what a resume
   keeps). Should the shadowban survive a bookmark (and a resume's death count, which also restarts the outcome sequence)?
3. An item carried away by a Pętla copy is gone for good if the page is left, the ticket bookmarked or ended before the copy is
   crossed out (unique and set pieces included). Intended?
4. "Zgłoś problem" x3 re-stocks the base Sklep for free as often as the player likes (fishing for the 10% zestaw offer). Cap it?
5. Reklamacja "once per item per planet" counts the plan's planet; free travel at the desk lets a player reclaim the same item on
   every open planet without playing (at the rising price). Intended?
6. The finale's base (plan planet 0) stocks the Sklep at planet 1's band for a level-40 hero (like Q1-43 for drops). Use the
   `CAMPAIGN_LAST` band there?
7. ITEMS 7.2 "the Sklep buys at 20% of list" is not built (only the bin at 10%). Still wanted?
