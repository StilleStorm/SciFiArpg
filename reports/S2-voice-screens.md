# S2 voice pass, round two: screens.json

Scope: every value in `src/i18n/pl/screens.json` that the first pass (reports/S2-voice-pass.md) did not change.
Term decisions from that pass kept: "przeciwnicy", "Urzędnik", "klasa". `_todo` keys and the institution names
were not touched. Most of the long bodies are already on voice, so only lines that were clearly better rewritten
were changed: 6 values.

## Changes (6)

| key | old | new | reason |
|---|---|---|---|
| baza.importBadFile | Plik nie jest archiwum tej gry. Zapis nie został zmieniony. | Plik nie jest archiwum tej gry. Zapisu nie zmieniono. | passive, cut; matches "Archiwum wczytano. Zapis zastąpiono." |
| baza.importNewer | Plik sporządzono w nowszej wersji gry. Zapis nie został zmieniony. | Plik sporządzono w nowszej wersji gry. Zapisu nie zmieniono. | same |
| noBoss | … Strona zostaje zamknięta bez niego. | … Stronę zamyka się bez niego. | impersonal, shorter; stays present tense because the page closes 2.8 s after the note (pageTurn.ts) |
| base.gate.boss | Przejście zablokowano do rozpatrzenia sprawy z udziałem osoby decyzyjnej. … | Przejście zablokowano do czasu rozpatrzenia sprawy z udziałem osoby decyzyjnej. … | parallel with gate.teczka and gate.quest ("do czasu") |
| base.arrival.wioska.0 | Wioska. Z kominów idzie dym, co uznano za wystarczający dowód istnienia mieszkańców. | Wioska. Z kominów idzie dym. Mieszkańców uznano za istniejących. | cut; the joke lands on the verdict, not on "wystarczający dowód"; still starts with "Wioska" (asystent.test.ts) |
| quests.reach.0.text | … i potwierdzić swoją obecność. Obecność potwierdza się obecnością. | … i potwierdzić obecność. Obecność potwierdza się obecnością. | cut "swoją"; the echo is tighter |

## Noted, not changed

- `history.note` "Za utrudnienia nie przepraszamy." and `pause.hold`/`pause.reported` "Prosimy …": the "we" is the
  quoted service formula (same as konsultant.json, laws.json `locked`, story.json), not the Asystent speaking. Kept.
- `victoryStamp` "Rozpatrzono" and `certs.akt1–3` "…rozpatrzono": the first pass changed ui `title.done` because
  "the Komisja never rozpatruje"; the stamp and the certificates still use it (also forms.json `reportUsed`,
  economy.json `done`). Fine for reklamacje and odwołania; for whole tickets decide one verb (zamknięto?) with the stamp's look.
- `loadout.note` "dalsze po osiągnięciu poziomu": `pause.skillsNote` says there are five skills; "dalsze" is
  either ranks or wrong. Mechanic, not voice: check the code before rewording.
- `settings.steeringNote`, `base.arrival.miasteczko.2`, `history.rewrites`, `quests.deliver.1.text` use "zgłaszający";
  ticket/case texts use "wnioskodawca" (D2, open).
- `npc.referent.name` "Referent ds. Ogólnych" stays a named NPC while the station plate says "Urzędnik" (first pass);
  consistent only if the Referent is one possible Urzędnik.
- Shop naming still split: station "Kiosk", `plate.kiosk` "SKLEP", laws.json `kiosk.label` "PACZKOMAT", plus station
  "Paczkomat" (carried from the first pass).
- `archive.noteShared` "Archiwum wspólne jest wspólne…": tautology read as intended, kept.
- `pause.endNote` is long (four sentences) but each sentence carries a fact; kept.

## Questions for the player

1. One verb for a won ticket: "Rozpatrzono" (stamp, certificates) or "zamknięto" (ui title, history)?
2. D2 "zgłaszający" vs "wnioskodawca" (still open).
3. Title department line (still open; not touched).

## Checks

- JSON check (`node -e` vs `git show HEAD:src/i18n/pl/screens.json`): parses; key set and order identical;
  per-key placeholder set identical; changed values: baza.importBadFile, baza.importNewer, noBoss, base.gate.boss,
  base.arrival.wioska.0, quests.reach.0.text.
- `npx vitest run src/world/base.test.ts src/ui/osobowa.test.ts src/i18n`: Test Files 4 passed (4), Tests 41 passed (41).
- No commit, no push. story.json not touched.
