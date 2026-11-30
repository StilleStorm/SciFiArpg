# Q1 bug hunt, part one (code reading + unit repros), 2026-11-30

Branch work/look-upgrade-2026-11-30, nothing committed, no game code touched. 11 new files `*.q1.test.ts`; each run alone with
`npx vitest run <file>`: all green (35 tests: 22 pass, 13 `it.fails` that demonstrate a defect, each checked to fail on its own
assertion when flipped to `it`). `lint-rules` clean, `tsc --noEmit` clean. Every file < 1.5 s on the loaded machine.
Not run (per brief): smoke, e2e, balance, check, full `npm test`.

## Defects, ranked by player impact

| # | id | defect | where | repro (file > test) |
|---|---|---|---|---|
| 1 | Q1-23 | A boss kill can go unrecorded: in the 2.8 s between `boss:died` and `run:ended` the tunnel still takes the player and Zakończ / a stop-post tap still writes a bookmark | `world/tunnel.ts tickTunnel/openTunnel` (ignore `victoryAt`), `world/base.ts:432 bookmarkAllowed` (phase only), `game.ts:122 pause` | `src/world/tunnel.q1.test.ts` > "Q1-23 an armed hole does not take the player once the boss fell", "Q1-23 a won run is not written down as a bookmark to resume" |
| 2 | Q1-20 | Side-ticket reward (permission card, potwierdzenie) reported at the base while a run is held in the tunnel is lost on return; the quest is already done, so it cannot be earned again | `main.ts:968-969 returnFromTunnel`, `world/tunnel.ts:199 carryPurse` (purse, bag, gear, awizos only) | `src/world/tunnel.q1.test.ts` > "Q1-20 a quest reward (permission, potwierdzenie) taken in the base survives the return" |
| 3 | Q1-2 | A finale bookmark saved before the case was reopened (old LAST 6) still resumes as the finale: ~4 min of fight, the win closes nothing, and the final footnote prints anyway | `main.ts:413-428 enterBase` (takes `resume.plan` unchecked), `world/campaign.ts:458-463 toCampaign`, `:561 closeTicket`, `main.ts:694` footnote by `plan.kind` | `src/save/bookmark.q1.test.ts` > "Q1-2 a finale bookmark from before the reopen is not resumed as a finale the campaign cannot close" |
| 4 | Q1-42 | Taking off and putting back on an item with racja heals: max up adds the whole difference to current racja, max down only clips. Five round trips mid-boss: 84 -> 167 (full). Awaria's per-page re-roll creeps racja up through the same path | `items/stats.ts:70-73 recomputeStats` | `src/items/setFx.q1.test.ts` > "Q1-42 an unequip + re-equip round trip leaves the current racja where it was" |
| 5 | Q1-21 | Konfiguracja (pads, paragraphs, ultimate, specialization) and an update form signed from the HUD at the base while a run is held are undone on return: `adopt(held)` restores the old hero state and the next autosave writes it over the character (an update pick is lost and the level is pending again) | `main.ts:968`, `world/tunnel.ts carryPurse` | `src/world/tunnel.q1.test.ts` > "Q1-21 pads chosen at the desk while a run is held survive the return" (expected `[1,0,2]`, got `[0,1,2]`) |
| 6 | Q1-3 | An awizo addressed to the base gets one base visit, not `AWIZO_RUNS_AT_BASE` (2): a base parcel ages in the run that sent it, a given-up ticket's parcel ages in the run that moved it. Set pieces and uniques go back to the sender one run early | `items/delivery.ts:143-146 settleAwizos`, `:184-186` | `src/items/delivery.q1.test.ts` > "Q1-3 a parcel sent to the base during a run waits as long after that run as one sent to a page", "Q1-3 a given-up ticket's parcel gets two runs at the base after it reaches the base" (runsLeft 1, expected 2) |
| 7 | Q1-43 | The unique that closes the case (and the other finale drops) is item level 5: `finalePlan` has `planet: 0` and `dropLevel` reads it; the planet-9 boss drops at 40 | `world/finale.ts:46`, `systems/loot.ts:76 dropLevel` | `src/enemies/anomalia/finale.q1.test.ts` > "Q1-43 the unique that closes the case has at least the item level of the last planet's boss drop" |
| 8 | Q1-44 | Serwis (set effect) stays blocked for most of the next ticket: `resetAt` lives in a closure bound once at boot, in run time that restarts at 0 per ticket (blocked until run time ~252 in the repro) | `items/setFx.ts:66,76` | `src/items/setFx.q1.test.ts` > "Q1-44 a reset late in one run does not block resets in the next run" |
| 9 | Q1-40 | Serwis never fires for a podstawowa whose crit lands after the cast step (Kartograf's projectile; by reading also Pętlowiec copies, Naleśnik Orbita): 2 of 5 heroes get the effect. An auto-attack crit in the cast's step wrongly counts | `items/setFx.ts:76` | `src/items/setFx.q1.test.ts` > "Q1-40 Kartograf (Triangulacja, a projectile): a crit of the cast resets the podstawowa" |
| 10 | Q1-41 | A second Reklamacja on the same line removes it at the item's original magnitude (`item.modTier`), not the one it was retyped at (`reklamacje[].mod`): numbers drift (repro: `resMechaniczny` -5 instead of 0; can drift up too) | `economy/reklamacja.ts:121` | `src/economy/reklamacja.q1.test.ts` > "Q1-41 a second reclaim of the same line leaves the numbers of base + current lines at their magnitudes" |
| 11 | Q1-1 | Ticket numbers stop rising after 40 filed tickets (number = `TICKET_BASE + history.length`, history capped at `HISTORY_MAX` 40): every ticket from the 41st is nr 48253 (header, pause, desk, Historia, the "corrected" outcome variant) | `main.ts:332, 417, 1138`, `save/history.ts:32` | `src/save/history.q1.test.ts` > "Q1-1 ticket numbers keep rising past HISTORY_MAX filed tickets" |
| 12 | Q1-22 | Pętlowiec's Opóźnienie: `onPlayerBlow` auto-uses a held potwierdzenie before the blow that Opóźnienie then refunds, so the slip is wasted | `systems/combat.ts:67`, `heroes/petlowiec/quirk.ts:63` | `src/systems/recovery.q1.test.ts` > "Q1-22 a blow Opóźnienie defers does not burn a held potwierdzenie" |
| 13 | Q1-60 | The finale's closing stamp can print over the desk (root cause of the intermittent smoke S15 `offDesk` false, see Known limits below) | `render/bindings.ts:44 STAMP_CLEAR`, `:70-76 placeStamp` | `src/render/stampPlace.q1.test.ts` > "Q1-60 a stamp the free band pushes toward the desk still lands off the desk drawing" |

### Expected vs actual, fix, fix risk

- **Q1-23** Expected: no `tunnel:entered`, no bookmark once `victoryAt !== null`. Actual: both happen. Then `run:ended 'ukonczono'`
  never fires: the planet stays open and the bookmark brings the boss back. Fix: `bookmarkAllowed` requires `victoryAt === null`;
  `openTunnel`/`tickTunnel` refuse after victory; or `leave`/`endTicket` on a won run emit `run:ended 'ukonczono'` first (best: the
  win is filed whatever the player taps). Risk: no save change; old saves holding a boss-page bookmark just replay the boss.
- **Q1-20** Expected: the permission and +1 slip held after the return. Actual: `permissions []`, slips unchanged. Fix: carry
  `permissions` and `potwierdzenia` in `carryPurse` (or re-apply the base character's progress, see Q1-21). Risk: no save change.
- **Q1-2** Expected: the stale `final` bookmark dropped (or resumed as the campaign's next ticket). Actual: Wznów offers the finale.
  Fix: in `enterBase` (or `withMirror` on load) drop a bookmark whose `plan.kind === 'final'` while `!campaign.finalTicket`; gate the
  `main.ts:694` footnote on `case:closed`. Risk: no format change; the affected player loses that one bookmark (gets a fresh ticket).
- **Q1-42** Expected: current racja unchanged by an off/on round trip. Actual: +full. Fix: when max falls, subtract the same amount
  from current (floor 1), or keep the fraction. Risk: none for saves; balance check that equipping a racja item mid-fight still
  gives its racja once.
- **Q1-21** Expected: Konfiguracja and update picks done in the base survive the return. Actual: reverted and overwritten by
  autosave. Fix: on return re-apply `applyProgress`/`applyParagraphs`/ultimate/specialization from the base character onto the held
  run, keeping its racja, buffs and cooldowns. Risk: no save change; must not reset held-run hp/buffs (test both).
- **Q1-3** Expected `runsLeft` 2 when first claimable at the base. Actual 1. Fix: base-addressed parcels start at `age: -1` (then
  `save/character.ts:165` must stop clamping age at 0), or a new optional `fresh?: true` that the first settle clears. Risk: the
  `fresh` field is the save-safe option (old saves load without it); `age -1` needs the clamp change and old saves keep today's timing.
- **Q1-43** Expected ilvl >= planet-9 boss (40). Actual 5. Fix: `dropLevel` uses `CAMPAIGN_LAST - 1` when `plan.kind === 'final'`
  (do not change `plan.planet`: the return ticket and its bookmark point at planet 1). Also note the final ticket takes planet 1's
  law (`lawForPlanet(0)`). Risk: none for saves; lead confirms the intended level.
- **Q1-44** Expected: a crit at t=10 of the next run resets the cooldown to 0. Actual: stays 5. Fix: keep `resetAt`/`critAt` per run
  (WeakMap by RunState or on `s.hero`). Risk: none.
- **Q1-40** Expected: cooldown 0 after the cast's projectile crits. Actual: 5. Fix: tag skill-0 casts with a source id (projectile,
  copy, dash) and reset on a crit from that source, or a short window. Risk: none for saves; contract snapshot unaffected.
- **Q1-41** Expected: base + current lines at their recorded magnitudes. Actual: drift. Fix: remove the line at the magnitude of
  the latest `reklamacje` entry that typed that index, else `item.modTier`. Risk: no schema change; already-drifted items stay
  drifted (a migration is not recommended).
- **Q1-1** Fix: `next = max(TICKET_BASE + history.length, (history.at(-1)?.number ?? TICKET_BASE - 1) + 1)`. Risk: none.
- **Q1-22** Fix: `onPlayerBlow` asks a hero hook whether the blow is deferred before auto-using. Risk: none.
- **Q1-60** Expected: the drawn (rotated) frame clear of the desk drawing + label. Actual: `placeStamp` accepts any spot whose
  *centre* is 80 from the desk anchor; the desk reaches -52 up / +87 down (label at zoom 0.75) and the 350x41 stamp at its random
  ±7° is ~83 tall, so anything nearer than ~94 above / ~108 below covers the desk. Fix: test the stamp's rotated box against the
  desk's box (pass `away` as a box, or pass the desk box in `blocks` for this stamp), and fix the stamp's rotation for this one
  (`rotation` option) if needed. Risk: render only.

## Known limits: root causes

1. **40 s hook advance pausing at ~34 s** (smoke leg 6e): not a defect. Under the Ciasteczka clause a player standing still for
   `COOKIE_IDLE_S` = 30 s is asked again (`world/laws.ts:404-414`), and an open `modal` stops the step (`systems/step.ts:26`), so
   the clock holds 30 s after the last ask/move (~34 s with the leg's few seconds of movement). Of the 6e seeds 30-34 only **33
   (Kartograf)** has the clause. Pinned by `src/world/laws.q1.test.ts` (contract). The update form is not involved (6e sets
   `pendingLevels = 0`). For a leg that advances long: answer `.cookie button` again, or keep a `player.target` set, or pick a
   seed without the clause. STATUS's guess (deferred update form) can be removed.
2. **Smoke S15 Pętlowiec closing-stamp `offDesk` false (intermittent)**: Q1-60 above. Which spot wins depends on the free band at
   the moment the stamp lands (the camera eases toward the player, `camera.follow`, so it depends on real frames between the hook
   calls) and on the stamp's random rotation (`render/ink.ts pen.range(-7, 7)`): both vary run to run. Why Pętlowiec more than
   others is not proven; most likely his face (`faces/wezel.ts:84-89`) rewinds the player's and the body's position during
   `skipTo('face')` + `advance(2)`, so the camera is still moving at `skipTo('end')`. The pure repro shows the clearance rule is
   too small whatever the cause.

## Contract tests added (plain `it`, passing)

- `src/save/bookmark.q1.test.ts`: legacy `cards.finale: true` loads as `LEGACY_FINALE_LAST` (6) and the case reopens at current 6;
  bookmark, roster and archive survive export -> import -> `toStored` byte for byte; `toBookmark` clamps/rejects damaged input
  without throwing; a finale bookmark resumes on page 0 with the clock and `bookmarkOf` reproduces it; a stop-post bookmark
  (`planStopTravel` page count >= index + 1, round trip, base exit leads to the stop page, unregistered stop -> null).
- `src/save/history.q1.test.ts`: below the cap the nth ticket is `TICKET_BASE + n`; Historia and `runsCompleted` round-trip.
- `src/items/delivery.q1.test.ts`: a page parcel moves to the base on the first `run:ended` and returns to the sender after
  `AWIZO_RUNS_AT_BASE` more; a resumed seed keeps a page parcel on its page; a Komisja parcel has no seed.
- `src/world/tunnel.q1.test.ts`: `carryPurse` brings the purse back; `stepTunnel` takes the player only on the hole's page and once
  armed; `fateOfHeldRun` per action; close reasons and the tape.
- `src/systems/step.q1.test.ts`: a paused, modal or turning run is not stepped (clock holds); the base has no clock and no spawns;
  `canOpenUpdate` shut under the open form, a law form, a turning page, after the boss fell, while paused.
- `src/systems/recovery.q1.test.ts`: `useHeld` does nothing while paused or in the base.
- `src/items/setFx.q1.test.ts`: Serwis on Pralka through a real cast + crit resets the cooldown; unequipping 3 -> 2 -> 1 pieces
  removes the three-piece effect and the gear speed.
- `src/economy/reklamacja.q1.test.ts`: a single Reklamacja moves the claim by exactly the swapped line (60 seeds).
- `src/enemies/anomalia/finale.q1.test.ts`: `run:ended 'ukonczono'` exactly once, 2.8 s after the stamp; a right Spór reply in
  phase 1 and in the face stage counted once each.
- `src/world/laws.q1.test.ts`: the Ciasteczka idle re-ask holds the clock at 30 s of stillness; seeds 30-34 law map.
- `src/render/stampPlace.q1.test.ts`: with the full landscape band free the closing stamp lands 140 above the desk and clears it.

Read, no defect found: elite affixes oddzwaniający / dwuetapowy / niepotwierdzony / polubiony; Spór double answer, expiry,
boss death (covered by `akt2Elites`, `akt3Elites`, `combat/spor`, `core` tests).

## Suspicions not proven (with the part-two leg that would prove them)

- **Nowe zgłoszenie after Zakończ repeats the same ticket** (`nextSeed` only changes on `run:ended`, `main.ts:144, 689`): same seed,
  number, pages; page awizos not moved to the base. Leg: start, walk to page 2, Zakończ, desk Nowe zgłoszenie, `walkToExit`; assert
  `state().seed !==` the bookmarked seed.
- **Stop travel reuses a bookmarked ticket's seed and number** (`main.ts:265 planStopTravel(..., seed: s.seed)`). Leg: bookmark a
  ticket with an awizo on page 3, `stops.travel(...)`; assert new seed/number and `awizos()` at page 0.
- **Death after the boss fell** (same 2.8 s window as Q1-23): a projectile or returning oddzwaniający can kill the player; a
  zgłoszenie outcome (`heroes/layer.ts:179`) ends the run as a death, campaign progress lost (also in the finale after the unique).
  Leg: kill the boss by hook, `hurtPlayer` to death within 1 s with zgłoszenie forced; assert outcome and `campaign.closed`.
- **Finale bodies pay kill rewards**: `swapBody` (`enemies/anomalia/bodies.ts:81`) retires each body with `enemy:died` tier
  `common`; the hero layer may pay xp/gwiazdki/life-on-kill and quests may count it unless `isRetired` is checked. Leg:
  `finale.start`, snapshot xp/gwiazdki/quest progress, `skipTo` through stages, diff.
- **Two modal forms at once**: the update form opens mid-step (`heroStep` pauses) but the rest of that step runs, so `tickLaw` can
  open cookies/code on top. Leg: Ciasteczka run, a queued level, stand still with no enemies; assert at most one modal layer.
- **Update form on the boss page before the boss appears** (`page:entered` request, `heroStep` before `tickPageTurn` places the
  boss); a second queued level then waits until the base. Leg: 2 pending, `turnTo` last page, record what opens and when.
- **Base changes left out of an export** (`baza.open(meta)` exports the last saved meta). Leg: in the base `giveItem` + equip via
  `openInventory`, `exportArchive()`; assert the gear is in the file.
- **Death-form save scum**: during the 6 s zgłoszenie form nothing is saved, so a reload resumes from the last page bookmark. Leg:
  `hero.die`, reload before `run:ended`; assert the bookmark is gone.
- **Cancelled loop timer still fires** when cancelled from inside another timer due in the same step (`core/loop.ts createTimers`
  collects `due` before running any). Nothing calls `loop.after` today, so no player hits it; a unit test would show it.
- **Oddzwaniający counted twice** (loot and quest kill on its return): maybe by design, lead's call. **Obieg** applies zgłoszony
  inside `modifyDamage` before `statusDamageTakenMul`, so the rebutting blow itself is amplified (balance).
- **Q1-60 Pętlowiec link**: run S15 Pętlowiec 10x with the camera position and stamp rotation logged at `skipTo('end')`.
