# S2 game improvements: twenty briefs (2026-11-30)

By reading only (code, DESIGN §1, §2, §5, §8, §9, STATUS feedback). Nothing was run or changed;
nothing here is in DESIGN or STATUS yet (this stream may write two report files only). An
accepted brief must be moved by the lead into DESIGN (the rule) and STATUS (the slice order)
before a builder starts. Polish in quotes is a working label; the voice editor writes the text.

The player in mind: phone, landscape, joystick; first five minutes, first death, first boss,
tenth hour. Benchmark for every item: did a Diablo game have it. Where the answer is "not quite",
the brief says so.

Not duplicated: the L-plan batches (LA/LB/LC: figures, bubbles off figures, R10 hit feedback on
enemies, sheets, HUD typography, ground plates, pad glyph redraw) and the Q2 defect list. Where a
brief touches a file an L batch owns, it says "after LBn" and is additive.

Suggested slices (all M7 Polish, disjoint owners): **G1 `reading-the-fight`** (ranks 1, 5, 7, 11,
17), **G2 `first-ticket`** (2, 6, 9, 12), **G3 `finding-things`** (3, 4, 10, 13, 16, 19),
**G4 `after-the-case`** (8, 14, 18, 20), rank 15 with G1 if the player wants it.

| rank | id | title | group | size |
|---|---|---|---|---|
| 1 | C1 | The type of a claim and of a pad is written down | clarity | M |
| 2 | O1 | The on-ramp teaches the rebuttal before it happens, and the pads, the stamp pad, the exit | onboarding | S |
| 3 | F3 | Gwiazdki come to the hand | feel | S |
| 4 | C2 | An odsyłacz to the exit and to what is left | clarity | M |
| 5 | F2 | The hero visibly takes a blow | feel | S |
| 6 | O2 | The on-ramp is remembered per file, step by step | onboarding | S |
| 7 | F5 | Low racja is on the paper, not only in the sound | feel | S |
| 8 | E1 | Priorities above Krytyczny after the case | endgame | M |
| 9 | O3 | The first death of each kind is explained once | onboarding | S |
| 10 | C3 | A ground card says whether it is better, according to the declaration | clarity | S–M |
| 11 | F1 | Hit-stop belongs to the game, not to the sound | feel | S |
| 12 | O4 | The first base: the desk opens the exit | onboarding | M |
| 13 | C5 | The clause in force has a field in the HUD | clarity | S |
| 14 | E3 | Pisma z rejestru: targets on the board after the case | endgame | M |
| 15 | F4 | A tally of remarks on the subject | feel | M |
| 16 | F6 | The boss is put on the agenda | feel | M |
| 17 | F7 | A pad that refuses says so | feel | S |
| 18 | E2 | Certificates that hand something over | endgame | S |
| 19 | C4 | The death form names the cause | clarity | S |
| 20 | E4 | Termin rozpatrzenia: a personal record per planet and priority | endgame | S–M |

---

## Feel

### Rank 3 — F3. Gwiazdki come to the hand
- **Problem:** every pickup must be walked over to within 6 units of touching
  (`systems/pickups.ts:6-14`, `REACH = 6`). With a thumb on a joystick, a kill's scatter of
  gwiazdki means three or four small corrections after every fight; in a crowd the player gives
  up on them. Diablo 3 gave gold a pickup radius for exactly this.
- **Change:** in `collectPickups`, a gwiazdki pickup (not items, permissions, parcels, the
  appeal form) within `STAR_REACH = 90` units of the hero moves toward him at 520 units/s and is
  taken on contact as now. No rng, no new entity: the pickup's `x, y` change in the step, the
  view sync moves its `<g>`. Suspended heroes attract nothing (they cannot take loot,
  DESIGN 9.1). The number lives in `src/balance/` so a set or a stat can widen it later.
- **Owned:** `src/systems/pickups.ts`, a constant in `src/balance/`. **Shared (additive):** none.
- **i18n:** none. **Risk:** low; the law that answers `pickup:taken` (`world/laws.ts:478`) fires
  as before, only sooner. Seeds stay reproducible (pure function of positions).
- **Verify:** unit test: a star at 80 units is taken within 0.3 s of steps without the hero
  moving; an item at 80 units is not; a suspended hero attracts nothing.

### Rank 5 — F2. The hero visibly takes a blow
- **Problem:** a hit on the player is a blot at the spot, a sound and the Racja line shortening
  (`render/bindings.ts:117`, `audio/bindings.ts:195-198`). The figure itself does nothing. On a
  phone the eye is on the crowd, not on the HUD corner, so racja goes unseen until the low hiss.
- **Change:** on `player:hit` the hero's figure is knocked 4 units away from the blow and settles
  in 90 ms (transform-only pose on the inner body group, the way `attackFx` poses an attack; no
  camera movement, no screen shake). On a crit the proofreader's deletion mark (a small red loop,
  one path) is drawn over the figure for 300 ms. The Racja field's lost segment (`.racja .lost`
  already exists) is held visible for 400 ms before it is rubbed out, so the loss can be read.
- **Owned:** new `src/render/hurtFx.ts`; `src/ui/hud.ts` lost-segment hold (after LB3).
  **Shared:** `render/bindings.ts` one `bindHurtFx(bus, views)` line.
- **i18n:** none. **Risk:** low; must not fight the attack pose (apply on a wrapper group or add
  to the pose offsets). Red stays the one accent.
- **Verify:** shot of a forced crit on the player at t+60 ms; unit test of the offset curve
  (0 → 4 → 0, never more than 4).

### Rank 7 — F5. Low racja is on the paper, not only in the sound
- **Problem:** below 30 % racja only the hurt sound changes (`audio/bindings.ts:31, 196`). I found
  no visual state in `ui/hud.ts` or `style.css`. Phones in bed are often muted. Diablo's red orb
  edge is the benchmark.
- **Change:** `hud.update` sets `.racja.low` when `hp / hpMax < LOW_RACJA` (cached, one class
  flip). CSS: the value is typed in the red accent and the field label gets a hand-drawn red
  underline (a static path, no pulse). While low and at least one potwierdzenie is held, the
  Potw. note's circle is drawn in red too (the form telling you which attachment to file). Move
  `LOW_RACJA` to `combat/` so sound and form read one number.
- **Owned:** `src/ui/hud.ts`, HUD and potw CSS (after LB3, which owns the HUD's typography).
  **Shared:** `audio/bindings.ts` import path of the constant.
- **i18n:** none. **Risk:** low; `low` must be added to `PAINT_ONLY` in `ui/keepOut.ts:12` or
  every flip re-measures the layout.
- **Verify:** `hud.test.ts`: class on at 29 %, off at 31 %; one shot day and night edition.

### Rank 11 — F1. Hit-stop belongs to the game, not to the sound
- **Problem:** the 40 ms freeze on crits and kills is requested from inside the audio bindings
  (`audio/bindings.ts:152, 161`), wrapped in a guard that goes silent after 20 audio exceptions
  (`:66-75`). A browser with broken Web Audio loses the hit-stop with the sound; and every kill
  gets the same 40 ms as a boss falling, with a 90 ms rest (`core/loop.ts:63-66`) that makes
  swarm kills stutter unevenly.
- **Change:** new `src/systems/hitStop.ts`: `bindHitStop(bus, freeze)` listening to `enemy:hit`
  (crit: 40 ms), `enemy:died` (common: 24, elite: 40, boss: 40), `player:hit` crit (30). Remove
  the two `deps.freeze` calls and the `freeze` dep from audio. A setting is not needed. DESIGN
  14.1 ("40 ms on crits and kills") gets the three numbers.
- **Owned:** `src/systems/hitStop.ts` (+ test). **Shared:** `audio/bindings.ts` (two lines out),
  `main.ts:672` (wire).
- **i18n:** none. **Risk:** low; `audio/bindings.test.ts` asserts on `freeze` today and must
  move with it. Coordinate with LB1 (R10 hit feedback) so both do not tune the same beat.
- **Verify:** unit test with a fake bus: the requested ms per event; smoke unchanged.

### Rank 15 — F4. A tally of remarks on the subject
- **Problem:** the rebuttal is the game's own verb (DESIGN 5.2), but its reward is the same crit
  every time; there is nothing to keep going. Diablo 3's massacre counter is the benchmark for a
  streak that costs nothing to read.
- **Change:** consecutive rebuttals without a "nie na temat" hit in between are tallied as the
  clerk's five-bar gate marks in the margin beside the hero (one path per bar, drawn in; the
  fifth strikes the four). The tally is rubbed out 4 s after the last rebuttal or at the first
  off-topic hit. At 5, 10, 20 a small stamp ("NA TEMAT ×5"). Feedback only by default (see
  question 2 for a reputacja bonus).
- **Owned:** new `src/render/tally.ts`, new `src/combat/streak.ts` (pure counter, tested).
  **Shared:** `render/bindings.ts` one bind line; `heroBox`/keep-out so it never sits under a pad.
- **i18n:** `ui` (stamp text). **Risk:** medium for clutter: LB1 is clearing the space around
  the hero; build after LB1 and let the look reviewer judge one crowded shot.
- **Verify:** unit test of the counter (reset on `enemy:offTopic`, on 4 s); shot at tally 7.

### Rank 16 — F6. The boss is put on the agenda
- **Problem:** there is no boss arrival: the bus has `boss:phase` and `boss:died` only
  (`core/events.ts:95-97`); the last page starts like any other and the fight begins mid-step.
  Every Diablo boss has a beat before the first blow.
- **Change:** new event `boss:entered { id, family, x, y, name }` emitted when the boss page is
  entered. On it: the boss figure is drawn in over 900 ms instead of the usual time; enemies and
  the boss hold for 1.2 s (`rt` hold flag, the player may walk); a stamp with the form's routing
  line ("PRZEKAZANO DO ROZPATRZENIA", voice editor) lands in the free view; the `bossPhase`
  sound plays once. Skippable in the sense that nothing blocks input and the hold ends at the
  player's first attack.
- **Owned:** `src/enemies/bosses.ts` (hold + emit), boss part of `enemyFigures.ts` draw-in time
  (after LA2). **Shared (additive):** `core/events.ts`, `audio/bindings.ts` one listener,
  `world/pageTurn.ts` call site.
- **i18n:** `enemies` or `ui` (one stamp). **Risk:** medium: the hold must not apply in the
  finale's body swaps (Q2-306 area) and must be the same on every seed (time-based, no rng).
- **Verify:** unit test: no boss damage before 1.2 s or the first player attack; smoke boss leg;
  one shot at t+0.5 s.

### Rank 17 — F7. A pad that refuses says so
- **Problem:** a press on a cooling pad, on a silenced hero or on the stamp pad below a full
  meter casts nothing (`ui/pads.ts:157-172, 196-201`; Q2-403 is about the same silent press). I
  found the paint-only class `pressed` and no refusal mark or sound: on glass, with no key
  travel, the player cannot tell a missed tap from a refused one. Builder: confirm first.
- **Change:** a refused press draws one short strike across the pad's word (red, 120 ms, the
  existing strike style) and plays `crumple` at gain 0.35. The reason is not explained (the ring
  and the cushion already show it). At most one mark per 250 ms.
- **Owned:** `src/ui/pads.ts` (after LC2's glyph work), pad CSS. **Shared:** `audio/bindings.ts`
  one listener on a new `pad:refused { slot }` event (additive in `core/events.ts`).
- **i18n:** none. **Risk:** low; must not count as noise for the Nie przeszkadzać clause (ties
  in with the Q2-403 fix: a refused press is not a cast).
- **Verify:** `pads.test.ts`: event emitted on a cooling press, not on a cast; shot of the mark.

## Onboarding

### Rank 2 — O1. The on-ramp teaches the rebuttal before it happens, and the pads, the stamp pad, the exit
- **Problem:** the five notes are walk, attack, rebut, update, potwierdzenie
  (`narration/onramp.ts:10`). The rebut note is said on `enemy:rebutted` (`:51`), i.e. after the
  player has already done it by accident, and it cannot say what he did. Nothing mentions the
  three pads, the stamp pad filling, or that a page ends at a folded corner. A player who only
  holds the stick can finish the first page without learning the game has skills.
- **Change:** (a) say `rebut` when the first claim bubble has been on screen for 2 s
  (`bubbleShown`), before any hit; add `offTopic` on the first `enemy:offTopic`. (b) New steps:
  `pads` (12 s into the first fight with no `skill:cast`), `ultimate` (first frame the meter is
  full), `exit` (first page with no enemy in 600 units for 5 s and the exit not yet seen),
  `elite` (first `elite:named`). Each one footnote, never wrong, said once, as now. Cap: one
  on-ramp note per 6 s so they never stack on the slip.
- **Owned:** `src/narration/onramp.ts` (+ test). **Shared:** `main.ts` deps (`bubbleShown`
  reader, meter reader).
- **i18n:** `narration` (six notes; with C1 the rebut note can name the type marks).
- **Risk:** low; more notes on the first ticket compete with the Asystent's own (the cap handles
  it). **Verify:** unit tests per trigger with a fake bus; smoke first-ticket leg reads the slip.

### Rank 6 — O2. The on-ramp is remembered per file, step by step
- **Problem:** `said` is a `Set` in memory (`onramp.ts:34`) and the whole on-ramp is gated on
  "the file has no Historia entry" (`:39, 56`). A reload on the first ticket repeats every note;
  a first ticket that ends early (most first deaths are a Zgłoszenie one time in three) creates a
  Historia entry and the remaining lessons (update, potwierdzenie, and everything O1 adds) are
  never given.
- **Change:** store the said steps on the character (`onramp?: string[]`, optional, kept by
  `migrate` like the optional settings fields). Each step is gated by its own flag; the
  `firstTicket()` gate goes. A character above level 5 with no field is treated as having heard
  everything (old saves stay quiet).
- **Owned:** `src/narration/onramp.ts`. **Shared (additive):** `save/` schema (optional field, no
  version bump if `migrate` tolerates it; builder to confirm), `main.ts` deps.
- **i18n:** none. **Risk:** low; one more save field.
- **Verify:** unit test: said → saved → new bind does not repeat; an old save at level 12 hears
  nothing.

### Rank 9 — O3. The first death of each kind is explained once
- **Problem:** death is one of three outcomes at random (`death/outcomes.ts:27-29`). The slip for
  Pętla and Zawieszenie is in voice and does not state the rule; the Asystent's `death` note
  (`asystent.ts:188`) is one of the notes that may be confidently wrong. The first Zawieszenie in
  particular leaves a player unable to pick anything up with no stated way out ("the next elite
  drops the appeal form", DESIGN 9.1).
- **Change:** three on-ramp steps (`deathPetla`, `deathZawieszenie`, `deathZgloszenie`), each a
  plain, never-wrong footnote printed after the slip is closed (the Zgłoszenie one on the base
  page it returns to), once per file (O2's storage). While suspended, the ZAWIESZONO HUD stamp
  gets a second typed line naming the remedy; it stays until the appeal is filed.
- **Owned:** `src/narration/onramp.ts`, `src/ui/deathForms.ts` (stamp line; after LB3 B6).
  **Shared:** none beyond O2.
- **i18n:** `narration`, `forms`. **Risk:** low. Order after O2.
- **Verify:** unit test with `forceOutcome` for each kind; one shot of the stamp with two lines.

### Rank 12 — O4. The first base: the desk opens the exit
- **Problem:** the player's own fifth-round feedback: no main ticket could be taken and the exit
  stayed locked; and "side tickets from the board still do not open the exit by design: the exit
  note names the desk" (STATUS). The base has several stations and the on-ramp says nothing
  there (`onramp.ts:58`: run phase only). A new player's first minute is a room of furniture.
- **Change:** on the first base page of a new file: one arrival footnote naming the desk, and a
  proofreader's arrow (one hand-drawn red path with a head, in `#fx`) from beside the hero toward
  the desk, redrawn when he has moved 120 units, gone for good when the first main ticket is
  taken. After the ticket: the same arrow toward the exit until it is walked through. No modal,
  no highlight box.
- **Owned:** new `src/render/pointer.ts` (shared with C2), `src/narration/onramp.ts` base steps.
  **Shared:** `game.ts` render (one `pointer.frame(s)` call).
- **i18n:** `narration`. **Risk:** medium: one more red mark on the base page; LB3 is re-laying
  that page (B1, B4), so build after it.
- **Verify:** smoke: new file → arrow present → ticket taken → arrow targets the exit → gone in
  the run; one base shot.

## Clarity

### Rank 1 — C1. The type of a claim and of a pad is written down
- **Problem:** the central rule is "a hit whose type matches the claim's type is a rebuttal … so
  matching is a choice of which button to press" (DESIGN 5.2). Reading the bubble code and the
  pads I found no mark of the type on either: `enemyFigures.ts` builds the bubble from
  `claim.textKey` only, and `ui/pads.ts` / `heroes/*/pads.ts` draw a word and a glyph. The player
  must infer the type from the sentence and remember each skill's type from the Karta. That makes
  the rebuttal luck, and luck is what O1's note then has to describe. (Builder: confirm with one
  shot before starting; if a mark exists that I missed, this brief shrinks to "make it larger".)
- **Change:** one typed siglum per type, the way a form marks a category: `(m)`, `(r)`, `(e)` in
  Space Mono, in a small hand-drawn box. On the claim bubble: at the tail corner, part of the
  bubble group (it fades and moves with it). On each pad: on the rim, top-left; the auto-attack's
  type on the HUD's Argument field. When the nearest speaking enemy's claim type equals a pad's
  type, that pad's siglum box is drawn in the red accent (red as selection state, per LB2's B2
  rule). One shared module so the three places draw the same mark.
- **Owned:** new `src/render/typeMark.ts` (+ test for the match rule, pure). **Shared
  (additive):** `enemyFigures.ts bubbleOf` (after LA2/LB1), `ui/pads.ts drawPad` (after LC2),
  `ui/hud.ts` (after LB3).
- **i18n:** `ui` (three sigla + three footnote-tooltips naming the types).
- **Risk:** medium: three more small marks on a phone screen. Sigla must reach 11 css px
  (`readableUnits`). If the look reviewer finds letters too quiet, the fallback is three
  proofreader's marks (a wrench stroke, a paragraph sign, a question mark), drawn as paths.
- **Verify:** unit test: pad highlighted iff types match; shots: a fight in portrait and
  landscape, pads at rest and with a match.

### Rank 4 — C2. An odsyłacz to the exit and to what is left
- **Problem:** the exit is not drawn until the hero is within sight of it
  (`render/exitReveal.ts`, `world/pages.ts:544-547`), on a 1200 x 1600 page seen through a
  390-wide window. There is no map and no pointer; a cleared page is a search. Diablo answers
  this with the automap. A map does not fit a printed page; a cross-reference does.
- **Change:** when no enemy has been in the view for 5 s, a printer's reference mark is drawn at
  the edge of the free view (`freeViewRect`, off `keepOutBlocks`): a small hand "☞"-style path
  pointing along the bearing to (a) the nearest living enemy if the page still needs kills,
  else (b) the exit, even unseen. It is rubbed out the moment a target is in view. The Kartograf
  (who sees the exit at once) gets the mark immediately; that keeps his quirk a real advantage
  (distance typed beside it for him only).
- **Owned:** `src/render/pointer.ts` (shared with O4), pure `world/pointerTarget.ts` (+ test).
  **Shared:** `game.ts` render.
- **i18n:** none (a mark), or `ui` if the look reviewer wants "zob." beside it.
- **Risk:** medium: must not point at a gated exit before the gate opens (read `world/gate.ts`),
  nor during a boss fight.
- **Verify:** unit tests of the target choice; smoke: clear a page, stand still, mark appears and
  its bearing is within 10° of the exit.

### Rank 10 — C3. A ground card says whether it is better, according to the declaration
- **Problem:** "kill, loot, compare, equip" (pillar 1). The comparison exists only inside the
  Załączniki sheet (`ui/inventory.ts:152-171`). In a run every drop means pause, open, find,
  read. Diablo 3 and 4 put a green arrow on the ground label.
- **Change:** when a pickup card is drawn, compare the item's **declared** stat sum for its slot
  with the worn item's (the same rows `compareTable` reads). Better: a clerk's tick drawn on the
  card's corner; worse: nothing. The tick is honest about what it knows: its footnote-tooltip
  reads "wg deklaracji producenta" and it is computed from `claimed`, not `actual`, so the
  vendor-lie and audit systems keep their point (pillar 2: the convenience is also absurd).
- **Owned:** pure `src/items/better.ts` (+ test); `src/render/pickupCard.ts` (after LC2, which
  owns the ground plates). **Shared:** none.
- **i18n:** `items` (one tooltip). **Risk:** low; a set piece or a unique should never be marked
  worse (no mark is the neutral state, so this holds).
- **Verify:** unit tests of `better()`; one shot with a ticked and an unticked card.

### Rank 13 — C5. The clause in force has a field in the HUD
- **Problem:** a ticket's clause changes the rules of the whole run (bot hours: nobody deals
  damage, `systems/step.ts:51`), but it is printed once in the page header, which fades under
  figures and scrolls away (`render/headerYield.ts`). The HUD's fields are racja, reputacja,
  gwiazdki, strona, argument (`ui/hud.ts:215-236`): the rule being played under is not on the
  form. Diablo 3/4 keep the active rift/dungeon affixes one tap away.
- **Change:** a sixth field "Klauzula" with the clause's short name; while the clause is acting
  right now (the `law:trigger` window, `s.law.botTime`) the value is underlined in red. A tap
  reprints the clause's footnote. In the base the field is blank ("nie dotyczy").
- **Owned:** `src/ui/hud.ts` + CSS (after LB3). **Shared:** none.
- **i18n:** `ui` (label), `laws` (a short name per clause, if not present).
- **Risk:** low–medium: the HUD is tight in landscape; LB3 decides the row. The field's size
  change re-measures the keep-out once (ResizeObserver), which is fine.
- **Verify:** `hud.test.ts`; shots portrait + landscape with the longest clause name.

### Rank 19 — C4. The death form names the cause
- **Problem:** the Zgłoszenie form states the kill count and nothing else
  (`ui/deathForms.ts:101-104`); the slips state the outcome. The player learns nothing for the
  next ticket. Benchmark honesty: Diablo 2–4 have no death recap, so this is below the line; it
  is here because it costs one typed field on a form that already exists.
- **Change:** keep the last blow on the run state (`lastBlow: { family, tier, type, amount }`,
  written in `applyDamage`'s player branch). The form and the slips get one line, "Przyczyna:",
  with the enemy's generated name and the damage type's siglum (C1). 1 time in 8 the Asystent
  names the wrong enemy and corrects it in Historia (the rule of DESIGN 9.3, reused).
- **Owned:** `src/ui/deathForms.ts` (after LB3 B6). **Shared (additive):** `systems/combat.ts`
  (one assignment; after the F1 fix batch has left the file), `world/run.ts` state field.
- **i18n:** `forms`. **Risk:** low. **Verify:** unit test: field set by the killing blow; shot.

## Endgame

### Rank 8 — E1. Priorities above Krytyczny after the case
- **Problem:** the ladder ends at Krytyczny, unlocked at level 18 (`world/campaign.ts:66-69`,
  `balance/campaign.ts:8-13`), and the level cap is 40. After the case is closed the player has
  extras and free travel (`campaign.ts:521-527`) at a difficulty he out-levels within a few
  hours. Diablo's answer since D3 is a numbered ladder (Torment, Greater Rift level).
- **Change:** after `caseClosed`, the ticket form offers "Krytyczny, eskalacja n" (n = 1..20).
  Each step multiplies enemy racja and damage over Krytyczny by a fixed growth (start: 1.15 and
  1.10 per step, in `balance/campaign.ts`); stars and reputacja grow with it; item level stays at
  the cap, the chance of set pieces and uniques grows. Step n+1 opens when an extra at step n is
  closed; the highest step is kept per character and printed on the Karta osobowa.
- **Owned:** `src/world/campaign.ts` (priority section), `src/balance/campaign.ts`,
  `src/ui/ticket.ts` + `ticketModel.ts`. **Shared (additive):** save (one optional number),
  `items/` drop-rate reader.
- **i18n:** `planets` (the priority's name with a number; plural-safe). 
- **Risk:** medium: balance (run `npm run balance` at steps 1, 5, 10 before release); the
  `PriorityId` union is used widely, so model the step as a separate field of `TicketPlan`
  (`escalation?: number`), not as new ids.
- **Verify:** unit tests of unlock and scaling; the balance report at three steps.
- **BLOCKING FOR THE PLAYER** (question 1).

### Rank 14 — E3. Pisma z rejestru: targets on the board after the case
- **Problem:** a zgłoszenie dodatkowe is a random planet with a random clause
  (`campaign.ts:514-518`) and no aim beyond closing it; the hand-written side tickets are finite
  (Q2-205 found them returning by accident). The tenth hour has nothing to choose between.
  Diablo 3's bounties are the benchmark: five named tasks, a cache at the end.
- **Change:** after the case the board lists three generated letters, seeded from the extras
  count so they are the same until one is done: "close planet P under clause K", "strike the
  named elite of family F at priority ≥ X" (the register of named elites exists: `elite:named`,
  `elite:slain`), "close a ticket without filing a potwierdzenie". Each pays a parcel at the
  Paczkomat with a set piece of the player's worn set or a unique not yet owned. Three done →
  three new.
- **Owned:** `src/world/quests.ts` (generated kind, additive; after the F3 `tickets-and-save`
  fix batch), `src/ui/board.ts`. **Shared:** `ui/paczkomat.ts` parcel kind.
- **i18n:** `quests` (three templates, grammar-aware names through `items/grammar.ts`).
- **Risk:** medium: quest state in the save; reward inflation (cap one parcel per letter).
- **Verify:** unit tests: same seed → same three letters; completion rules; an e2e leg.

### Rank 18 — E2. Certificates that hand something over
- **Problem:** the pisma certificates are lines on the board at 1, 10 and 25 extras
  (`world/certificates.ts:20, 37-39`) and the list ends there; nothing is handed over. After 25
  the counter means nothing.
- **Change:** tiers 1, 10, 25, 50, 100. Each certificate arrives as a parcel (Paczkomat) with a
  fixed attachment: 10 → a choice of one unique of three; 25 → a second ultimate recipe or its
  stars equivalent if owned; 50 and 100 → a cosmetic line on the Karta osobowa ("Zasłużony
  wnioskodawca", voice editor) plus stars. The certificate itself keeps its sober wording.
- **Owned:** `src/world/certificates.ts`, parcel creation site. **Shared:** `ui/paczkomat.ts`.
- **i18n:** `screens` (two certificates), `items`/`ui` for the parcel note.
- **Risk:** low; old saves at 25+ extras must receive the parcels once (derive from a
  `certsPaid` list, not from the counter crossing).
- **Verify:** unit test: extras 9 → 10 creates one parcel, reload does not create a second.

### Rank 20 — E4. Termin rozpatrzenia: a personal record per planet and priority
- **Problem:** Historia lists tickets, but no ticket is comparable with another; a player who
  has every item has nothing to beat. Diablo's Greater Rift timer is the benchmark, without the
  server.
- **Change:** store per character, planet and priority the shortest closing time (the run clock
  `s.time` already counts only running steps) and the fewest deaths. The ticket form prints
  "Termin: mm:ss" for the chosen planet and priority; closing under it lands a stamp "W
  TERMINIE" on the closing form and rewrites the record. No reward: an office deadline is its
  own.
- **Owned:** new `src/world/records.ts` (+ test), `src/ui/ticket.ts` line, the closing card in
  `ui/cards.ts` (after LB3 B10). **Shared (additive):** save.
- **i18n:** `screens`/`forms`. **Risk:** low. With E1 the key includes the escalation step.
- **Verify:** unit tests; e2e: close twice, the second faster, stamp present.

---

## Considered and rejected
- **Screen shake, particles, floating crit text, glow on rare drops:** DESIGN §3 ban list.
- **A minimap:** Diablo has it, but a second drawing of the page on the page breaks the printout
  (pillar 3); C2's reference mark answers the same need.
- **Enemy flinch / knock-back on every hit:** belongs to LB1 (R10 hit feedback); not duplicated.
- **A modal tutorial or a tutorial ticket:** story and teaching go through footnotes, skippable,
  never blocking a fight. O1–O4 stay inside that.
- **Damage numbers on by default:** they exist behind a setting; on a phone they add ten marks
  to a crowded page. Left to the player (question 4).
- **Haptics (`navigator.vibrate`):** not available in iOS Safari; a feel that half the phones
  lack should not carry information.
- **Two clauses on one ticket** (the natural endgame modifier): `world/laws.ts` holds one clause
  per run with pre/post hooks and has open defects (Q2-203); too costly for now. Revisit after E1.
- **Auto-pickup of items, auto-equip:** takes "compare" out of the loop (pillar 1).
- **Daily rewards, leaderboards, seasons:** no server, and not Diablo's single-player loop.
- **A kill-streak reputacja multiplier by default:** see question 2; numbers were calibrated in
  `src/balance/`.

## Questions for the player (parked; the player is away)
1. **BLOCKING FOR THE PLAYER (E1 only):** a numbered ladder above Krytyczny after the case
   (eskalacja 1–20), with item level staying at the cap and only set/unique chance, stars and
   reputacja growing? Recommendation: yes; it is the one Diablo endgame piece the game lacks, and
   it reuses the priority system.
2. F4: should a tally of 5 / 10 / 20 rebuttals pay reputacja (Diablo 3's massacre bonus), or be
   feedback only? Recommendation: feedback only at first; add +5 % / +10 % / +20 % reputacja for
   the next kill only if the tally alone does not change how people play.
3. C1: typed sigla `(m) (r) (e)` or three drawn marks? Recommendation: sigla (they are a form's
   own way of marking a category, and they can be said aloud in a footnote); drawn marks as the
   fallback if the look reviewer finds them too quiet at phone size.
4. Damage numbers: keep off by default? Recommendation: keep off; C1 and F2 carry the
   information the numbers were asked for.
5. F6: may the boss and its page hold for 1.2 s at arrival (the player can still walk)?
   Recommendation: yes; it is the only place the game waits, and the first attack ends it.

## Read, and what I did not verify
Read: `narration/onramp.ts` (whole), `systems/pickups.ts`, `ui/hud.ts update`, `ui/pads.ts`
frame functions, `audio/bindings.ts` combat block, `death/outcomes.ts` exports, `ui/deathForms.ts`
Zgłoszenie part, `world/campaign.ts` priorities and post-case functions, `world/certificates.ts`,
`render/exitReveal.ts`, `core/events.ts` event names, DESIGN §1, §5.1–5.2, §8, §9, STATUS
feedback. Not verified by a screenshot: that no type mark exists (C1), that a refused pad press
leaves no mark (F7), that the slips do not state the rule (O3). Each of those briefs starts with
"confirm with one shot".
