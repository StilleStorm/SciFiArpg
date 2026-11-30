# S2 story review: the campaign as written (planet 1 to the return)

Read: docs/STORY.md (whole), DESIGN §12, `src/i18n/pl/story.json`, `planets.json`, `narration.json`,
`world.json`, `ui.json`, the ticket / card / board / certificate parts of `screens.json`, the death
forms in `forms.json`, the boss and elite parts of `enemies.json`, `laws.json`, and the wiring in
`src/ui/cards.ts`, `src/ui/ticketModel.ts`, `src/ui/footnotes.ts`, `src/narration/asystent.ts`,
`src/world/planets/p*.ts`, `src/enemies/anomalia/{core,phase1,phase3}.ts`, `src/main.ts`.
Nothing was run (no npm, tests, build or screenshots) and nothing but this file was changed.
Lengths in Part A were counted by script against the shipped values; how each line sits in its
slot on screen was not looked at.

## Summary of the verdict

The spine holds. The "według akt" line on every card, the nine clerks, the gate figures and the
planet-9 archive carry the off-by-one honestly, and the hero threads (queue, osobowość, loops,
two planets in the navigation, the shelved application) all reach their finale faces. Akt II and
planet 9 are the best writing in the game.

Four things keep the ending from landing as hard as the build-up deserves, in order of impact:

1. **The last three texts are printed in the same tick and two of them are wiped at once.**
   `phase3.ts` emits `phase3.close`, the hero's line and the final footnote together; the final
   footnote is over `LONG_NOTE`, and `footnotes.ts` shows a long note with `list.replaceChildren(p)`.
   So "Tym razem je wykonano" and the hero's closing line go straight to the history sheet and are
   not on the slip. (Read from the code, not watched in play.) The hero line also has no label, so
   where it is read it is read as the Asystent's.
2. **The final footnote does not say the thing §2 promises.** It says "Planety były prawidłowe";
   the ending is "the first planet was yours". Only `p1.rewritten` (an optional card after the
   case) says it.
3. **The villain has no plant.** No shipped line before the return card mentions a previous
   version of the Asystent; "Anomalia" is then used six times without ever being defined (the
   return card and the nameplate say "Asystent w wersji 0.9").
4. **The return card wastes the running joke.** Nine cards say "Według akt X. Na miejscu
   stwierdzono Y." The tenth says "Według akt planeta jest planetą przydzieloną", a tautology,
   where it should be the one card on which the file matches.

Items 2 to 4 are text fixes (Part A, rows 1 to 6). Item 1 is code (Part B, B1).

---

## Part A. Pure text fixes (ranked; for the voice editor)

Only values change; keys, placeholders and plural forms stay. Every proposal is the same length
or shorter than the shipped value unless the reason column says otherwise. Where a row names
`one|few|many`, the same change goes into all three forms and only the noun form differs.

| # | File | Key | Current | Proposed | Reason |
|---|------|-----|---------|----------|--------|
| 1 | story.json | `finale.footnote` | Sprawę zamknięto prawidłowo. Planety były prawidłowe. Akta również, o jedną pozycję dalej: Asystent w wersji 0.9 przesunął opisy, więc każdy dotyczył planety następnej. Błędowi nadano numer zgłoszenia. Zgłoszenie czeka na rozpatrzenie. | Sprawę zamknięto prawidłowo. Planeta przydzielona była właściwa. Akta również, o jedną pozycję dalej: wersja 0.9 przesunęła opisy i każdy dotyczył planety następnej. Błędowi nadano numer zgłoszenia. Zgłoszenie czeka na rozpatrzenie. | states the ending of STORY §2; 232 characters, still over `LONG_NOTE`; last sentence untouched |
| 2 | story.json | `finale.card.lines.2` | Według akt planeta jest planetą przydzieloną. Na miejscu stwierdzono skreśloną bazę wnioskodawcy. | Według akt planeta jest przedmieściem z urządzeniami. Na miejscu stwierdzono to samo, skreślone. | pays off the "według akt" joke: the tenth card is the first on which the file matches (the description is planet 9's, §8.0) |
| 3 | story.json | `finale.phase1.end` | Trzy formy skreślono. Asystent w wersji 0.9 odczytał akta wnioskodawcy. | Trzy formy skreślono. Wersja 0.9, dalej Anomalia, odczytała akta. | defines "Anomalia" in the drafter's idiom one line before its first use |
| 4 | narration.json | `start.ok[2]` | Przyjęto zgłoszenie. Asystent jest do dyspozycji, o ile nie jest zajęty. | Asystent jest do dyspozycji. Wersji poprzedniej nie wyłączono. | the one plant of 0.9 before the return card; seen on about a third of run starts |
| 5 | screens.json | `base.deskNote` | Biurko czynne w godzinach pracy Asystenta. Godzin nie podano. | Biurko czynne w godzinach, które zna wersja poprzednia. | second plant, at the desk 0.9 later occupies; ends the fourth use of "godzin nie podano" |
| 6 | story.json | `finale.phase3.spor.reply.egzystencjalny` | Zgłoszenie uznaje się za zamknięte. Potrzebny do zgłoszenia zamkniętego nie jest nikomu potrzebny, więc go nie ma. | Zgłoszenie uznaje się za zamknięte. Zamkniętemu nikt nie jest potrzebny. Kto nie jest potrzebny, tego nie ma. | the last reply of the game is tangled Polish; the new one echoes boss 1's "Czego brakuje, tego nie ma" |
| 7 | story.json | `finale.phase1.form.weryfikacja.new` | Sprostowanie: wnioskodawca potwierdził to na każdej planecie z listy. Wstrzymanie nie obowiązuje. | Sprostowanie: wnioskodawca potwierdził to na dwóch planetach z listy. Wstrzymanie nie obowiązuje. | a correction must be exact: Weryfikacja is the boss on planets 4 and 5 only |
| 8 | story.json | `finale.phase1.form.hipoteza.new` | Sprostowanie: pozostałych nie pytano ani razu. Wnioskodawca istnieje w aktach, co dla Komisji wystarcza. | Sprostowanie: odsetek wynosi 86%. Pozostałych nie pytano. Wnioskodawcę przyjęto w drodze domniemania. | planet 8's gate lowered it to 86%; and "w aktach wystarcza" contradicts all of Akt III |
| 9 | screens.json | `history.won` | Rozpatrzono. Planeta zamknięta. | Zjawisko usunięto. Przekazano. | the spine: the Komisja never "rozpatruje"; a won planet is a removed phenomenon and a transfer |
| 10 | ui.json | `title.done` | Zgłoszeń rozpatrzonych: {count} | Zgłoszeń zamkniętych: {count} | same reason, on the title page |
| 11 | screens.json | `ticket.family` | Dominujące zjawisko | Usunąć zjawisko | the condition field of STORY §1 and §5 was planned on every ticket and never written; the value (family name) reads after it. Check the row in a screenshot |
| 12 | story.json | `p9.card.hero.nalesnik` | Obserwatorium. Tu odłożono mój wniosek. Leży na półce, której teleskop nie obejmuje. | Stąd oglądała mnie Komisja ds. Kulistości. Z boku. Ciała nie stwierdzono. | cards 1 and 3 put his application in the other Komisja's drawer, not here; the new line plants "Nie widzę ciała" |
| 13 | story.json | `p7.card.hero.nalesnik` | Komisja wątpi, czy jestem. Poprzednia wątpiła, czy jestem planetą. Mam wprawę. | Komisja wątpi, czy jestem. Tamta wątpi, czy jestem planetą. Mam wprawę. | the other Komisja is not "poprzednia": his application is still with it |
| 14 | story.json | `finale.hero.nalesnik` | Sprawę zamknięto. Mój wniosek nadal odłożony. Jest teraz najstarszym dokumentem Komisji i podlega ochronie. | Sprawę zamknięto. Mój wniosek nadal odłożony. Jest najstarszym dokumentem obu Komisji i podlega ochronie. | says which Komisja; "obu" is the better joke |
| 15 | story.json | `p1.card.hero.kartograf` | Planeta figuruje w nawigacji. Opis z akt pasuje do planety sąsiedniej. Pomiar rozstrzygnie, która z nich istnieje. | Planeta figuruje w nawigacji. Opis z akt do niej nie pasuje. Pomiar rozstrzygnie, które z nich istnieje. | "pasuje do planety sąsiedniej" is his planet-9 conclusion, spoken on card 1 |
| 16 | story.json | `p1.boss.spor1.reply.egzystencjalny` | Pokaz bez widzów się nie odbywa. Widzów nie zgłoszono. | Pokaz bez widzów nie jest pokazem. Jest staniem. | first Spór of the game: the wrong existential reply is written in the right reply's procedural words |
| 17 | narration.json | `idle.ok[0]` | Od 40 sekund nie skreślono żadnego urządzenia. Zgłaszający pozostaje bierny. | Od 40 sekund niczego nie skreślono. Zgłaszający pozostaje bierny. | "urządzenia" is false on planets 4 to 9 |
| 18 | narration.json | `idle.bad[0]` | Od 400 sekund nie skreślono żadnego urządzenia. | Od 400 sekund niczego nie skreślono. | same |
| 19 | forms.json | `death.zgloszenie.kills.one|few|many` | Skreślono {count} urządzenie. / urządzenia. / urządzeń. | Skreślono {count} zjawisko. / zjawiska. / zjawisk. | same; "zjawisko" is the word the board already uses for any family |
| 20 | story.json | `p4.card.lines.3` | Zjawisko lokalne: powiadomienia miejskie. Instancja druga przyjmuje wyłącznie w godzinach konsultanta. Godzin nie podano. | Zjawisko lokalne: powiadomienia miejskie. Instancja druga przyjmuje w godzinach konsultanta. Godziny poda miasto. | "godzin nie podano" again; planet 4's city of notifications has no voice outside ticket a |
| 21 | story.json | `p4.ticket.b.text` | Odwołanie składa się w instancji drugiej, na stronie {count}. Instancji pierwszej nie powołano. Odwołanie przysługuje mimo to. | Odwołanie składa się w instancji drugiej, na stronie {count}. Decyzji nie wydano. Odwołanie jest zatem terminowe. | "no first instance" is said four times on planet 4 (clerk, red card, Pętlowiec, here); the clerk's is the best |
| 22 | story.json | `p7.ticket.c.text.one|few|many` | … Zebrać {count} polubień. Polubienie zebrane uznaje się za wycofane. Wycofanych nie zwraca się. | … Zebrać {count} polubień. Polubień zebranych nie zwraca się. | "X uznaje się za Y" twice on one board (ticket a has it) |
| 23 | story.json | `p8.ticket.b.text.one|few|many` | Domniemanie istnienia obala się dowodem przeciwnym. Dowód przeprowadza się na miejscu, przez skreślenie. Przeprowadzić {count} dowodów. | Domniemanie istnienia obala się dowodem przeciwnym. Dowodem przeciwnym jest nieistnienie. Przeprowadzić {count} dowodów. | the ticket tells the boss's right reply ("Dowód wnosi się na miejscu") before the boss does |
| 24 | screens.json | `quests.stage1` | Przesyłkę wyniesiono. Do doręczenia Referentowi. | Przesyłkę wyniesiono. Do doręczenia w bazie. | the clerk is a Referent on three planets of nine |
| 25 | screens.json | `quests.deliver.0.text`, `.1.text`, `.2.text` | … Referentowi … Referent … | … urzędnikowi … urzędnik … (every "Referent" form, same length) | same; procedural offers appear on all nine planets |
| 26 | screens.json | `certs.sprawa.text` | Sprawę zamknięto. Tego samego dnia wszczęto sprawę nr 48214. Przedmiotem sprawy jest wnioskodawca. | Sprawę zamknięto. Błąd zgłoszono pod nr 48214. Przedmiotem sprawy nr 48214 jest wnioskodawca. | ties the footnote's "Błędowi nadano numer zgłoszenia" to the post-case frame: the error's ticket landed one position off, on the applicant. Depends on B3 |
| 27 | story.json | `p1.rewritten.lines.2` | Wnioskodawca wraca w celach dodatkowych. Cele dodatkowe nie są celem zgłoszenia. | Wnioskodawca wraca po bagaż. Bagaż doręczono tu przed zgłoszeniem. | the luggage (clerk line 2, ticket b) is the first plant of the game and is never collected |
| 28 | story.json | `p6.clerk.line0` | Dzień dobry, w czym mogę pomóc? Zgłoszenie odnaleziono. Pomocy nie przewidziano. | Dzień dobry, w czym mogę pomóc. Zgłoszenie odnaleziono. Pomocy nie przewidziano. | the script is read out flat, as in `finale.hero.konsultant` and the skill's name |
| 29 | ui.json | `title.department` | Dział Zgłoszeń Nieistniejących | Komisja ds. Zjawisk Lokalnych | the title page names an institution the campaign never mentions again. **BLOCKING FOR THE PLAYER** (question D1); do not apply without an answer |

Rows 4 and 5 are two plants of the same fact; if the voice editor wants only one, keep row 4
(it is in the Asystent's own voice) and leave `base.deskNote` as it is.

Not text defects, noted so nobody "fixes" them: `finale.hero.konsultant` has no question mark on
purpose; `quests.kill.0` inverts "kilka / jedno" between the plural forms on purpose;
`finale.phase1.form.hipoteza.old` keeps 87% (0.9's data is stale; row 8 corrects it).

---

## Part B. Structural ideas, parked for the player (ranked)

| # | Idea | Recommendation | Size | Touches |
|---|------|----------------|------|---------|
| B1 | **Stagger the last three texts of the game.** Print `phase3.close`, then the hero line a few seconds later with the "Uwaga wnioskodawcy" label the cards use, then the final footnote alone. Today the long note replaces the other two on the slip in the same tick. Diablo benchmark: the end cinematic plays in order, nothing overlaps it. | **Do** | S | `enemies/anomalia/phase3.ts` (the delayed `note()` of `bodies.ts` exists), `ui/footnotes.ts` if a label is added; one string in screens.json is reused |
| B2 | **Wrong footnote numbers are always the true number plus one.** `nearby()` now gives ±1 to 3 at random. With +1 only, every wrong page, item and level number the player has seen in the whole campaign turns out to have been the Anomalia's signature when the final footnote says "o jedną pozycję". The cheapest pay-off available and the only one that makes the one-in-eight errors part of the plot (STORY §3 says they are). | **Do** | S | `narration/asystent.ts` (`nearby`), its test |
| B3 | **One number for the complaint, and no collision for the case.** (a) The opening card shows 48213, the return card and the Anomalia's "Zgłoszenie nr {number} czeka na rozpatrzenie" show the final ticket's own number (48213 + tickets filed), and the death form always prints 48213 from a fixed string (`forms.death.zgloszenie.number`). The complaint is one document that is passed on; it should carry the title-page number in all three story places, and the death form should print the run's ticket number. (b) "Sprawa nr 48214" is also the number of every player's second ticket (`TICKET_BASE + 1`), visible in the board's history. Either accept it as the error's ticket landing one position off (then apply row 26 and nothing else) or derive it as the final ticket's number plus one. | **Do (a)**; for (b) accept the collision as the joke and apply row 26 | S | `ui/cards.ts`, `anomalia/core.ts` (params), `ui/deathForms.ts` + one placeholder in forms.json |
| B4 | **One word for the player.** Footnotes, death forms, history and `ui.note.*` say "zgłaszający"; cards, tickets, the finale and the certificates say "wnioskodawca". Both come from the same narrator. Harmonising to "wnioskodawca" costs one character in most lines and touches DESIGN §12's own death example ("Zgłaszający twierdzi, że zmarł"). | **Defer** to question D2; if yes, a voice pass of about 14 lines | S | narration.json, forms.json, ui.json, screens.json |
| B5 | **What happens to the Asystent after the case.** After "Tym razem je wykonano" nothing changes: still wrong one time in eight, same apology. Two options: (i) the errors stop on a closed case (the predecessor is gone; flat but logical); (ii) the errors go on and the correction loses its excuse: a second `fix` variant used once `caseClosed`, e.g. "Przepraszam za nieścisłość w przypisie {ref}. Wersję 0.9 wycofano. Nieścisłość jest własna." Option (ii) is the Lem answer and matches "Błędowi nadano numer zgłoszenia". | **Do (ii)** | S | `narration/asystent.ts` (pick the pool by `caseClosed`), about 8 new lines in narration.json |
| B6 | **The reopened card is dead text for a new player.** At `CAMPAIGN_LAST` 9 "Sprawę wznowiono" shows only to saves that closed at 3 or 6, so the final footnote's hook ("Zgłoszenie czeka na rozpatrzenie") leads a new player to case 48214 only. That is fine once row 26 ties the two together; no new content is needed. Do not build a tenth planet for the hook. | **Do not** add content; keep the key for old saves | none | none |
| B7 | **Clerk post numbers.** Planets 1, 2 and 4 number the post by campaign index ("punkt przyjęć nr 1", "rampa 2", "okienko 4"), planets 5 and 6 by list number (27, 28). Make all five list numbers (23, 24, 26; one character longer each). Variant: number every post one too high (24, 25, 27, 28, 29), which planet 6's clerk already explains ("Numer z akt należy do planety następnej"). | **Do** the consistent version; the shifted variant only if the player likes it (D4) | S | story.json `p1|p2|p4.clerk.role` (and p5, `p6.clerk.name` for the variant) |
| B8 | **Per-act footnote pools.** The Asystent has about 25 ordinary lines for nine planets and the same nine wrong ones from planet 1 to planet 9; by Akt II they are wallpaper. One extra `ok` line per kill pool per act in the act's register (Akt II attaches, Akt III hedges: "Zjawisko nr {n} skreślono, o ile istniało") would carry the "escalating register" of STORY §4 and §6, which today lives only in the cards. Diablo had no narrator, so this is the game's own device, not a benchmark feature; keep it to text plus a pool suffix. | **Defer** until after B1 to B3; then do | M | `narration/asystent.ts` (pool key by act), about 18 lines in narration.json |
| B9 | **The Komisja's letters in three registers** (STORY §4, §6) were planned and never written as letters; the cards are the Asystent's summaries. A letter per act would be a new sheet type. Diablo's act transitions are one narrated card each, which the chapter cards already are. | **Do not** | M | none |
| B10 | **Item tickets say "odebrać", the stage line says "wynieść".** `p5.ticket.a` and `p8.ticket.a` tell the player to collect a parcel or a form from page one; `quests.stage0` says the parcel waits to be carried out of the base. One of the two is wrong about the deliver template; which one needs a look at the built behaviour. | **Do** (check, then one text row either way) | S | story.json or screens.json |
| B11 | **Stale placeholder note.** `screens.cards._todo` and the `TODO-story` fallback lines are still in screens.json; all nine planets have story keys, so they can only appear through a bug. Leave the fallbacks, drop the `_todo`. | Do at the next voice pass | S | screens.json |

---

## Part C. Rankings, the joke ledger, the ending, the Asystent

### C1. The nine planets, best to thinnest

1. **P9 Niedostępna**: the strongest; "Chwila trwa od dnia otwarcia", "Awaria działa prawidłowo", the file in the archive, the Klisze plant; every line serves the reveal.
2. **P6 Nagrywana**: one joke (the call that did not take place) told six ways and it survives; the Ankieta is the best boss voice; the clerk's "Numer z akt należy do planety następnej" is the best plant in the game.
3. **P2 Zaległa**: "Starszy oznacza dłużej czekający", Awizo zwrotne, "Zebrać wszystkie. Nie czytać."; the first gate figure sets the formula.
4. **P5 Pilna**: the most distinct voice (the app); "Opłatę doliczono" and "Tęskni aplikacja" land; the cart appears five times, at the limit.
5. **P8 Wygenerowana**: "Opisano mu ją ustnie", "U modelu jej nie zamówiono. Zalecamy.", the 86%; weakened by "w drodze domniemania" nine times and by ticket b giving away the boss reply (row 23).
6. **P1 Przydzielona**: does its job; the luggage and "Komisja usuwa wnioskodawcę z listy oczekujących" are good; its own theme (updates) is absent from its tickets and boss.
7. **P7 Ewentualna**: the clerk is excellent ("przysługują wszystkie obowiązki"); the cave and the silence clause are in one line only; tickets a and c are one formula; reads as planet 8's antechamber.
8. **P3 Zaktualizowana**: three themes (update, pairs, the office) and none owns the planet; the boss's two comments belong to two different planets; "to jest jak zawsze" is the one line that stays.
9. **P4 Przekierowana**: the thinnest. One joke (a second instance without a first) said four times, the city of notifications nearly silent, the boss is the family's captcha with a longer form, and the epithet (redirected) is not what the planet is about (escalation). Rows 20 and 21 help; "A4 na A3" is the keeper.

### C2. Running-joke ledger (set-up → pay-off → verdict)

| Joke | Set-up | Pay-off | Verdict |
|------|--------|---------|---------|
| "Według akt … Na miejscu stwierdzono …" | every card, P1 to P9 | P9 gate lift ("po raz dziewiąty"), final footnote | Works; the return card drops it. Row 2 |
| The luggage on the right planet | P1 clerk, P1 ticket b | none | Never paid. Rows 1 and 27 |
| Previous version of the Asystent | none (P2 boss "wersją poprzednią" rhymes by accident) | return card, whole finale | Paid without set-up. Rows 4, 5 |
| Wrong footnotes as interference | one in eight, all campaign | finale duel ("Sprostowanie:") | Link never made; errors are not shift-shaped. B2, B5 |
| 87% of users | claim bubble, P6 ticket a | P8 gate "spadł do 86%" | Best escalation in the game; the finale forgets it. Row 8 |
| Seven fingers | wrong footnote (dragon), P7 props | P8 boss "Palce nadliczbowe odejmuje się ręcznie" | Works |
| "Twój koszyk tęskni" | claim bubble from Akt I | P5 boss "Tęskni aplikacja" | Works; five uses on P5 is the ceiling |
| The call that did not take place | P6 card, clerk, tickets | P6 gate lift, Ankieta, Kierownik's "Rozmowa jest nagrywana" | Works; repeated but each use moves |
| "Działu, którego nie ma" | Ankieta spor 2 | Kierownik Kolejki end line | Works for the Konsultant; coincidence for other heroes |
| Gate figure "Nie X. Y-uję." | P2 Magazynier | P3, P5, P6, P8, P9 | A formula, not a joke with an end; fine as it is, no seventh |
| "X uznaje się za Y" / "X uznano za Y, a Y za Z" | P1 ticket a | P4 ticket a (chain of three), nine red cards | House style; over-used on P7. Row 22 |
| "Godzin nie podano" | desk note | idle note, P4 card, board notice | Repeated four times without change. Rows 5, 20 |
| No first instance | P4 clerk | P4 ticket b, red card, Pętlowiec | Repeated without escalation. Row 21 |
| Queue position one (Konsultant) | P1 card | Kierownik: "Numer w kolejce: jeden", "stoi wyłącznie kierownik" | The best hero thread |
| "Wniosek o osobowość w toku" (Pralka) | opening | P1, P4, P7, finale "Planetę przyjmuję" (was "warunkowo") | Refrain; pays through the dropped word. Works |
| The switch (Pralka) | P9 card | phase 3 wrong reply "Wyłącznik jest z tyłu" | Works, quietly |
| Two planets in the navigation (Kartograf) | P1, P8 | Planeta Nieistniejąca; finale line | Works; P1 says the answer too early. Row 15 |
| The shelved application (Naleśnik) | P1, P3 | P9, Obserwatorium, finale line | Pays, but the application is in two places. Rows 12 to 14 |
| "Tryb ograniczony" | clause header, P1 boss | P3 clerk "to jest jak zawsze" | Works |
| List oczekujących | P1 clerk | reopened card only | Unseen by new players; acceptable (B6) |

### C3. Consistency findings not already in a row

- Ticket numbers: three different rules for "the" number (B3). The case number collides with ticket 2.
- Institution: title page "Centrum Obsługi Planet, Dział Zgłoszeń Nieistniejących"; everywhere else "Komisja do Spraw Zjawisk Lokalnych" (row 29, D1). The ticket sheet and the death form also print the Centrum as their header, so the Komisja never appears on a form header.
- Plan against shipped: the ticket condition field (§1, §5) not written (row 11); the Komisja's letters (§4, §6) not written (B9); planet 5's variant line shipped as "w promocji" instead of the plan's, fine; the final footnote shipped differs from §8.4's model in exactly the sentence that matters (row 1). STORY §8.4 should be updated to the shipped texts when the voice pass is done; this review changed no doc.
- Keys written and not reachable in a new campaign: `story.reopened.*` (old saves only); the family Spór tables in enemies.json (`boss.prototyp|weryfikacja|hipoteza.spor*`, including "dwanaście palców") appear only on zgłoszenia dodatkowe, since all nine planets and the finale have their own; `screens.cards.*Lines` fallbacks.
- Beats planned and unwritten: none in story.json; every key of §7 for p1 to p9 and the finale exists and is wired (cards, clerks, tickets, gates, variants, Spór, faces).

### C4. Verdict on the ending

The mechanism is right and earned: the list runs out, "planeta następna, to jest pierwsza", the
struck base, the old version at the Asystent's own desk, three family forms argued down by
corrections, the hero's own matter, then an opponent that exists only while the case is open,
killed by a stamp. The closing pair "Wycofania nie wykonano" / "Tym razem je wykonano" is the
best set-up and pay-off in the finale. The last sentence, "Zgłoszenie czeka na rozpatrzenie.",
is the right last line: it is the Anomalia's own first comment handed back, and it should not
change.

What is not earned is the opponent's identity (no plant, an undefined name) and what is not
delivered is the ending's statement (the planet was yours) and its last minute on screen (B1).
With rows 1 to 6 and B1 the ending lands; B2 is what would make a player go back through the
footnote history.

### C5. The Asystent as a character

A voice, consistent and correct for DESIGN §12, but not yet a character with an arc. Across nine
planets it says the same things in the same way; its errors are random rather than shifted; it
never notices that its cards contradict themselves nine times. The one real turn is in the
finale, where it stops saying "Przepraszam za nieścisłość w przypisie N" and says
"Sprostowanie:". That is the right arc (from apology to authority) and nothing prepares or
follows it. B2 gives its errors a cause, B5 gives the turn a consequence, B8 gives it a middle.
No dialogue and no new screen is needed for any of the three.

---

## Part D. Questions for the player

1. **BLOCKING FOR THE PLAYER (row 29 only).** The title page says "Centrum Obsługi Planet, Dział
   Zgłoszeń Nieistniejących"; the campaign knows only the "Komisja do Spraw Zjawisk Lokalnych".
   Recommendation: keep the Centrum as the agency line (it is the service desk the applicant
   wrote to) and change the department line to the Komisja, so the cover names the body the story
   is about. The alternative is to leave the cover and accept two institutions.
2. One word for the player, "wnioskodawca" everywhere, or keep "zgłaszający" in footnotes and
   death forms (B4)? Recommendation: keep both, on the reading that the service desk says
   "zgłaszający" and the Komisja "wnioskodawca"; revisit only if playtesters trip on it.
3. After the case is closed, does the Asystent keep being wrong one time in eight (B5)?
   Recommendation: yes, with a correction line that can no longer blame version 0.9.
4. Clerk post numbers: plain list numbers, or every post numbered one too high (B7)?
   Recommendation: plain list numbers; the shifted variant is one hidden joke more than the
   campaign needs.
5. Case 48214 has the same number as every player's second ticket (B3b). Recommendation: keep
   the number and apply row 26, so the collision reads as the error's ticket landing one
   position off.
