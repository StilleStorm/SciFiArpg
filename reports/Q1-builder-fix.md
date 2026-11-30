# Q1 fixes (builder work finished by the recovery pass), 2026-11-30

Branch work/look-upgrade-2026-11-30. The fixing builder was killed mid-work; the recovery pass read every diff hunk against
reports/Q1-tester.md and the docs, kept all 13 fixes (12 whole, Q1-60 in its reachable part), and gated the tree:
`npm run check` exit 0 (151 files, 2056 passed, 1 expected fail), `npm run smoke` exit 0 (SMOKE PASSED; 40 enemies 20.7 ms avg
under load on 2 cores, all S15 `offDesk` true for every hero). Every repro in the `*.q1.test.ts` files is a plain `it` except the
one Q1-60 residual below. No CSS, drawing or i18n JSON touched. No save version bump.

| id | status | files | player-visible change | save impact |
|---|---|---|---|---|
| Q1-23 | fixed | world/base.ts `bookmarkAllowed` (needs `victoryAt === null`), world/tunnel.ts `openTunnel`/`tickTunnel` refuse after victory, main.ts `fileWonRun` from `endTicket`/`exitToRoster` | in the 2.8 s after a boss falls the tunnel takes no one; Zakończ / Wyjdź file the win at once (`run:ended 'ukonczono'`) instead of a bookmark | none |
| Q1-20 | fixed | world/tunnel.ts `carryPurse` -> `carryProgress` (permissions, potwierdzenia) | a side-ticket permission card / potwierdzenie taken in the base while a run is held is kept on return | none |
| Q1-21 | fixed | world/tunnel.ts `carryProgress` (missing update ranks via `applyUpgrade`, pendingLevels, pads + `fixPads`, paragraphs, ultimate, specialization, ult paragraph); racja, statuses, cooldowns and clock of the held run untouched | Konfiguracja and update-form picks done at the base survive the walk back | none |
| Q1-2 | fixed | save/save.ts `toRecord` drops a `final` bookmark when `toCampaign(...).finalTicket` is false; main.ts final footnote gated on `campaign.caseClosed` | a stale finale bookmark from before "Sprawę wznowiono" no longer resumes; the desk offers a fresh ticket | the one stale bookmark is dropped on load (no shape change) |
| Q1-42 | fixed | items/stats.ts `recomputeStats`: max racja down subtracts the same from current (floor 1 while alive) | taking a racja item off and on no longer heals; Awaria re-rolls no longer creep racja up | none |
| Q1-3 | fixed (DESIGN §8 / ITEMS §8: "after two runs uncollected") | items/types.ts `Awizo.fresh?`, items/delivery.ts `issueAwizo` (base parcel during a run), `run:started` (given-up ticket parcel), `settleAwizos` files a fresh one without ageing; delivery.test.ts adjusted | a parcel addressed to the base, or a given-up ticket's parcel, waits two full runs at the base like a page parcel | optional field; old saves load without it and age as before |
| Q1-43 | fixed (STORY §2/§8.4: the Anomalia scales like the `CAMPAIGN_LAST` boss; ITEMS §5.1) | systems/loot.ts `dropLevel`: a `final` plan drops at `min(CAMPAIGN_LAST, PLANET_COUNT-1)`, the planet `finaleScale` uses; `plan.planet` unchanged | the unique that closes the case and the finale's other drops are ilvl ~40, not 5 | none |
| Q1-44 | fixed | items/setFx.ts Serwis state per RunState (WeakMap) | Serwis resets work in every ticket, not only the first | none |
| Q1-40 | fixed | new heroes/hitSource.ts (`withSkill`/`hitSkill`), heroes/skills.ts cast, primitives/spawn.ts + move.ts tag projectiles/rolls, heroes/system.ts + nalesnik/steps.ts land them, systems/combat.ts `enemy:hit.skill`, entities/types.ts, heroes/state.ts, core/events.ts, items/setFx.ts; sets.test.ts payloads | Serwis now fires for Kartograf's projectile, Pętlowiec copies and Naleśnik's Orbita; an auto-attack crit no longer counts | none |
| Q1-41 | fixed | economy/reklamacja.ts removes a retyped line at its latest `reklamacje[].mod` | a second Reklamacja on the same line no longer drifts the numbers (already-drifted items stay as they are) | none |
| Q1-1 | fixed | save/history.ts `nextTicketNumber`, main.ts (3 call sites) | ticket numbers keep rising after 40 filed tickets | none |
| Q1-22 | fixed | heroes/module.ts `defersBlow?`, heroes/quirks.ts `blowDeferred`, petlowiec/quirk.ts, systems/combat.ts, systems/recovery.ts `onPlayerBlow(..., deferred)` | Opóźnienie no longer burns a held potwierdzenie on a blow it books for later | none |
| Q1-60 | fixed in part, residual open | core/events.ts `StampAway`, render/ink.ts `STAMP_TILT_DEG`, render/bindings.ts `placeStamp` (rotated frame vs desk box incl. label at zoom), enemies/anomalia/phase3.ts passes the desk box; core.test.ts `toMatchObject` | the closing stamp clears the desk drawing and label wherever the view has room (smoke S15 offDesk true for all heroes) | none |

**Open: Q1-60 residual.** In a view band too short to hold the slanted stamp clear of the desk above or below, `placeStamp`
takes the spot that covers least of it. The original repro (`it.fails` in src/render/stampPlace.q1.test.ts, point `away`) is kept;
a new passing test covers the box path. A full fix needs a fixed rotation or a smaller stamp for that case (render/look call).

## Seeded outcomes and snapshots moved
- src/heroes/contract.snapshot.json: only the new optional field `skill` on `enemy:hit` payloads and on projectiles/rolls a cast
  fired (Q1-40). No number, position or rng draw moved.
- Finale drops (Q1-43): still from the run's seeded loot rng, but at a higher item level, so tiers, affix counts and magnitudes
  differ from before (and later draws of that finale's loot stream with them). No test pinned the old values.
- Q1-42 and Q1-3 move no rng draw; Q1-42 lowers current racja after a racja item comes off (was: unchanged).
