# S2 voice pass: story.json (full)

Scope: every value of `src/i18n/pl/story.json`, planet by planet, after the 27 review fixes of the first
pass (reports/S2-voice-pass.md). Those rows and their term decisions (przeciwnicy, Urzędnik, klasa) were
kept; none was undone. 10 rows changed (18 values: four rows are plural objects, all three forms changed
alike). No key, placeholder, plural form or proper name touched. No commit.

Most of the work went to the weakest planets (P4, P3, P7, P1). A line was changed only where it was flat,
contradicted another line, or read worse than the alternative.

## P1 Przydzielona (2)

| key | old line | new line | reason |
|---|---|---|---|
| p1.card.lines.3 | Zjawisko lokalne: urządzenia wymagające aktualizacji. Zgłoszenie zostanie rozpatrzone po usunięciu zjawiska. | Zjawisko lokalne: urządzenia wymagające aktualizacji. Aktualizację przeprowadza się przez skreślenie. | second sentence repeated opening line 2; the planet's theme (updates) now has a line; shorter |
| p1.ticket.b.text (one/few/many) | Bagaż wnioskodawcy doręczono na planetę zgodną z aktami. Jest nią ta planeta. … | Bagaż wnioskodawcy doręczono na planetę właściwą. Jest nią ta planeta. … | one fact, one word: clerk line2, rewritten.2 and the final footnote say "właściwa" |

## P2 Zaległa (0)

Read whole; on voice, nothing clearly better.

## P3 Zaktualizowana (1)

| key | old line | new line | reason |
|---|---|---|---|
| p3.clerk.line1 | Po usunięciu zjawiska zgłoszenie podlega eskalacji. Eskalacja oznacza więcej formularzy. | Po usunięciu zjawiska zgłoszenie podlega eskalacji. Eskalacja oznacza większy formularz. Miejsca na odpowiedź nie powiększono. | contradicted the card and P4 (one form, bigger: A4 to A3); flat line given a turn |

## P4 Przekierowana (2)

| key | old line | new line | reason |
|---|---|---|---|
| p4.rewritten.lines.2 | Wnioskodawca wraca do miasta. Powiadomienia odebrano. Miasto wysyła nowe. | Wnioskodawca wraca do miasta. Powiadomienia odebrano. Miasto powiadamia o odbiorze. | flat; the city of notifications gets its own escalation |
| p4.ticket.c.text (one/few/many) | Eskalacja wymaga załączników. Załączniki dołączono, a następnie rozesłano po mieście. Zebrać … | Eskalacja wymaga załączników. Załączniki rozesłano po mieście jako powiadomienia. Zebrać … | the silent city speaks in its ticket; shorter |

## P5 Pilna (1)

| key | old line | new line | reason |
|---|---|---|---|
| p5.ticket.c.text (one/few/many) | Koszyk wnioskodawcy tęskni. Jego zawartość rozłożono na stronach w celu personalizacji. … | Koszyk nie ma właściciela. Zawartość rozłożono na stronach w celu personalizacji. … | contradicted the clerk ("Koszyka wnioskodawca nie posiada"), Pralka and the boss reply; one "tęskni" less on a planet at the ceiling; shorter |

## P6 Nagrywana (0)

Read whole; on voice, nothing clearly better.

## P7 Ewentualna (1)

| key | old line | new line | reason |
|---|---|---|---|
| p7.ticket.a.text (one/few/many) | Zjawiska wygenerowane weryfikuje się przez skreślenie. Zjawisko skreślone uznaje się za niepotwierdzone. Innego wyniku weryfikacji nie przewidziano. Zweryfikować … | Zjawiska wygenerowane weryfikuje się po cichu, przez skreślenie. Wynik weryfikacji jest negatywny. Innego nie przewidziano. Zweryfikować … | drops the over-used "X uznaje się za Y" (review C2); the silence clause gets its second line; tickets a and c no longer share a formula; shorter |

## P8 Wygenerowana (1)

| key | old line | new line | reason |
|---|---|---|---|
| p8.card.lines.1 | … Wnioskodawcy nie zweryfikowano. Zgłoszenie przekazano na planetę następną w drodze domniemania. | … Wnioskodawcy nie zweryfikowano. Zgłoszenie przekazano mimo to. | "w drodze domniemania" 9 → 8 uses; the clerk's "tu" introduces it on the planet; shorter |

## P9 Niedostępna (2)

| key | old line | new line | reason |
|---|---|---|---|
| p9.card.hero.kartograf | … Każdy opis pasuje do planety sąsiedniej. … | … Każdy opis pasuje do planety następnej. … | same fact as the final footnote ("planety następnej"); the surveyor is exact |
| p9.boss.spor1.reply.mechaniczny | Obraz zdejmuje się ze sztalugi. Sztaluga ma trzy nogi, wystarczy jedna. | Obraz zdejmuje się ze sztalugi. Sztaluga stoi, dopóki ma trzy nogi. | "wystarczy jedna" read as "one leg is enough to stand"; shorter |

## Opening, finale, reopened (0)

Read whole. Every wrong form and its correction still contradict on the same fact (urządzenie / poprzednia
wersja; nie potwierdził / potwierdził na dwóch planetach; 87% / 86%). Nothing changed.

## Noted, not changed

- **P3 boss Spór 1** ("Przyjmuję wyłącznie w godzinach urzędowania. Obecnie urzęduję.") is about office hours,
  P4's theme, while spor2 is about pairs: the review's "two comments from two planets". Fixing it means
  rewriting the comment and all three replies, with the right reply kept; that is a Spór design change,
  not a text edit. Proposal: spor1 about the update ("Przyjmuję po zakończeniu aktualizacji. Aktualizacja
  trwa."), replies rewritten to match.
- **P1 boss and tickets** still do not touch updates (review C1). The card now does; the boss (a showroom
  prototype) is a structural choice.
- **P4 epithet** "Przekierowana" against a planet about escalation (review C1). Only `planets.json` name and
  the design can fix it; card line 1 already explains the redirect.
- **P8 "w drodze domniemania"** is still used 8 times in the file (6 on P8). The rest are punchlines
  (ticket a, gate lift, boss spor1) or set-ups for the finale (P9 card 1, hipoteza.new); left.
- **P8 grawitacja**: card "ma charakter doradczy", clerk "ma charakter zalecenia". Same meaning, two
  wordings; the clerk's line needs "zalecenia" for "Zalecamy." Left; unify if a playtester notices.
- **P3 gate figure** "Bramka. Przepustek nie wydaję. Sprawdzam." breaks the "Nie X. Y-uję." formula with a
  leading "Bramka."; kept: it is the porter answering like a desk phone, as planned in STORY §8.3.
- **P6 Naleśnik** "Robię to dłużej niż ta muzyka." is a little colloquial; not clearly worse than the
  alternatives.
- **finale.face.pralka.end** "Paragrafy przywrócono." is unclear without context (which paragraphs?).
  Left for the story agent.
- STORY.md §8.3 still quotes the old P3 clerk line1; docs were not touched.

## Questions for the player

1. P3 boss Spór 1: rewrite it around the update (comment plus three replies), or keep the office-hours joke?
2. P4: keep the epithet "Przekierowana", or rename the planet for its escalation?

## Checks

- JSON check (`node -e` against `git show HEAD:src/i18n/pl/story.json`): parses; 406 keys, same set, same
  order; 0 placeholder mismatches; 18 values changed.
- `npx vitest run src/world/planets src/i18n`: Test Files 11 passed (11), Tests 131 passed (131).
