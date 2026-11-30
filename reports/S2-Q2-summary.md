# S2 Q2 summary: ranked fix list for stream 1 (2026-11-30)

Merged from `reports/S2-Q2-{combat,world,economy,input-audio-i18n}.md` (each defect there has
file:line, expected/actual, the repro and an unapplied patch). Found by reading; 26 `it.fails`
repros in 18 `*.q2.test.ts` files, each run alone and green, each flipped once to prove it
fails on its own assertion. Not typechecked (tsc was off-limits for this stream): stream 1
should run `npm run typecheck` on them first. When a defect is fixed, turn its `it.fails` into `it`.

Q1's 13 defects are fixed in this tree and are not repeated. Of Q1's "Suspicions not proven",
nine are now proven (marked Q1s), one behaves as designed (update form on the boss page:
DESIGN 8), one is a design call (oddzwaniający pays twice).

## Fix order

### A. Breaks a ticket or the campaign (fix first)
| rank | id | what the player gets | where | size | note |
|---|---|---|---|---|---|
| 1 | Q2-303 | Finale ends at its first form for Kartograf passive 8 / Naleśnik passive 9 + Pływy: no face, no phase 3, case filed closed | `systems/combat.ts:59-63` (hero factor applied after the Anomalia gate's cap) | S | apply the gate last, or re-clamp after the factor |
| 2 | Q2-101 (Q1s) | A death in the 2.8 s after the boss fell files the won ticket as lost; in the finale the case stays open | `systems/combat.ts:57-100`, `heroes/layer.ts:172-181` | S | no player damage once `victoryAt !== null` |
| 3 | Q2-201 = Q2-301 | Pętla within ~3 s of a page turn rewinds Pętlowiec to the previous page's spot: page skipped 3 times in 5, or trapped behind a gate | `world/pageTurn.ts:133-151` (`enterPage` keeps `hero.ring`), `heroes/petlowiec/skills.ts:110-120` | S | one fix closes both ids; clear the ring on page entry |
| 4 | Q2-203 | 1 finale in 3 runs under Wymagana aktualizacja and never offers the update: weapon at -50% for the whole fight | `world/laws.ts:266`, `:508` | S | |
| 5 | Q2-302 | Boss cannot be placed: last page has no boss and no exit (soft-lock, rare) | `world/pageTurn.ts:110-113` | S | open the exit as the footnote promises |
| 6 | Q2-100 (Q1s) | Nowe zgłoszenie after Zakończ prints the same ticket: seed, number, pages, drops | `main.ts:143, 278-283, 415-416, 688` | S | advance `nextSeed` when a ticket is given up |
| 7 | Q2-102 (Q1s) | Reload during the 6 s Zgłoszenie form brings the lost ticket back | `heroes/layer.ts:172-181`, `save/autosave.ts:45` | S | drop the bookmark when the outcome is decided |

### B. Wrong numbers, farmable rewards, lost input
| rank | id | what the player gets | where | size |
|---|---|---|---|---|
| 8 | Q2-306 (Q1s) | Each finale body swap pays xp, gwiazdki mods, life on kill, Opłata fee, quest kill, first-kill note | `enemies/anomalia/bodies.ts:76-82` + four listeners | S |
| 9 | Q2-205 | A hand-written side ticket returns after 24 others with its reward (p5, p8 set pieces farmable) | `world/quests.ts:97, 163, 275` | S |
| 10 | Q2-401 | Mouse play: Ctrl held for a forced walk hands every key to the browser (Ctrl+R reload, Ctrl+W close) | `ui/keys.ts:157` | S + player question (Chrome never yields Ctrl+W; another modifier?) |
| 11 | Q2-310 | Switching the ultimate in Konfiguracja while one runs skips its end: Pełnia's +20 upór stays for the run | `heroes/ultimate.ts:192-195` | S |
| 12 | Q2-307 | Pads cast skills and the ultimate while the page turns; cooldown and meter spent on a cleared sheet | `heroes/skills.ts:34-36`, `heroes/ultimate.ts:70-71` | S |
| 13 | Q2-103 | Base Sklep stock shared by every case file; no re-roll on planet change (ITEMS 7.1) | `ui/sklep.ts:65` | M (storage key; old record can be dropped) |
| 14 | Q2-104 | Zestaw piece priced x6 instead of x10; bin pays 10% of the low price | `items/generate.ts:104-107`, `items/level.ts:51-52` | S |
| 15 | Q2-206 | ~1 folder drop in 80 lands inside a prop, never pickable | `world/content.ts:160-169` | S |
| 16 | Q2-403 | Nie przeszkadzać: a pad press that casts nothing counts as noise | `world/laws.ts:480-493` | S |
| 17 | Q2-404 | A clicked pad/HUD button keeps focus; Space/Enter fires it again | `ui/pads.ts:533`, `ui/hud.ts:47,75`, `ui/pause.ts:35` | S |
| 18 | Q2-406 | 1 / F spends a potwierdzenie while a law banner holds the run | `systems/recovery.ts:61` | S |
| 19 | Q2-202 (Q1s) | A form opened mid-step does not stop the step: a second form on top, or a page turn under a form / death slip (rare) | `systems/step.ts:54-64` | S |
| 20 | Q2-402 | Shift pressed/released with a still mouse changes nothing until the mouse moves | `input.ts:97,122` | S |

### C. Small, cosmetic, latent
| rank | id | what | where |
|---|---|---|---|
| 21 | Q2-312 | Numer sprawy passes to an enemy of the next page, no marker | `heroes/steps2.ts:76-102`, `world/pageTurn.ts:141` |
| 22 | Q2-106 (Q1s) | Stop trip with a bookmark reuses seed and number; old page parcels turn up on the trip | `main.ts:261-271` |
| 23 | Q2-109 (Q1s) | Desk export misses gear changed at the base just before | `main.ts:524-525`, `ui/inventory.ts:393-395` |
| 24 | Q2-105 | Kiosk stock after three "Zgłoś problem" is the same in every run | `ui/sklep.ts:294`, `economy/sklep.ts:212-218` |
| 25 | Q2-420 | Item names: plain adjective after a complement adjective ("kabel różny zgodny z regulaminem markowy") | `items/grammar.ts:37,52` |
| 26 | Q2-107 | Two queued updates both print the same version in the note | `heroes/layer.ts:82` |
| 27 | Q2-108 | Level 40 shows leftover reputacja "400/888" | `progression/xp.ts:30-44` |
| 28 | Q2-410 | Music note up to 0.4 s late after a 0.1–0.5 s frame hitch | `audio/music/scheduler.ts:42` |
| 29 | Q2-204 (Q1s) | Timer cancelled by a same-step timer still fires (nothing uses `loop.after` today) | `core/loop.ts:40-48` |
| 30 | Q2-421, Q2-422 | "24 znaków" -> "znaki" (fixed in the S2 voice pass); unused `serial` placeholder `enemies/ai.ts:257`; stale comment `ui/pads.ts:410-414` | – |

### Design calls, not fixed until the player answers
- Q2-305: Obieg amplifies the rebutting blow itself by 1.3. Recommendation: keep, document in ITEMS (it reads as the set working).
- Q2-308: Odwirowanie drags bosses; a dragged Weryfikacja is parted from its captcha grid. Recommendation: spare bosses, as every other move in the kits does.
- Q2-405: Celowanie Auto + mouse in a landscape window: a click does not walk. Recommendation: a mouse pointer always gets the tap meaning.
- Oddzwaniający pays drop, xp, meter and quest kill on both deaths. Recommendation: pay the second death only.
- Story review B1 (reports/S2-story-review.md) is a code defect in effect: the closing line, the hero's line and the final footnote are emitted in one tick and the long footnote replaces the other two on the slip (`enemies/anomalia/phase3.ts`, `ui/footnotes.ts`). Recommendation: space them on the loop's timers; rank it with group A, it is the last thing the player reads.

## Suggested batches for stream 1 (disjoint files)
- F1 `finale-and-victory`: Q2-303, Q2-101, Q2-306, Q2-203, story B1. Files: systems/combat.ts, enemies/anomalia/**, world/laws.ts, heroes/layer.ts (kill listener).
- F2 `page-turn`: Q2-201/301, Q2-302, Q2-307, Q2-312, Q2-202. Files: world/pageTurn.ts, systems/step.ts, heroes/skills.ts, heroes/ultimate.ts (+ Q2-310), heroes/steps2.ts.
- F3 `tickets-and-save`: Q2-100, Q2-102, Q2-106, Q2-109, Q2-205. Files: main.ts, save/autosave.ts, world/quests.ts.
- F4 `economy`: Q2-103, Q2-104, Q2-105, Q2-206, Q2-107, Q2-108. Files: ui/sklep.ts, economy/sklep.ts, items/generate.ts, items/level.ts, world/content.ts, progression/xp.ts.
- F5 `desktop-input`: Q2-401, Q2-402, Q2-404, Q2-406, Q2-403. Files: ui/keys.ts, input.ts, ui/pads.ts, ui/hud.ts, ui/pause.ts, systems/recovery.ts, world/laws.ts (noise listener; after F1 has left laws.ts).

## Areas read with no defect
World generation (every page of 9 planets walkable, gates, boss placement), plural rules, gender
agreement incl. plurale tantum, code keys vs JSON keys, audio voice caps / ducking / node
disposal / pause and hidden tab, elite affixes, Spór.

## Process note
One hunter overwrote another's untracked test file of the same name mid-run; the owner
rewrote its tests under other names, nothing was lost in the end.
