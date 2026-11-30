# S2 fixes, round two (2026-11-30, evening)

Branch `work/quality-read-2026-11-30`, not pushed. Defect list: `reports/S2-Q2-summary.md`.
Gates run by this stream: `npm run typecheck` clean after each batch, `npm run lint:rules` clean,
`npx vitest run` on the touched areas plus every `*.q1/q2.test.ts` (77 files, 701 passed, 5
expected fails: Q1-60, Q2-305, Q2-308, Q2-401, Q2-405). **Not run** (off-limits here): the whole
`npm test`, build, smoke, shots. These are flow changes: stream 1 must run `npm run check` and
`npm run smoke` after merging, and watch the paths listed at the end.

## Status per defect

| id | status | commit | what changed |
|---|---|---|---|
| Q2-303 | fixed | 6a37928 | `systems/combat.ts`: the hero's damage factor is applied before the enemy-side rules, the Anomalia gate caps last. Blows with Kartograf passive 8 / Naleśnik passive 9 can differ by 1 point (rounding) |
| Q2-101 | fixed | 6a37928 | `systems/combat.ts`: once `victoryAt` is set a blow cannot take the player below 1 racja |
| Q2-102 | fixed | 6a37928 | `save/autosave.ts`: a `player:died` that leaves racja <= 0 removes the bookmark at once (Pętla / Zawieszenie keep theirs). Relies on the hero layer's listener running first; commented at both places in `main.ts`. A reload during the form still loses that ticket's Historia line |
| Q2-201 = Q2-301 | fixed | 8a7eed1 | `world/pageTurn.ts`: `enterPage` clears `hero.ring`; Pętla right after a turn does nothing and costs nothing until the page has a sample |
| Q2-203 | fixed | 8a7eed1 | `world/laws.ts`: the update is offered from page `min(2, pageCount-1)`; a 2-page ticket now gets it on its last page |
| Q2-302 | fixed | 8a7eed1 | `world/pageTurn.ts`: a last page whose boss cannot be placed closes as won after 2.8 s (no boss drop, no victory stamp) |
| Q2-100 | fixed, no unit test | 8a7eed1 | `main.ts`: Nowe zgłoszenie draws a fresh seed. The ticket number is still reused |
| Q2-306 | fixed | ecdab3c | kill listeners in `heroes/layer.ts`, `world/laws.ts`, `world/quests.ts`, `narration/asystent.ts` skip retired finale bodies |
| Q2-205 | fixed | ecdab3c | `world/quests.ts`: hand-written `h:` tickets never leave the done log; procedural ids still capped at 24. Save shape unchanged; an id an old save already trimmed is not recovered |
| Q2-310 | fixed | ecdab3c | `heroes/ultimate.ts`: a running ultimate ends with its own definition after a switch in Konfiguracja |
| Q2-307 | fixed | ecdab3c | `heroes/skills.ts`, `ultimate.ts`: no cast while the page turns |
| Q2-206 | fixed | ecdab3c | `world/content.ts`: a folder drop falls back to 75%, 50%, then the folder's own spot when it would land in a prop; no extra rng draw. A walkable sealed pocket is still possible |
| Q2-403 | fixed | ecdab3c | `world/laws.ts`: the noise clause listens to `skill:cast`, not pad presses |
| Q2-312 | fixed | ecdab3c | `world/pageTurn.ts`: Numer sprawy is cleared on page entry |
| Q2-406 | fixed | ecdab3c | `systems/recovery.ts`: no potwierdzenie spent under a modal |
| Q2-422 (code part) | fixed | ecdab3c | `enemies/ai.ts`: unused `serial` argument removed |
| Q2-104 | fixed (balance moves) | d645eb2 | `items/level.ts`, `generate.ts`: set pieces list at x10; bin and buy-out follow the list price, so they rise too. No sell-above-buy loop |
| Q2-105 | fixed | d645eb2 | `economy/sklep.ts`: a kiosk's stock keeps its run seed (optional field, old saves load) |
| Q2-108 | fixed | d645eb2 | `progression/xp.ts`: reputacja zeroed at level 40 |
| Q2-109 | fixed | d645eb2 | `main.ts`: the desk saves the base character before the export sheet opens (not while a run is held) |
| Q2-106 | fixed in part | d645eb2 | `main.ts`: a stop trip over a bookmark draws a fresh seed. The number is still reused and the given-up ticket is not filed |
| Q2-107 | fixed, no unit test | ecdab3c | `heroes/layer.ts`: the note prints the form's own version |
| Q2-402 | fixed | 72a0147 | `input.ts`: Shift / Ctrl apply to a held click at once (listeners added once at boot) |
| Q2-204 | fixed | 72a0147 | `core/loop.ts` |
| Q2-410 | fixed | 72a0147 | `audio/music/scheduler.ts`: after a frame gap the next step is clamped to now; the music shifts by the gap, nothing plays in the past. Not listened to |
| Q2-420 | fixed | 72a0147 | `items/grammar.ts`: complement adjectives go last ("zaświadczenie używane zgodne z regulaminem"); one pinned expectation updated; rng order unchanged |
| Q2-202 | fixed | 67a743d | `systems/step.ts`: the step ends when a sheet or a death opened inside it |
| Story B1 | fixed, unit-tested only | 67a743d | `anomalia/phase3.ts`, `core.ts`, `systems/step.ts`: closing line at once, hero's line at +0.9 s, final footnote at +1.8 s on the run clock; `victoryAt` unchanged |
| Q2-421 | fixed in round one | 766730f | text |

## Needs stream 1 (files this stream may not touch)
| id | what is needed | where |
|---|---|---|
| Q2-103 | base Sklep stock keyed per case file and planet; drop the old record | `src/ui/sklep.ts:65` (patch in S2-Q2-economy.md) |
| Q2-401 | game keys must not fall through to the browser while Ctrl is held; the `it.fails` repro stays in `src/ui/keys.q2.test.ts`. Player question open: Chrome never yields Ctrl+W, so another modifier may be better | `src/ui/keys.ts:157` |
| Q2-404 | blur a pad / HUD button after a mouse click | `src/ui/pads.ts:533`, `ui/hud.ts:47,75`, `ui/pause.ts:35` |
| Q2-422 (comment) | stale "keys 1..3" comment | `src/ui/pads.ts:410-414` |
| Story B1, rest | the "Uwaga wnioskodawcy" label on the hero's line | `src/ui/footnotes.ts` |
| Q1-60 residual | unchanged from Q1 | render |

## Skipped: waits for the player
Q2-305 (Obieg amplifies the rebutting blow), Q2-308 (Odwirowanie drags bosses), Q2-405 (Auto aim +
mouse click in landscape), oddzwaniający paying twice. Repros for 305, 308, 405 stay `it.fails`.
New questions from the fixes: should a ticket whose boss could not be placed close as a win or
should the boss be forced onto the page centre; should the ticket number move on after Zakończ.

## Voice, the two gaps
- `story.json` in full: 18 values (10 lines, four of them plural sets), `reports/S2-voice-story.md`.
- `screens.json` long bodies: 6 lines, `reports/S2-voice-screens.md`.
Both: keys, order and placeholders unchanged; the tests pinning their text were run and are green.
Open term questions for the player: "Rozpatrzono" vs "zamknięto" for a won ticket;
"zgłaszający" vs "wnioskodawca"; P4's name "Przekierowana"; P3 boss Spór 1.

## For stream 1 to watch in smoke after merging
1. Finale end: the three closing lines one after another on the slip, then `run:ended` (B1, Q2-303, Q2-306).
2. Zakończ, then Nowe zgłoszenie: a different ticket (Q2-100); a stop trip over a bookmark (Q2-106).
3. A death form followed by a reload: no Wznów (Q2-102). A blow after the boss fell: no death (Q2-101).
4. Pętla right after a page turn (Q2-201); pads during a page turn (Q2-307).
5. Balance: set-piece prices x10 in Sklep, bin and buy-out (Q2-104); xp no longer paid by finale bodies.
6. Any smoke leg that emitted `skill:1..3` to make noise under Nie przeszkadzać must cast a real skill (Q2-403).
