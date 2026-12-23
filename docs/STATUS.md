# Status and handoff

Read this first in a new session. Then CLAUDE.md (auto-loaded) and only the DESIGN.md and
ARCHITECTURE.md sections the next task needs; WORKFLOW.md when you spawn agents. Keep this file
current: it replaces chat memory. Context note: the project's own files cost ~1k tokens at start
(CLAUDE.md); a large first-command context comes from the harness (tool definitions, skills,
plugins, connectors), which the player trims in Claude settings, not in the repo.

## Tell the player at session start (then remove the item once it is done)
- The old branch `claude/scifi-arpg-concept-6vqk36` still exists on GitHub (an exact copy of an
  already-released commit; deleting it loses nothing). The permission check blocked deleting it
  from the session. Ask the player to delete it on GitHub (Branches, bin icon) or to allow
  `git push origin --delete` for it. Check with `git ls-remote origin`.
- Remind them of the rule: `main` is live; work goes to the work branch; release only on their word.

## Stage: beta (the player's word, 2026-12-23)
Live since 2026-12-23, 22:40 UTC: `fa01304` (released on the player's word). Earlier live versions to go back to: `0b47fa6`, `cd30adf`, `fb8b5e4`, `1f7b8f5` (the last alpha).

## Newest release: the answer to the first evening on a phone (2026-12-23)
The player: "Mrygało okropnie całe menu ... i lagowało", "Skille wyglądają słabo", "W miasteczku nadal się gubię", "ilość rzeczy na start przytłacza", then
"zoptymalizuj jak chcesz". Live in `fa01304`; the player is trying it on the phone, their notes come first:
- **Flicker and lag**: the easel (ARCHITECTURE "The easel"). On the test phone 13.8 fps -> 59.4, no flicker in the recordings; the work of a frame is about half of what the same
  drawings cost the browser. Checked there: a fight. Not checked by eye on a phone: the lesson sheets, the page turn, a long session, any weaker phone.
- **Skills**: cut-paper effects (DESIGN 3.4b).
- **Town**: plates that say what a stand is for, "Teraz", NOWE, lots (DESIGN 4.1).
- **One new thing at a time** (DESIGN 2.1b).
- **Two bugs found on the way**: a tap on a menu button could be swallowed when the phone sent the click to the button's other word (the town menu; fixed for every button);
  the form's width and the window's were read in every frame, which laid the whole screen out again.
Reports of the phone: branch `zlomek/raport-2312`, `reports/zlomek/`. Ask for more phone runs only when a decision hangs on it (the player's wish).

## The rework (2026-12-23, on the player's word: "zrób z tego szkieletu coś rewelacyjnego", full free hand)
The idea was good, the look and the play were not readable, so the jokes were lost. What changed, newest truth first:
- **Landscape only** (player, 2026-12-23): manifest, full screen + lock on *Rozpocznij*, one notice when upright (`ui/turnNote.ts`).
- **Look**: cut-paper poster, colour = argument type (DESIGN 3.2, 3.4, 3.6). `src/ui/poster.css` is imported LAST in `main.ts` and
  dresses all older sheets; new CSS for looks goes there. Paper grain, washes and the wobble filter are gone from the page.
- **Fight**: a dispute (DESIGN 5.2): pads carry the type, a matching answer gets a written riposte, instant pad, a streak;
  raised blows and the dodge (DESIGN 5.4b); boss replies as three cards. Code: `combat/dispute.ts`, `render/dispute.ts`,
  `systems/dodge.ts`, `ui/pads.ts`, `ui/spor.ts`. Texts: `combat.dispute.*`.
- **Way out**: red folded corner, red arrow at the screen edge when nothing is near (`render/exitPointer.ts`), page plan under the HUD.
- **Base**: a street of six stations and a menu along the foot (DESIGN 4.1).
- **Cover**: a living poster (`ui/coverScene.ts`). **Profile**: photo, name and story at one glance.
- Walk cycles are swung through (`poseKit.ts walkBetween`), the dodge is a leap, recoils are bigger.
- **Rooms** with named floors, more encounters, blows that count (`ENEMY_BLOW`), walking round obstacles, the view leaning ahead (DESIGN 4.0).
- **The closing protocol** after a won ticket (DESIGN 9.0, `ui/closing.ts`).
- **Torn enemies, the parties' poster before a boss, the strip of an ultimate** (DESIGN 5.2b; `render/tear.ts`, `ui/posters.ts`).
- **The boss's line over the reply cards, townsfolk in the base, drawn deaths** (DESIGN 5.2b; `ui/spor.ts`, `render/townsfolk.ts`, `ui/deathArt.ts`).
- Konsultant: racja 90 → 98 (+10 a level, was +8), upór 38 → 44, damage 4–8 → 5–10. The bot on planet 3 (index 2), 8 runs each: 50% won before the damage, 100% after.
- **Costumes, coloured clutter, the jury, a readable plan** (DESIGN 3.9, 5.2).
- **The office** (DESIGN 4.0b, 5.2c): devices as weapons, referral cards at each corner, naradas, the courts with their appeals.
- **Zgłoszenie dnia** (DESIGN 4.0c): a daily scored ticket from the cover or the notice board.
- **Zbiór orzeczeń** (DESIGN 9.0b): the collection of answered claims on the desk; a claim cited often weighs more.
- **Kolejka and room to speak** (DESIGN 5.4b): a crowd takes turns, one thing speaks at a time. Measured in a forced crowd of about nine (planet 5, one 38 s run each):
  pieces of writing a frame 4.6 → 2.0 on a PC and 5.2 → 1.8 on a phone, covered ones 1.2 → 0.2 and 2.4 → 0.4; figures hide one another as often as before (5–6%).
- **Pouczenie** (DESIGN 2.1; `ui/lesson.ts`): the first claim and the first raised blow of a new file hold the world until they are answered;
  given again from Ustawienia. Scripted browsers see it only with `#pouczenia` in the address; smoke leg `scripts/smoke-lesson.mjs`.
- **Struck figures lie under the living** (`render/bindings.ts`, `strike(g, under)`; elites and bosses still fall in the foreground) and
  **footnotes have a reading pace** (DESIGN 9.3). Pętlowiec: racja 80 → 92.
- **Difficulty with the queue** (bot, skill 0.85, Normalny, a kit of the expected level, 1–3 runs a hero): all won; lowest racja 0.4–0.7 on planets 1–3,
  0.4–0.8 on 4–6, 0.4–0.7 on 7–9, 0.06–0.38 in the finale; planet 5 at Krytyczny 0.10–0.68. Pętlowiec on planet 1 with 92 racja: 46 games, 5 deaths,
  2 games unfinished (in the one that was traced the bot walked at a wall; it knows the rooms since). By series: 2 deaths in 4, 0 in 18, 3 in 24. The bad series ran
  beside other work on the machine, but so did part of the good one, so the load is a guess, not a finding. Possibly still the hardest hero to start with.
  Planet 8: Wysoki won 2/2 (lowest racja 0.26 and 0.61), Krytyczny lost 2/2 after the appeals: the top rung wants better gear than the bot's kit.
  The story end to end (9 planets, landscape) passes with all five heroes; an immortal hero, so it proves the way, not the balance.
- **A lock fixed**: since the rooms went live (`cd30adf`), the key folder of the gated pages on planets 2 and 6 could be laid in the void between rooms; 16 of 28 seeds
  tried could not be finished. Fixed in `world/base.ts reachableCells`, guarded by `world/reach.test.ts`. Live only after the next release.

- **The post is walked round**: a click on the exit could lead through a mouth of the pneumatic tube and carry the hero across the page again and again. Routes keep off the
  mouths (`world/route.ts mouths`), the tube stands with room on every side (`DEVICE.tubeRoom`); clicking the tube still uses it.

## Where things are (2026-10-31, M5 complete; where it disagrees with the rework above, the rework wins)
- Branches (2026-11-27): `main` is the live game and the only branch that deploys (CLAUDE.md
  "Branches and deploy"). Live now: everything through S29 plus Diablo-style PC mouse controls (commit 04802b4, 2026-11-28: click walks or
  attacks the enemy clicked on, Shift stands, Ctrl forces a walk, Q W E skills, R ultimate, 1 potwierdzenie, arrows steer;
  DESIGN 2 "Desktop") and later docs-only
  commits). Updates are built on a work branch and reach `main` only when the player says release.
- Playable first version is live: four heroes, three enemy families with claims/rebuttals,
  statuses, three bosses, loot with grammar and reviews, inventory, store, nine regulamin
  clauses, pages with page turns, update-style level ups (deferred to a lull), three death
  outcomes, ticket history rewriting, the Asystent footnotes, settings (night, left-handed,
  volumes), PWA, save.
- Audio phase is live: paper foley for menus, weighted combat SFX (transient+body+tail),
  12 skill sounds, family flavours, boss hum, music profiles B/C/B+C with adaptation, hit-stop.
  Levels calibrated numerically, not by ear (see Open feedback).
- Polish text had one voice pass (Opus). ui.json and screens.json still need a pass after the
  controls build adds strings.
- Controls are live: landscape default (520 world units high, portrait 700), orientation
  setting with lock, floating joystick (default in landscape) or tap, auto-attack while moving,
  manifest fullscreen (Android hides the bars), one-letter-word typography rule in t().
- Voice passes done on every i18n file. Unused keys to wire or drop: ui.note.firstKill/start/pickup.
- Paint is live and approved by the player (DESIGN §3.4, render/wash.ts).
- Pause and save are live: Pauza note on the HUD, sheet with Wznów/Ustawienia/Zakończ, character
  persists between runs (level, upgrades, gear, bag, purse), bookmark resume from baza.
- Tunel serwisowy is live (hole, hold the exact run, return, tape; earlier tapes on the page are
  redrawn on the return and the figures are not drawn in again).
- The walkable base page is live (DESIGN 4.1): one of three layouts per planet (lądowisko, wioska,
  miasteczko), stations (desk = ticket, history, resume; kiosk = Sklep; notice board = settings;
  paczkomat = a note), the exit locked until the ticket is accepted, the tunnel's base end. RunState
  has `phase: 'base' | 'run'`; the same object walks out of the exit into the run. The Asystent and
  the footnote numbering run per ticket from the base into the run; the base has its own idle notes.
  In the base the pads cool down, the queued update opens from the HUD line, skills are not cast.
- Portrait: the clause header is set inside the visible span, two lines, cut after a whole sentence.
- Joystick mode: a thumb landing on the footnote slip steers; a quick tap opens the history.
- Desktop controls are live (S29): WASD/arrows, 1–4 pads + ultimate, Esc/I/T/F, Celowanie Auto/Mysz.
- Attack animations are live: attack:started event, hero poses per hero, enemy wind-up and
  lunge, projectiles turn along velocity (render/attackFx.ts, scripts/shot-attacks.mjs).

## Gates and commands
`npm run check` (typecheck, tests, lint:rules, build) · `npm run shot` · `npm run smoke`
(flow play-through + 40-enemy frame time) · `npm run render-audio` (levels, body band, clipping).
Agents: `.claude/agents/` (builder=Sonnet, integrator=Opus, voice=Opus, look=Sonnet). They
load at session start. Division of work: docs/WORKFLOW.md.

## Decisions taken in chat that are already in DESIGN.md
Modern absurdity mapping (§0–§10), fonts (Michroma/Space Mono/EB Garamond), combat b+d now
and c (Spór) next (§5), sound anchors and per-planet profiles (§14), landscape default +
joystick/tap steering (§2), editorial rules (§12.1).

## Latest player feedback (2026-10-18, phone, landscape, joystick) and what was done
- Base: controls hung after closing a station sheet (fixed: input re-enabled on release); stations
  now open on a tap from anywhere; labels permanent and readable; settings only in the pause
  sheet; the notice board shows announcements + ticket history; Pauza double-toggle fixed
  (ghost click guard). Aiming shipped in the same push: hold a pad and drag to aim.

- Second phone round (attack feel): Pralka lash longer and thicker; Petlowiec's remark flies as
  handwriting and lands as a struck word; Konsultant whips with the headset cable (resolve
  deferred 90 ms via an invisible projectile); tunnel opens 70 units ahead; "wymaga
  zgloszenia" legible with an arrow, struck through on unlock. Other heroes' attacks may still
  be refined once the player has ideas.

- Third round: base-page figures now animate (render clock), Kartograf's auto is one measuring
  laser (hitscan, ticks, distance label, crit pierces), Naleśnik shipped (rolling walk, flip
  auto, Orbita/Grawitacja/Wniosek, hydrostatic quirk, profile, pool, four sounds, ochre wash).
  Builder's note: standing still it reads a bit like a moon; the folded edge could be stronger.
- Fourth round: the fourth and fifth skills (DESIGN 10.1) are built: ten skills, installed through
  the update form (first rank wants a family permission), three of five on the pads, the pad step
  after the install, the loadout sheet from the pause line Umiejętności, pads saved with the
  character. Look pass done (red case-number stamp, three glyphs redrawn, landscape loadout fits five
  rows). Not yet heard from the player: whether the ten read well on the pads and the sheet. Legenda's
  wrong-name labels are margin notes at the global 11 px; a bigger size would need a size field on
  margin:note (render/ink.ts).

- Fifth round (2026-10-19, M2 build): the desk's Nowe zgłoszenie was painted over by the sheet's "c.d. poniżej"
  strip (it hung from the notes' rule across the pinned action), so no main ticket could be taken and the exit stayed
  locked; the strip now ends at the body's edge. The roster moved from the desk ("Wykaz spraw") to the pause sheet as
  "Wyjdź" (run and base; saves the character and a bookmark). Side tickets from the board still do not open the exit
  by design: the exit note names the desk.

## Open feedback wanted from the player
- Real-phone frame rate with a crowd; tap accuracy; joystick feel once it lands.
- Sound levels: music is −12 dB under SFX by design; the sliders' comfortable values become
  the new defaults.
- Whether bubbles/figures are readable at phone size.

## Milestones (for /automode)
PRODUCTION.md's milestone table: M1 Systems core (S1–S5, done) · M2 Campaign frame (S6–S10,
done) · M3 Akt I + finale = MVP (S11–S16) · M4 Depth (S17–S21) · M5 Akt II · M6 Akt III · M7
Polish and release. Progress lines are below.

## Player answers 2026-11-30 (late) and the plan they leave

**Done (committed with this note, `npm run check` green, smoke NOT run yet):**
- Odwirowanie spares bosses (Q2-308). The oddzwaniający pays on its second fall only (`callsBack` on `enemy:died`).
- Obieg keeps amplifying the rebutting blow, now documented in ITEMS §4.1 (Q2-305). A mouse click always walks, in Auto too (Q2-405).
- A last page with no free spot forces its boss to the centre (Q2-302). A ticket given up from the desk uses its number up (`ticketFloor` per character, no version bump).
- The forced walk moved from Ctrl to Alt (code, help text, DESIGN §2, Q2-401 test).

**Decided, no code needed:**
- Akt II difficulty stays; the player plays one ticket on the big pages first. If it is soft, raise `PLANET_DMG_GROWTH`, not hp.
- Capstones stay flat. Both words stay: "zgłaszający" (service desk) and "wnioskodawca" (Komisja).
- The P3 boss line "Spór 1" keeps its office-hours joke, and P4 keeps "Przekierowana". Case 48214 keeps its number as the joke.

**To do, in this order (the release first):**
1. Done: the Naleśnik smoke leg follows the ART-2 figure; released to main (725c4e4, deploy green).
2. Done: the title page draws its device with the game's enemy rig and names the Komisja; released (a50fcaf, deploy green).
3. (moved up)
4. Asystent: wrong numbers are always the true one +1 (`narration/asystent.ts` `nearby`, plus its test). After `caseClosed` the correction gets a second variant that no longer blames version 0.9 (new key in narration JSON, through `voice`).
5. Clerk posts: every planet's clerk uses its list number (23, 24, 26, 27, 28; story review B7). Apply row 26 for case 48214.
6. The finale's last three texts in order: phase-3 close, then the hero line with the "Uwaga wnioskodawcy" label, then the final footnote alone (story review B1).
7. Pause sheet: mute the boss tape-motor hum under the hold music (`audio/bindings.ts:287`).
8. Next rounds, open from tonight:
   - frame time at 40 enemies (~25 ms; reports/S2-perf-review.md);
   - item drawings and cast effects in the new hand (ART-6);
   - the landscape HUD over a top-left exit fold (REL-look);
   - reports/S2-game-improvements.md, starting with the damage-type mark on claims and pads;
   - S30 (release prep) when the player says so.

## Needs the player
- **Answered (player, 2026-11-27):** planet 9's body is the Wizualizacja as planned (S27 builds it); the red return card shows once per `CAMPAIGN_LAST` (remember `cards.finale` per LAST in S27; e2e:m5's "not again" assertion flips); planet 9 keeps the epithet Niedostępna.
- Akt II difficulty (S24 bot, level-14 kits): no hero dies on planets 4-6 Normalny. Raise Akt II enemy numbers, or leave it to the priority levels? Recommendation (M5 story review): a bot data point at the real Akt I exit level (Normalny + Wysoki), then one player ticket; if soft, move `PLANET_DMG_GROWTH`, not hp (S27/S29).
- Akt III names (S25, STORY §8.13–8.15): Planeta Dwudziesta Dziewiąta (Ewentualna), Trzydziesta (Wygenerowana), Trzydziesta Pierwsza (Niedostępna). The player may rename; nothing waits on it.
- Capstones as built are small flat bonuses (+20–25% on one skill, DESIGN §10.3). Keep them so, or
  turn them into mechanical rules (Diablo 4 key passives) in M4 S19–S21? Recommendation: keep;
  Diablo 2 had none, they read at a glance on the Karta, and the S16 balance pass tunes magnitudes.
- Decided (player, 2026-10-19): one new boss body per act, drawn for the last planet of Akt II
  and Akt III (planets 6 and 9), built in S24 and S27; variants of the family bosses elsewhere.
  S22/S24 are unblocked.
- Decided (player, 2026-10-19): Diablo-style flow. The base exit is always open and a new or loaded
  game starts with its ticket already open (S11a, before S12); story locks are terrain or a figure on a
  page, not the base exit. Waypoints ("przystanki") on the planets with a station in the base to travel
  to them (S21a, after S21).
- MVP playtest questions to ask after M3 (not before): whether the Anomalia at `CAMPAIGN_LAST` 3
  (level ~12–15) reads as a finale, and whether the hosted-set rule (ITEMS §12.6) should change.
- MVP playtest, added at the M3 story review (2026-10-25; none blocks M4):
  1. **Konsultant**: the S16 bot wins 40–50% of planet-1 Normalny runs with him (others 80–100%),
     likely because it casts his kierunek/wskazanie skills on auto aim. Play one planet-1 ticket
     as Konsultant: does he feel weak or does he feel like a hero who must aim? Recommendation:
     no number moves before this answer; S19 re-measures with an aiming bot and moves racja
     76 → 90 only if he still trails (PRODUCTION S19).
  2. **Priority ladder**: a geared level-9 character on planet 3 is barely touched at Wysoki
     (0.1 deaths) and Krytyczny (0.1 deaths, min racja 0.53). Play one Krytyczny ticket: too
     soft? Recommendation: leave `PLANET_*_GROWTH` and the PRIORITY_ROWS until then (raising the
     growth made the finale ~30% harder in the bot).
  3. **Planet names** "Dwudziesta Trzecia/Czwarta/Piąta" with consecutive numbers (the file's
     list order) and the "według akt" card line describing the next planet: do they land as a
     running joke or read as a typo? Recommendation: keep (STORY §8.0, §8.5).
  4. **The on-ramp**: five footnotes on the first ticket (walk, attack, rebut, update, Potw.).
     Enough, too many, or did one come too late? Recommendation: keep five, mode-neutral walk line.
  Decided at the review without the player (STORY §8.6, ITEMS §6): the p1 ticket c is renamed
  "Stwierdzenie obecności" (S17 voice); phase 3's right reply stays egzystencjalny with a new text
  (S17 voice); there are no page bosses, the named elite takes their gwiazdki/permission rows
  (S18); the finale is not saved mid-fight; the unikatowy seal keeps its red dot (ITEMS §12.8).

- **Answered (player, 2026-10-25, MVP playtest):** capstones stay flat bonuses; Konsultant feels too
  weak → racja 76 → 90 now (S19 still re-measures with an aiming bot); the finale is too easy / too short
  → tuned before S17 (longer phases, harder bodies; finale-mode balance target ~60–70% bot wins,
  ~220 s ticket); priority ladder left as is; planet numbering kept as a joke; five on-ramp notes kept;
  the hosted-set rule (ITEMS §12.6) kept; p1 ticket c renamed "Stwierdzenie obecności" (S17 voice).

- **S19 balance (Konsultant)**: planet-1 Normalny bot wins 55% with auto aim, 55% claim-aimed, 30%
  nearest-aimed and 65% with the new kit, vs 90–100% for the others (Kartograf 40%). The aiming
  hypothesis is refuted: aiming does not lift him. Proposal: his weapon roll 4–8 → 6–10 (85% wins in a
  scratch copy, not applied). Recommendation: apply it.
- **S20 balance (Kartograf)**: planet-1 Normalny bot (20 runs) wins 55% with the ten-skill kit (40% in
  S19) vs 90–100% for the others; scratch copies: racja 68 → 90 gives 65%, weapon 5–10 → 7–12 gives
  60%, neither alone closes the gap (the bot keeps him on the old pads and never casts Pomiar, Granica
  or Róża). His racja 68 is the lowest of the five. Question: is he meant to be the glass cannon?
  Recommendation: no, apply racja 68 → 85 and weapon 5–10 → 6–11 together, then re-measure with
  `BAL_LOADOUT=pomiar,granica,korekta`. Not applied; nothing waits on it.

- **Answered (player, 2026-10-26):** passive slots at 10/20/30/40 struck (passives stay permanent update-form picks; DESIGN §10.2, PLAN §2.4, SKILLS); Zderzenie's stamp moves to where the roll ends (S28, hook in heroes/ultimate.ts); skill names without quotes in text (DESIGN §12.1, applied to the hero and forms JSON); the PEŁNIA stamp stays; the Konsultant and Kartograf balance proposals are left unapplied for now (fine as is).

## Game plan and the slice order
The plan is docs/PRODUCTION.md: 7 milestones, 30 slices, each with a paste-ready builder brief.
Design docs: PLAN.md (+§7, §8), SKILLS.md, ITEMS.md (+§12), STORY.md, DESIGN §10.2–10.3.
Progress is recorded here, one line per slice:
- S1 done: per-hero folders behind a registry, 22 skill primitives, 25 skills as primitive lists (contract snapshot unchanged), new-hero scaffold, no hero id outside its folder (lint), smoke casts every skill of every hero.

- S2 done: 75 paragraphs (§1–3 on every skill) with the patch engine and unlock schedule (+6/+14 or permission), the update form offers paragraphs, Konfiguracja at the desk and the pause sheet, pad § tag; voice pass; DESIGN §10.2 paragraph rule relaxed to match the data.

- S3 done: Argument meter (rebuttal/kill/Spór fills, drain), first ultimate per hero with §1–3 (Pełny cykl, Przekazanie, Zebranie, Mapa ostateczna, Decyzja Komisji), stamp pad hidden below level 12, HUD Argument line, five ultimate recipes, running-area outline; look fixes: claim bubbles capped at two and hushed under stamps, stamps placed off the hero; voice pass.

- S4 done: skill categories, three specializations per hero with capstones (one column at a time, ≥2 skills on the pads), full Konfiguracja form (pads, ultimate slot, specialization, advice), Karta uprawnień chart from the desk and profile (portrait stacks the columns for readable stamps), loadout + specialization + ultimate paragraph saved; voice and look passes.

- S5 done: potwierdzenia (drop .1/.5/1 by rank, vacuum 90, heal 25% or held to 5, tap and auto-use under 15%, regen 2%/s after 4 s, HUD slip button), `navigator.storage.persist()`, Archiwum eksportowe export/import with confirmation, bug dump from the pause sheet, text size (3 steps), damage numbers (off by default); voice pass. Open: drop rates untested (S9/S16), DESIGN has no recovery section (PLAN §8 holds the rule).
- M1 plan review done: PRODUCTION S6, S9, S10, S16, S19 briefs adjusted to what shipped (roster keeps Karta uprawnień and the archive format, potwierdzenia rates into the drop tables, Karta osobowa as a desk line, ultimates 2/3 as data on the S3/S4 slots, ARCHITECTURE folded at each milestone end); PLAN's duplicate §8 removed. Order unchanged.

- **M1 Systems core complete** (2026-10-19): e2e:m1 green for 5 heroes × 2 orientations; look fixes (HUD keep-out for bubbles, stamps and the page header measured from the DOM; 11 px text; ink validation line; left-handed update line); voice pass; plan review adjusted S6, S9, S10, S16, S19–S21. Open polish for M7: ~25 CSS rules and a few drawn labels still under 11 px; portrait page header can drift off screen when the camera pans. From the M2 look pass (reports/M2-look.md, folded into S28): Potw./Tunel/Pauza circles ~41 CSS px; claim bubbles over HUD buttons and over each other; large blots lingering (edge, cookies, kiosk); landscape footnote box over the play area; "margines" caption and the margin wall over the hero and pad labels; "Wielkość druku" label under the Wróć button; underlined links (Przyjmuję, Zamknij) as 44 px tap boxes everywhere.

- S6 done: roster of characters as case files (create with hero pick + case number, delete with a form), SAVE_VERSION 3 with per-character progress/bag/personal archive 40 and a shared archive 40, v2 and S5-archive migration, tap-to-transfer Archiwum sheet at the desk, ghost-click guard fixed; voice and look passes. Parked: hero note on archived uniques (waits for legendary paragraphs, ITEMS 8); ARCHITECTURE.md ~370 lines, fold at M2 end; the landscape desk needs a scroll to reach the archive and export lines; the `.pen` accent is ruled for handwritten corrections only (re-check new users).

- S7 done: nine planets as data (placeholder names), priority Niski–Krytyczny scaling enemies, reputacja, stars, loot tier and item level, unlocked by level; per-character campaign (next planet, closed planets, return ticket, zgłoszenia dodatkowe, free travel); ticket form with priority picker and travel list; opening page, chapter and red rewritten card frames (TODO-story text until S11); look pass. Parked: ARCHITECTURE.md over its three-page limit (fold at the M2 end); card text is TODO-story placeholders (voice/story, S11); the chapter and opening cards cover the base stations mid-page (accepted as modals); "Dotknij, aby pominąć" hint grey at 11 px, borderline; landscape HUD box cut at the left edge (existing); the portrait ticket answers are now a sticky footer.

- S8 done: 32 affixes (6 absurd with mechanics) with m/f/n/pl forms, tiers I–V by item level, names as noun + adjectives + model «…», 40 bases (8 per slot) with 21 new drawings, tier marks (stamp, thread, wax seal; paperclip reserved for sets) on ground and card, new stats wired; voice and look passes. The rzadki thread was ruled black at the gate (DESIGN §3 keeps red for stamps, strikes, Racja, corrections; ITEMS §9 updated); per-base `excludeAffixes` with a test for noun echoes; the tier numeral sits after the model, before an unwanted tail. Parked: `disposalRefusal` waits for sell/bin/reklamacja (S9+ must call it); a noun-phrase head or `adjBefore` for prepositional bases ("czapka z daszkiem", "zegarek z krokomierzem"), readable as is; drawn mark labels (REKLAMA, Nowość) stay under 11 px at the 40–56 px sheet figures (M7 small-text polish); the inventory card footnote is clipped behind the action buttons in landscape (existing).

- S9 done: item level by planet, page and priority (cap 40) with tier budgets and lie magnitudes, drop tables per family and rank with boss guarantees, Sklep stock 6 plates per planet with prices and lies (Oferta / Z adapterem stamps), elite packs (leader + 2–4 minions sharing the aura, ink brackets), named elites with 2–3 affixes and Asystent-recorded names (≤1 per two pages, guaranteed nietypowy+ drop), elite affix pool 10; voice and look passes. Parked: elite sounds (M7); zestaw, Spór tier bonus, the unique archive rule and the przesyłka seams wait for their slices; in forced crowds a neighbour's bubble can still cover an elite caption (captions now sit on a paper halo).

- S10 done: page content (teczki 0–2/page, six timed seals, three events: form under fire, lost delivery, audit), Karta osobowa from the desk and the HUD Reputacja line, quests (kill/deliver/fetch/reach, two generated side tickets per planet) on the board, NPC primitive with a placeholder clerk per base; voice and look passes.
- M2 e2e green (`npm run e2e:m2`, both orientations): roster, opening card, nine planets at Niski with cards, packs and named elites, side tickets, the return ticket, extras, free travel, reload. M2 look over `shots/`: FIX, no REDO; the list is folded into S28 and "Open polish" below.
- M2 plan review done (story agent): STORY §2 `CAMPAIGN_LAST` (3 at the MVP, raised act by act, "Sprawę wznowiono" card), §3 finale delivery (one-page run on the struck base), §4 bosses as planet variants of the family bosses, §5 side-ticket items only as an awizo (S18) and the extras framed as the Komisja's case against the applicant, §7 one `story.json` with the key scheme, §8.0 the per-planet frame mapped onto the code; PRODUCTION S11–S18, S22–S24, S27–S28 briefs adjusted (S12 carries the story frames: cards and hero lines by planet/hero, Spór by planet, location types on pages, base layout from the record); ITEMS §12.6–8 (hosted sets rule, awizo rewards, red ruling); DESIGN §4.2 records what M2 shipped; PLAN §3.1 and §5, ITEMS §10, SKILLS questions marked superseded/answered. Order unchanged.

- **M2 Campaign frame complete** (2026-10-19): e2e:m2 green in both orientations (nine planets at Niski, roster, cards, items, elites, content, quests, return ticket, free travel); look fixes (HUD circles 48 px, bubble de-dup, drying blots, paper outlines, 11 px sheet text); ARCHITECTURE folded to under 300 lines; story plan review adjusted S12–S18, S28.

- S11 done: STORY §8.1–8.5 for planets 1–3 (23 Przydzielona, 24 Zaległa, 25 Zaktualizowana), the Anomalia finale and the opening page; gates: P2 page 2 parcel wall (teczka), P3 page 4 turnstile (named elite); final Polish in `src/i18n/pl/story.json`, planets.json p1–p3 named. Open for S12–S14 (reports/S11-story.md, S11-voice.md): the planet 1 clerk shares its name with `screens.npc.referent`; ticket p3.c "Dwa egzemplarze" breaks if n changes; the phase-3 right answer is marked existential but reads as regulamin; S14 needs a fixed-name forced elite for the P3 gate (fallback a teczka).
- S11a done: the base exit is never locked; the base opens with the plan accepted (last priority, default Normalny); a bookmark is the exit's destination ("otwarto z urzędu" on the desk); Nowe zgłoszenie over a bookmark asks first; the form applies changes with "Zatwierdź zmiany"; page gates (`src/world/gate.ts`: boss / teczka / quest, an ink barrier over the exit corner, the Asystent names the condition; `PlanetDef.gates`, none set yet); e2e:m1 two stale legs fixed. Voice pass on the new screens.base keys still due (fold into the S12 voice step).

- S12 done: planet 1 built (locations przedmiescie + magazyn with 17 prop drawings chosen per page, `src/render/locations/` registry with the generic fallback; base layout and clerk from the planet record; side tickets h:p1:a-c; boss variant "Prototyp, seria 1" with its line under the name and the planet's Spór table), the per-planet frames (cards and hero lines from `story.p<N>.*` with placeholder fallback, Spór by planet, `src/world/planets/` registry imported from main.ts), `CAMPAIGN_LAST = 3` (return ticket after planet 3; saves past it pulled back, `CampaignState.reopened` set); smoke leg 6d; e2e:m2 runs planets 1-3. Look: variant line spacing fixed; the rest folded into S28 (Pomiń tap target and the 10 px "UWAGA WNIOSKODAWCY" on the chapter card, the clerk sheet's Zamknij hit area, bubbles overprinting/clipped by HUD and footnote, lingering blots, an orange outline on the selected Spór card). Leftovers planned: the first ticket's `lawPool[0]` and free travel capped at `CAMPAIGN_LAST` (+ smoke 6c) in S13; the "Sprawę wznowiono" red card (only the `reopened` flag exists) in S24; the look items in S28. Rewritten cards carry no hero line by design (STORY has none).

- S13 done: planet 2 built (serwerownia location, 8 drawings on a `corridors` layout; magazyn gained stos/awizo/kolejka, shown on planet 1 too; `locationSplit` steers magazyn to pages 1–2 and serwerownia to page 3 and the boss page), clerk, side tickets h:p2:a-c, boss variant 360 racja with its Spór (egzystencjalny, regulaminowy), the P2 gate on page 2 (parcel wall keyed to one forced teczka "list przewozowy", the Magazynier's line on tap, struck and drawn away on the lift), `PlanetDef.headline` (first campaign ticket on an unclosed planet prints it; travel/extra roll the pool), free travel capped at `CAMPAIGN_LAST` (smoke 6c, ticket.ts rows), smoke leg 6e. New key `screens.base.plate.cisza` (voice: light check at the M3 pass). Look: the HUD pads partly cover corner exits incl. the gate (existing, S28).

- S14 done: planet 3 built (biuro location with partitioned rooms and its drawings, three new przedmieście props, split przedmieście 1–2 / serwerownia 3 / biuro 4–5 + boss), clerk Pełnomocnik ds. Aktualizacji, side tickets h:p3:a-c (c pinned at n 2 for its text), boss variant seria 3 wersja biurowa (attackRange 60, stapler arm), Spór answers [mechaniczny, egzystencjalny], a named-elite gate kind (page 4 always spawns one named elite "Ochrona Obiektu", `story.p3.gate.elite`; turnstile struck, Portier sits), smoke leg 6f. Report reports/S14-builder-planet-3.md. Side effects: planet 4 lists biuro so it gets the room layout; planet 1 przedmieście pages differ per seed (more props). Look: HUD pads over the turnstile/Portier in landscape (existing corner-exit item, S28); the Portier tap is unit-tested only.

- S15 done: the finale (final ticket = one page on planet 1's base, stations struck, the Anomalia at the desk): phase 1 three family forms with the old/new footnote duel (corrections print as corrections), phase 2 the hero's face (Serwisant, Kierownik Kolejki, Węzeł, Planeta Nieistniejąca with measured arcs, Obserwatorium), phase 3 existence from right Spór replies, SPRAWĘ ZAMKNIĘTO, a unique not yet held, case closed on the base with the final footnote shown whole; the return ticket's red card (Bilet powrotny, PRZEPISANO); `__game.finale`, smoke leg 6j per hero, lint rule `anomalia-boot-order`. Report reports/S15-integrator.md. Voice pass done (final footnote 235 chars). Look pass done (Planeta redrawn 2x solid, Węzeł 1.45x, stamp on clean paper, final footnote alone on the slip and the unique note 12 s after, first-meet notes off for Anomalia bodies). Left for S28: in landscape the bigger Planeta runs past the top of the view; the long final slip touches the pad labels for 12 s; the Spór reply cards cover the Anomalia in portrait (existing); old struck bodies linger at the desk for a moment when a stage ends fast. Balance first-pass (S16); a bookmark mid-finale restarts at phase 1.

- S16 done: on-ramp (five once-only first-ticket footnotes, `src/narration/onramp.ts`; `ui.note.start/firstKill/pickup` dropped), `npm run balance` (scripts/balance-report.mjs, BAL_* env, 6 runs/hero ~70 s, 20 ~4 min, finale mode), numbers moved to `src/balance/{recovery,meter,loot,campaign}.ts`, one tuning change (METER_KILL 0.03→0.04, METER_REBUTTAL 0.08→0.10: finale ultimates 0.67→0.90 per 100 s), `npm run e2e:m3` (Akt I + finale, Pralka and Kartograf, both orientations, M3_PORT 4189). Report reports/S16-builder-onramp-balance.md. Konsultant wins 40–50% of planet-1 Normalny bot runs vs 80–100% for the others; damage 5–9, racja 90, and racja 86 + pewność 105 + upór 48 each left it at 40–50%, so it is likely the bot's auto-aim on Konsultant's aimed skills, not the numbers: ask the player at the MVP playtest. Gwiazdki ~151/planet vs ~200 in ITEMS 7.4 (no page-boss drop rank in `DROPS`; M4). Voice pass on all Akt I text (10 lines; walk note split by steering, `narration.onramp.walkTap`; the rebut note says teza; the p4–9 stand-in clerk renamed Referent ds. Ogólnych). Look over all 58 shots: the "c.d. poniżej" mark is now its own line between body and notes rule, shown only on real overflow (src/ui/sheet.ts), which also removed a red stamp edge poking out in land-sklep; the rest KNOWN (S28). Open for the player: the p1 ticket "Potwierdzenie obecności" vs the potwierdzenie item (pun or rename); the red dot in the unikatowy seal (kept: a wax seal counts as a stamp).

- M3 story plan review done (reports/M3-story.md): STORY §8.0 (headline and rewritten-card rules as built), §8.1 ticket c renamed, §8.4 phase-3 reply text, §8.5 closed, §8.6 decisions; ITEMS §6.1/6.3/6.5/7.4 (no page bosses, named elite takes the rows, side tickets as a source, ~200 target kept); DESIGN §4.2 "What M3 added"; PLAN §8 balance rule; PRODUCTION S17 (two voice items), S18 (`named` rank, ~200 check), S19 (Konsultant aiming bot before numbers), S27 (finale look items), S28 (M3 look leftovers, levelUp hook); four playtest questions above. Order unchanged.

- **M3 Akt I + finale complete = MVP** (2026-10-25): e2e:m3 green (Akt I start to finish skipping cards, planets 1–3 through both gates and bosses, the Anomalia's three phases, case closed, reload; Pralka and Kartograf × both orientations; 40-enemy frame time 16.7–16.95 ms headless); look over all 58 shots (2 FIX fixed, rest KNOWN for S28); voice pass on all Akt I text; story plan review; ARCHITECTURE folded (348 lines; Balance section, page gates, planet modules, on-ramp, e2e:m3/balance).

- S16b done (player verdict: finale too easy/short): FORM_HP_MUL 1.2→1.6, new FINALE_DMG_MUL 1.25 on every Anomalia body, REPLY_BITE 0.4→0.15; finale-mode bot (all heroes, n=100): win 87%→64–68%, ticket 142→225 s (seed 500), phases 91/35/16→126/62/37 s; `npm run balance` finale mode prints p1s/p2s/p3s. Left for S27: Pralka still wins 100% (her face is easy), Kartograf's Planeta face stalls the non-aiming bot (5–20% of runs hit the 300 s cap), phase 2 ranges ~10–290 s by face; S19's aiming bot re-measures.

- S17 done: six sets (2/3-piece bonuses, joint footnotes, paperclip mark x1.5 for ground legibility; pieces are rzadki + `setId`), ten paragraph uniques (+1/+2 ranks over the cap, unlock while worn per ITEMS §12.2, `rankOf`/`patchAt`/`withPatchAt`), hosted set per planet (ostatnia-mila moved to planet 5), boss set piece 35%, Sklep set offers 10%, won Spór lifts the tier ("Komisja przychyliła się"), archived unique notes its hero; integrator fixed capstone + worn paragraph and a stale `rollMul`; smoke leg for sets/unique; voice pass (p1 ticket c "Stwierdzenie obecności", phase-3 existential reply). Reports S17-*.md. Parked: elite zestaw drop column to S18 (shifts seeded rolls); uniques mapped to today's skills, set effects on S19/S20 skills dormant (S19 brief notes them); card numerals/§ at ~8 px and 43 px buttons are S28 items; vitest testTimeout 20 s (three world tests ~5 s under load).

- S18 done: Reklamacja at the Sklep (one affix re-rolled, once per item per planet, cost curve, struck old line; uniques and wycofany refused with the reason, no button), the bin ("Do kosza", 10% of list, asks above zwykły, wycofany refused), przesyłka end to end (awizo cards, base paczkomat pickup for stars, return after two runs, side-ticket item rewards as awizo; free version only by post, 10% of delivered rzadki), the `named` drop rank (gwiazdki 12–18, family permission card if not owned) and the ITEMS §6.1 zestaw column for elites/named elites; awizo ids saved; side-ticket gwiazdki `QUEST_STARS.base` 18→8 (sinks sim ~214/planet vs ~200; `npm run balance` p1 158 vs 151); smoke leg 6k; voice and look passes. Reports S18-*.md. Open: fetch tickets pay 15–20 vs ITEMS' "20–40 at Akt I" (left; S16-style balance call); red on every stat delta in the item card predates S18 (DESIGN §3 says red only on Racja; S28); "Zgłoś problem"/"Zamknij" tap targets (S28); an awizo on a bookmarked run waits on its page until that ticket ends; no ground card for in-run awizos.

- S19 done: Pralka and Konsultant at ten skills each with their paragraphs, ultimates 2/3 for both, passives 7–10, ultimate recipes, an ultimate chooser on the Karta and in Konfiguracja; look fixes (Karta ultimate bands, margin note side, Formularz over the crowd, thinner Odpompowanie puddle); smoke Reklamacja leg fixed, leg 6e3 casts every ultimate in all paragraphs; `npm run balance` gains an aimed-cast bot (auto / claim-aimed / nearest-aimed). Reports S19-*.md. Parked: passive slots at levels 10/20/30/40 not built; the Infolinia set patches spor until S20 adds Uwaga; the Konfiguracja chooser tap and Numerek numbers are not smoke-covered.

- S20 done: Pętlowiec and Kartograf at ten skills each with their paragraphs, ultimates 2/3, passives 7–10, recipes; Awaria slow, Opóźnienie HUD bracket, Cofnięcie struck footnote, copy disagreement footnote; voice pass. Look fix at the gate: the Przedwczesny note stands below its ring, the capsule is thin and drawn once per spot. Reports S20-*.md. Parked: Kartograf win rate (under Needs the player); the voice report's "Pomiar"/"odczyt" naming proposal (reports/S20-voice.md); passive slots at levels 10/20/30/40 still unbuilt.

- S21 done: Naleśnik at ten skills with paragraphs, ultimates Zderzenie (24) and Pełnia (36), passives 7–10 (Pory: lying flat, a skimmed shot costs 1 racja and is answered; `onSkim` hook in enemies/projectiles.ts), Atmosfera unique grants Zaokrąglenie § 3; smoke leg 6e5; balance planet-1 Normalny 90% win (20 runs), no number moved. Scaffold validated: `npm run new-hero <id>` failed 16 tests, now fills i18n/recipes/trims/Anomalia face/snapshot and has `--remove`; four tests made hero-count independent. Voice pass (Zaokrąglenie note direction-neutral, Zderzenie stamp WPŁYNĘŁO). Reports S21-*.md. Parked: the first five Naleśnik skills keep their pre-S21 paragraphs (as Kartograf); SKILLS §5 deviations not ratified in the doc; passive slots 10/20/30/40 unbuilt; a scenery blot can sit under the right-hand pads (S28).

- **M4 Depth complete** (2026-10-26): `npm run e2e:m4` green (scripts/e2e-milestone-4.mjs, M4_PORT 4190, both orientations: every skill and ultimate § 1–3 of all five heroes from fresh profiles, a set at 2 and 3 pieces, a reclamation with the refused second try, a transfer bag → personal → shared Archiwum → second case file → reload; 40 enemies 16.8–17.0 ms headless; set 3-piece combat effects not exercised in a fight). Look over `shots/` (reports/M4-look.md): 5 FIX, 0 REDO, all folded into the S28 brief (Argument meter and "Ostateczny" underline red, paczkomat Odbierz clipped by "c.d. poniżej", Racja width cap, every-skill cast clutter, § 3 pad badges); shots/ itself shows few M4 screens (shot.mjs frames for M4 screens are in S28). Story review (reports/M4-story.md): SKILLS §6 ratifies the S19–S21 deviations and "odczyt", ITEMS §4.2/§6.5/§8/§12.9–13 (fetch pay kept, three unique grant remaps owed in S21a, awizo outside the bag), STORY §8.7, DESIGN §4.2 "What M4 added", §12.1 four editorial rules; PRODUCTION S21a–S24, S27–S29 adjusted. ARCHITECTURE folded to 344 lines. Open: scripts/shot-aim.mjs defaults to port 4190, which Node fetch refuses (give it another port when next touched).

- S21a done: przystanki (DESIGN §4.1): a stop post on page indices 0, 2, 4, ... of every non-finale ticket below `CAMPAIGN_LAST`, registered by walking over it (footnote, ZAPISANO, saved at once; `Character.stops`, CHARACTER_VERSION 2), the base stop board (`przystanek`) travels to a registered stop (bookmark at that page, page count >= index + 1), a tap on a registered stop in a run settles it as Zakończ; the three unique grant remaps (ITEMS §4.2/§12.13); voice pass (stops text, Kartograf "odczyt", damage taken/dealt phrasing, "prawie dwa razy" -> "o 88%"); smoke leg 6k2; e2e:m1–m3 green after the save bump. Reports S21a-*.md. Open for S28: `scripts/shot-base.mjs` counts four station labels (six now); voice leftovers: ultimates' "2,5 / 3,5 raza" and "dwa razy większe", forms.json "Konto zawieszone" body, Kartograf passive 10 to name Triangulacja when S28 wires it; the registration footnote goes on the `footnote` bus, not through narration/asystent.ts.

- S22 done: STORY §8.8–8.11 (planets 26–28 Przekierowana, Pilna, Nagrywana; new location types miasto, centrum, archiwum; P5 elite gate "Doręczyciel", P6 teczka gate "nagranie rozmowy"; the new planet-6 body Ankieta; no act event; elite affixes oddzwaniający, dwuetapowy for S24; `story.reopened.*`), final Polish in story.json and planets.json p4–p6. Reports S22-story.md, S22-voice.md. Open for S23/S24: the WZNOWIONO stamp has no §7 key; `story.p5.boss.solved` override (the shared solved line says hydranty over the cart grid); `enemies.boss.ankieta.*` lines in enemies.json (voice after S24). Non-blocking player questions: the planet epithets, Ankieta as the body (S24 builds it unless the player objects), the planet-5 ticket paying a set piece by awizo, the Konsultant on all three Akt II cards.

- S23 done: planet 4 (miasto location, 12 drawings on corridors; biuro reused; clerk, h:p4:a-c, racja 260 variant and its Spór; headline + `locationSplit: 3`; smoke leg 6g') and planet 5 (centrum location, 9 drawings, miasto reused; clerk, h:p5:a-c with ticket a paying an Ostatnia mila piece by awizo; page-3 elite gate, parcels look, Doręczyciel; boss variant with `BossVariant.grid: 'koszyk'` and `hintKey`; headline oplata-serwisowa; smoke leg 6h'); `spawnGateElite` names the elite from `story.p<N>.gate.elite` of the run's planet. Reports S23-builder-planet-4/5.md. No new i18n keys (S22 wrote them), so no voice pass. Open for S24: planets 4–5 are reachable only by test hook until `CAMPAIGN_LAST` rises (the smoke legs enter via `startBase`/`start(5, …)`; switch them to the case file then); not built: STORY 8.8's second-instance biuro props and 8.9's miasto storefront props (both files belong to the other planet; fold into S24 or S28). Look: HUD pads over the corner props as before (S28).

- S24 done: planet 6 Nagrywana (p6.ts clerk + h:p6:a-c, archiwum location with 8 drawings, `locationSplit: [2, 3]`, `teczka` gate on page 4 with the Archiwista, hosts Infolinia) and the Ankieta (`BossId 'ankieta'`, `PLANETS[5].boss`, enemies/bossBody.ts, the grid as a row of five with two outcomes, `EnemyRt.survey`, racja 240 -> 300 after the bot: fight 23 s vs planet 5 25 s, planet 4 31 s; `spawnBoss` retries with tighter clearance); miasto storefront props (S23 leftover); elite affixes oddzwaniający (returns once 4 s after its strike at 30% racja, strike redrawn under it, `enemy:returned`) and dwuetapowy (two rebuttals, "(1/2)" via `enemies.claimStep.*`; `enemy:rebutted` fires on the break only) in the planets 4-6 pool only, never on bosses; no Akt II law lacked a mechanic; `CAMPAIGN_LAST` 3 -> 6, the red "Sprawę wznowiono" card (kind `reopened`, WZNOWIONO stamp, once before the planet 4 chapter card), campaign SEAM closed (no `// SEAM:` left); `cloneCampaign` keeps `cards.finale`; smoke legs 6g'/6h'/6h'' enter through the case file, leg 6k covers the card and both affixes (322 ok, 40 enemies 16.7 ms); voice pass (affix effect lines, Ankieta footnotes, "na trzech planetach" lines now hold at 3/6/9). Reports S24-*.md. Balance at level 14 (`BAL_LOADOUT`): no hero dies on planets 4-6 Normalny (under Needs the player); Konsultant tickets stall the bot 25-38% (trace before touching his weapon). Open: e2e-milestone-2/3 edited for LAST 6 but not run (M5 e2e runs them); Ankieta face stars static; the ANKIETA caption over the row of five and the paper feed reading as a chimney (S28); archiwum shelf reels small; `story.p6.boss.spor2.reply.egzystencjalny` "do nadawcy" vs STORY 8.10 "do wnioskodawcy wraz z ankietą" (player); Akt III planets keep the ten old affixes until S27 widens `AKT2_PLANETS`; ARCHITECTURE.md 365 lines, due a fold.

- **M5 Akt II complete** (2026-10-31): `npm run e2e:m5` green (scripts/e2e-milestone-5.mjs, M5_PORT 4195, Konsultant and Naleśnik × both orientations: the reopened card once from an MVP save, planets 4–6 through the case file with both gates and bosses incl. the Ankieta, both elite affixes never on bosses, free travel 1..6, reload; 40 enemies 16.7–17.2 ms); e2e:m2/m3 re-run green at LAST 6 (m3 needed `scripts/pathwalk.mjs`: straight walks stuck behind Akt II buildings, planet 6's code modal settled). Look (reports/M5-look.md, M5-integrator-look.md): Ankieta reply cards 11 px and stacked in portrait, bubbles kept in view, five-square row held near the player; the dwuetapowy caption reads 1/2 then 2/2; p5/p6 shot scripts close the level-up form, new frames in shots-m5/. The reopened card stays fully red like the rewritten and return cards (one rule, `.card-layer.rewritten`; player may overrule). Left for S28: enemy captions under the HUD pads (P5 gate), the planet-5 boss subtitle cut at the right edge in portrait, the Archiwista under a pad in portrait. Story review (reports/M5-story.md): STORY §8.12 decisions (p5 solved line via `BossVariant.solvedKey` in S25/S26, spor2 "do wnioskodawcy" in S25 voice, affix pools accumulate by act from planet 4 on in S26, Ankieta stars/paper feed/biuro props/archiwum reels to S28), DESIGN §4.2 "What M5 added", ITEMS §12.14, PRODUCTION S25–S29 adjusted. ARCHITECTURE folded.

- S25 story plan written (voice pass pending): STORY §8.13–8.16 (planets 29–31 Ewentualna, Wygenerowana, Niedostępna; new location types jaskinia, równina, wyżyna; P8 elite gate "Użytkownik Potwierdzający", P9 teczka gate "akta wnioskodawcy"; Hipoteza variants racja 300 and the seven-fingered arm; the new planet-9 body Wizualizacja; no act event, no new clause; elite affixes niepotwierdzony, polubiony for S26; nothing new for the cards at LAST 9), DESIGN §6 notes, PRODUCTION S26/S27 briefs adjusted (a third small builder `akt3-enemies` in S26). Report reports/S25-story.md.

- S25 done: Akt III plan (STORY §8.13–8.16: p7 Ewentualna, p8 Wygenerowana with a page-4 elite gate, p9 Niedostępna with a page-3 teczka gate; planet 9's new body Wizualizacja; affixes niepotwierdzony, polubiony; no act event, family or clause); PRODUCTION S26/S27 adjusted (S26 gains builder `akt3-enemies`); voice pass wrote story.json p7–p9, planets.json p7–p9 and the two M5 carry-overs. Reports S25-story.md, S25-voice.md. Blocking S27 only: the Wizualizacja body and the red return card once per `CAMPAIGN_LAST` (both under Needs the player). Open: the p9 card's „ostatnią planetę z listy” holds only while LAST is 9.

- S26 done: planet 7 (p7.ts, jaskinia 13 drawings on `rooms`, równina 12 on `rows`, headline nie-przeszkadzac, Hipoteza racja 300 variant, Spór table 6, smoke leg 6i) and planet 8 (p8.ts, wyżyna 14 drawings on `rooms` with wall 'skarpa' (not `rows`: only `rooms` leaves gaps and an open summit), Hipoteza variant `arm: 'dlon'` reach 60, page-4 elite gate, ticket a pays a Domniemanie piece by awizo, Spór table 7, smoke leg 6i'); `akt3-enemies`: `BossVariant.solvedKey` (p5 registers `story.p5.boss.solved`), `eliteIdsFor` Akt II pair from index 3 and the Akt III pair from 6, affixes niepotwierdzony (existence pin 0.3 for 2 s every 6 s on any body; render resets a borrowed existence) and polubiony (−10% damage taken per other non-boss within 200, cap 40%), smoke leg 6k' extended, akt3Elites.test.ts; voice pass on the affix lines. Planets 7–8 are entered by the run hook until S27 raises `CAMPAIGN_LAST`. Look for S28: the planet-8 HIPOTEZA caption over a fence prop; wyżyna props under the HUD (as before). Smoke S15 petlowiec closing-stamp check failed once of three runs (intermittent; `offDesk` false).

- S27 done: planet 9 Niedostępna (p9.ts, archiwum 1–3 + biuro 4–6 with observatory props interleaved into the shared ARCHIWUM/BIURO specs, which reorders planet 6's props; teczka gate page 3 "akta wnioskodawcy"; h:p9:a-c; Spór table 8; smoke leg 6l) and the Wizualizacja (`BossId 'wizualizacja'`, hp 320: 43–53 s at level 14 vs 26–40 on p7 and 36–54 on p8; the bot never stands in a post, so it fights the 0.4 form; 280 is the first move if long). `CAMPAIGN_LAST` 9; `cards.finale` is the LAST it was shown at (old boolean loads as 6), so the red return card shows once per LAST (player 2026-11-27). Finale: `FINALE_DMG_MUL`, `FACE_HP`, `LAST_HP` up, `AnomaliaFace.hpMul`, 4.5 s face Spór delay: level-36 bot with § 3 skills wins 65–71% (was 93–98%), ~210–260 s per win, Kartograf's Planeta face the weak one. Planets 7/8/9 Normalny at level 16: 80/60/63% wins, 0.3–0.4 deaths per run (planet 6: 0); no growth or priority row moved. Endgame extras framed as the Komisja's case 48214 (letters on the ticket form; they repeat from pismo 7), certificates at the board. Look: the 0.9 caption on two lines, the Planeta at 1.7×. Voice pass on all new keys (STORY §8.15 drafts superseded by enemies.json). e2e m2/m3/m5 green at LAST 9 (m3 gained planets 7–9). For S28: the planet-9 boss and its ODPOWIEDZIANO stamp under the top HUD; the "aktualizacja dostępna" plate over the Konsultant face bubble in landscape (seen in shots-fin, the builder could not reproduce it); the Konsultant comment bubble at the top edge with reply cards up; the board's certificates block and the three-sentence case lead at phone width not shot-checked.

- S28 partial (ui-polish, world-polish, audio-polish, integrator, voice): ui: text floor 11 px, 44 px tap targets (Potw./Tunel/Pauza, Pomiń, Zamknij, link buttons), landscape footnote box below the play area, desk scroll, update plate off the header/bubbles, item deltas/slot badge/Argument meter/Ostateczny in ink, Spór card without the orange outline, paczkomat Odbierz, final slip clear of pads, pause line "Muzyka na czekanie, utwór nr N" (`currentHoldTrack()`); world: Zderzenie stamp at the roll's end, stamp queue 400 ms (sound waits too, audio/stampGap.ts), `hero.levelUp` pays the plan xp factor, Ankieta stars fill with lost racja + new paper feed + caption steps below the survey row, BIURO second-office props (reshuffles biuro pages on planets 3/4/9), archiwum reels, zebra, timetable, carts, Numerek numerals, Triangulacja counts for Trzeci punkt (text updated), larger Konsultant/Kartograf props and moons, crater rim, steam, Pętlowiec copies fanned (3 snapshot entries), large blots fade, REKLAMA 6.8 units, shot-heroes frames for skills 6–10 and ultimates; audio: miss/offTopic/gwiazdki/elite named/slain sounds, stereo pan by camera. **Left for S28b** (reports/S28-builder-world-polish.md NOT DONE): Wizualizacja + ODPOWIEDZIANO under the top HUD, HIPOTEZA vs fence, bubbles vs HUD/footnote and each other, struck bodies at the desk, all landscape items (clause header top centre, pads over corner exits/gates, props under Potw./Tunel, wyżyna props, margines caption, pad-label halo), Odwirowanie knockback, cookie banner paper, simpler Wygenerowane, centrum floor, clerk label in base, drawn plate labels < 11 px (REKLAMA ~9 px in a slot), Koniec kolejki line, cast-drawing cap, phase-3 Anomalia; portrait Spór strip still covers a boss when no clear stand exists; archiwum reels and biuro-4 props not yet seen in a frame.

- S28b partial (builder world-polish-2, reports/S28b-builder-world-polish-2.md, shots-world-polish-2/): the Wizualizacja clamped below the landscape HUD (bosses.ts); wider boss-name halo; landscape clause header between the HUD and the note row; `render/plates.ts` sizes plate type for 11 css px and cuts the plate to the word (stop, kiosk, permission, item-number, REKLAMA); Odwirowanie throws the dragged enemy on release (contract snapshot: that enemy's x/y only); cast drawings capped at 6; Spór strip fades over a boss it cannot clear (portrait, unit-tested, no frame); shot script reaches archiwum shelving (p6 pg4–6) and biuro p4 pg4 props. Lead's look: in landscape p9 the boss figure overprints the centred clause header text; stop/kiosk plates still render ~8 px; REFERENT label cut by the footnote box. **Left for S28c:** props under Potw./Tunel (needs a keep-clear zone in world/pages.ts; shifts every seed's layout), pads vs corner exits, wyżyna props, margines caption, bubbles vs HUD/footnote/each other, struck bodies at the desk, cookie banner, simpler Wygenerowane, centrum floor, Koniec kolejki line, phase-3 Anomalia, clerk label z-order in the base, HIPOTEZA vs fence (not reproduced), header vs world entities in landscape, plate sizes in frame.

- S28c done (builder world-polish-3, reports/S28c-builder-world-polish-3.md, shots-world-polish-3/): props fade to 0.3 under the pads and notes (`propYield`; no seed shift, world/pages.ts untouched); the landscape camera lets the page slide out from under the pad column so corner exits come clear; the p9 clause header fades while a figure stands over it (`headerYield`); plates read 11 px (a CSS `font-size` override on `.t-plate` was the cause), REKLAMA readable in a 60 px slot; the base clerk label above the hero, clear of the footnote box; bubbles keep off the HUD then the hero; margines note clear of pads/notes/HUD and struck figures not lingering into the next stage (code only, no frame); simpler Wygenerowane; floor marks on centrum and wyżyna. Not reproduced or no defect found: HIPOTEZA vs fence, Koniec kolejki line, cookie banner, wyżyna props; phase-3 Anomalia inspected, not redrawn. Still open: the Spór strip covers the boss in landscape (ui/spor); no frame of a live pickup plate on the ground. S28 closed.

- S29 done (reports/S29-builder-desktop.md, reports/S29-builder-feedback-bucket.md, shots-desktop/): desktop controls (DESIGN §2): WASD/arrows steer, 1–3 pads, 4 the ultimate, Esc pause/close, I Załączniki, T Tunel, F Potw., setting Celowanie Auto/Mysz (shown once a keyboard or fine pointer is seen; Mysz aims a held pad key at the cursor, fires on release), key numerals on the pads once a keyboard is seen (src/ui/keys.ts). Left-handed numerals done in CSS, no frame. The Konsultant's 15–38% bot stalls were the balance bot's, not the game's (two-angle escape probe looping at prop rows, an unreachable teczka chased forever, idling on the exitless boss page); scripts/balance-report.mjs fixed, `BAL_TRACE=2|3` added. Planet 4 Normalny level 14: Konsultant 85% → 100% wins, 15% → 0% stalls; all five 95–100%. Planet 6 still shows 3/50 prop-row stalls on other heroes (bot pathing, left). No game numbers moved.

## Quality pass 2026-11-30
- Q1 fixes (reports/Q1-tester.md, reports/Q1-builder-fix.md): a boss kill is always filed (the tunnel, Zakończ, Wyjdź and a stop post no longer bookmark a won run); a side-ticket permission or potwierdzenie and the Konfiguracja/update picks made in the base while a run is held survive the return; a finale bookmark from before the case was reopened is dropped and the final footnote prints only when the case really closed; unequipping a racja item no longer heals on re-equip; base parcels wait two full runs at the base; finale drops are at the last planet's item level; Serwis works per run and for skill projectiles/rolls/copies, not auto-attacks; a second Reklamacja on a line keeps numbers exact; ticket numbers keep rising past 40 filed tickets; Opóźnienie no longer burns a held potwierdzenie; the closing stamp clears the desk drawing and label. Open: Q1-60 residual (a view band with no room clear of the desk takes the least-covering spot; `it.fails` kept in src/render/stampPlace.q1.test.ts).
- LA done (reports/LA-builder-*.md, reports/LA-integrator.md): the heroes are redrawn denser and easier to tell apart (spectacled clerk with a headset and phone cord, surveyor in a hat with a pole and theodolite, ribbed diving suit), with even pens and new colours. Devices are taller with arms and tools, notices read as ink slips with mouths, Wygenerowane keep a whole outline, bosses are larger with a ground line and a name plate, elites have pennants or seals. The page is a printed ticket (tractor holes, margin rule, typed blocks, page number), dried blots sit under the figures, props under a pad are pencilled, and the base huts, town houses, landing ring and square are redrawn. The Wizualizacja walks no higher than 210. Open: 40-enemy frame time regressed (smoke 27 ms under a parallel stream; A/B 18.4 -> 22 ms capped, all from the new enemy geometry and pens, and merging paths did not help; LB must slim device detail and the ghost contour), E13 residual (landscape camera puts the Wizualizacja frame under the HUD when the player stands below it), E14 plate under the feet, E7 elite captions in packs, H8.
- Merge: smoke green again, the S15 leg read the closing notes at the stamp while 67a743d staggers them on the run clock (final note at 1.8 s), so it now advances 1.9 s first; 40-enemy frame 26.04 ms avg, 50.0 ms p95 (task 10.85 ms, script 2.60).
- LEVEL done (reports/LEVEL-*.md): run pages are now small levels, 2400x3000 (was 1200x1600) with 4-6 rooms or yards on a winding route, doorways, 1-2 dead-end side rooms holding the teczki, seals and elites, a quiet entrance and packs of 4-7 that wake together; the exit is out of sight of the entrance, a small page plan in the HUD shows the visited rooms and the exit corner, and in landscape a top-corner exit comes out from under the HUD. The boss page stays the old sheet. Commons give x0.6 xp and x0.65 drop and star chance on these pages; enemies farther than 900 sleep, figures and props off view are hidden. Page generation 2-3 ms (createRun ~9 ms for 5 pages); npm test 167-192 s on 2 cores; 40-enemy frame 24.96 ms avg, task 11.51 ms (script 2.88; before 26.04 / 10.85 / 2.60). Open: e2e:m1-m5 need a re-run and likely leg updates for the big pages; `npm run balance` to tune LEVEL_DENSITY/LEVEL_XP_MUL/LEVEL_DROP_MUL against the 2-3 min page and +-10 point targets (slips stay per kill: ~2.8 per page); walls on a generic page read as blot rows; the plan's visited hatch is light.

**Next pickup:** S30 (release prep) needs the player's go; nothing else in PRODUCTION.md is open. Open player questions: Akt II/III difficulty (Needs the player); whether the desktop key map suits. The /automode loop stays off until the player asks.
- LEVEL balance (reports/B-level.md): bot with grid pathing on pages of zones, same bot on 1c182b2; planet 1 Normalny 30 tickets before/as built/tuned: win 70/57/73%, page 81/221/192 s, won ticket ~5/~13/10-14 min, deaths 0.6/1.0/0.8, end level 5.8/5.6/6.6, drops 8.9/9.0/11.0, stars 153/160/178; final LEVEL_DENSITY 1.7, LEVEL_XP_MUL 0.75, LEVEL_DROP_MUL 0.8 (packs unchanged). Open: planets 4/7 tickets 18-20 min with drops +83-93% (needs a per-planet scale or fewer pages; not a level.ts number today); smoke leg 6m (scripts/smoke-level.mjs) covers one page played through and an old bookmark.

## Known limits
- Smoke leg 6e zeroes skill cooldowns between casts; a 40 s test-hook advance paused the run at ~34 s game time (likely the deferred update form; not investigated).
- iOS ignores orientation locks; the setting only picks the layout there.
- Service worker: after a deploy, reload once (installed app: close and reopen).
- Headless Chromium frame time is at the vsync floor with 40 enemies; phones unmeasured.
