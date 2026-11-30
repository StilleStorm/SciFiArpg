# B-level: LEVEL balance (quality pass 2026-11-30)

Bot: scripts/balance-report.mjs, the same file run on the baseline (commit 1c182b2, old 1200x1600 pages, worktree) and on the
pages of zones. Bot fixes (no game change): a grid breadth-first path over the page's colliders gives the next waypoint
toward a pack, a pickup or the exit (walls and doors); the hunt-before-exit give-up (70 s) scales with the page area
(x1 on old pages, x3.75 on 2400x3000); new column `sPage` = seconds to the boss page / (pages - 1). Normalny throughout.
Stalls: 0 in every run below; page errors 0.

## Planet 1, all five heroes, 6 runs each (30 tickets)
| | win% | dead% | sPage s | tBossPage s | tEnd s | deaths | end lvl | drops | stars | elites |
|---|---|---|---|---|---|---|---|---|---|---|
| baseline 1c182b2 | 70 | 30 | 81 | 279 | 281 | 0.6 | 5.8 | 8.9 | 153 | 3.3 |
| LEVEL as built (density 2.2, xp 0.6, drop 0.65) | 57 | 43 | 221 | 762 | 533 | 1.0 | 5.6 | 9.0 | 160 | 5.6 |
| tuned (density 1.7, xp 0.75, drop 0.8) | 73 | 27 | 192 | 678 | 550 | 0.8 | 6.6 | 11.0 | 178 | 5.6 |

Per hero after tuning (win%, tEnd of the ticket): pralka 100 / 696, konsultant 33 / 295, petlowiec 100 / 846, kartograf 33 / 296,
nalesnik 100 / 616 (baseline: 100, 17, 100, 33, 100). A won ticket now runs 10-14 min (baseline ~5).

## Planets 4 and 7, pralka + petlowiec (BAL_LEVEL 12 and 20: no documented loadout level was found; assumed from the Akt I bot curve)
| | runs | win% | sPage s | tEnd s | deaths | end lvl | drops | stars |
|---|---|---|---|---|---|---|---|---|
| p4 baseline | 6 | 100 | 79 | 420 | 0.0 | 13.0 | 11.5 | 197 |
| p4 tuned | 4 | 100 | 220 | 1071 | 0.0 | 14.0 | 21.0 | 230 |
| p7 baseline | 6 | 83 | 84 | 408 | 0.2 | 20.0 | 8.2 | 189 |
| p7 tuned | 4 | 100 | 248 | 1211 | 0.5 | 21.0 | 15.8 | 292 |

## Against the targets
- Page 2-3 min: 3.2 min on planet 1 (was 3.7 as built), 3.7-4.1 min on planets 4/7. Slightly over.
- Ticket 12-18 min: planet 1 won tickets 10-14 min (in range for most); planets 4/7 18-20 min (over: those tickets have more pages).
- Win rate and deaths within +-10 points: met on planet 1 (73 vs 70 win, 27 vs 30 dead%); as built it was 13 points worse.
- End level within +1: met (+0.8 p1, +1.0 p4/p7).
- Drops and stars per ticket within +30%: met on planet 1 (+24% drops, +16% stars); NOT met on planets 4/7 (drops +83%/+93%, stars +17%/+55%).

## Recommendation (beyond the level.ts levers)
Page time and ticket time pull against each other with one density lever: lower density shortens pages but a 4-6 page ticket
then stays near 12 min on planet 1 only. For planets 4-7 the loot excess and 18-20 min tickets come from the page count, not
the per-page numbers: either a per-planet density/drop scale (a lever in level.ts keyed by planet), or one page fewer per
ticket on pages of zones (pageCount lives outside level.ts; not touched). Runs are few (6 per hero, 2 per hero late), so
treat +-10 points as the noise band.

## Smoke
scripts/smoke-level.mjs (leg 6m in scripts/smoke.mjs, ~3.5 s): quiet entrance, walked route, pack wakes as a group while a
far pack stays dormant, page plan hatches visited zones, off-view enemies culled (none near the hero hidden), exit turns the
page, a bookmark without `gen` resumes at the page entrance. No new unit test: levelSpawn.test.ts already covers the bookmark
and the multipliers.
