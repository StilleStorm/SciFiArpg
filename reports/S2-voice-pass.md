# S2 voice pass

Scope: story review Part A rows 1–28 (row 29 not applied, blocked for the player), `screens.error.nameLong`,
a full §12 pass over ui, combat, planets, world, economy, laws, narration, and the clerk wording in screens.
Nothing was run except the JSON check at the end. No commit.

## ui.json (2)

| key | old | new | reason |
|---|---|---|---|
| title.done | Zgłoszeń rozpatrzonych: {count} | Zgłoszeń zamkniętych: {count} | row 10; the Komisja never "rozpatruje" |
| keys.note (first half) | Mysz: kliknięcie (lewym albo prawym) prowadzi, kliknięcie w przeciwnika atakuje go do skutku. Shift: atak bez ruszania się. Ctrl: idzie się mimo przeciwnika. Q W E: umiejętności, celują w kursor. … | Mysz: kliknięcie (lewym albo prawym) wskazuje cel marszu, kliknięcie przeciwnika oznacza atak do skutku. Shift: atak w miejscu. Ctrl: marsz mimo przeciwnika. Q W E: umiejętności, kierowane na kursor. … | "prowadzi" said nothing; colloquial "idzie się", "bez ruszania się" made official; rest of the line unchanged |

## planets.json (1)

| key | old | new | reason |
|---|---|---|---|
| priority.krytyczny.hint | … Gwarancji nie udzielamy. | … Gwarancji nie udziela się. | the Asystent speaks impersonally, not as "we" |

## laws.json (8)

| key | old | new | reason |
|---|---|---|---|
| parzystosc.short | Wrogowie i łupy występują parami. | Przeciwnicy i łupy występują parami. | §12.1: system summary says przeciwnicy |
| grawitacja.short | …, wrogowie dryfują. | …, przeciwnicy dryfują. | same |
| czas-wsteczny.short | Po 5 minutach wrogowie cofają się, reputacja ujemna. | Po 5 minutach przeciwnicy się cofają, reputacja ujemna. | same; the lie ("reputacja ujemna") kept per §12.1 |
| wymagana-aktualizacja.short | … pierwszy elitarny wróg. | … pierwszy elitarny przeciwnik. | same |
| ciasteczka.short | … więcej wrogów i łupów … | … więcej przeciwników i łupów … | same |
| update.body | Z pokonanego wroga wypadła aktualizacja … | Z pokonanego przeciwnika wypadła aktualizacja … | same (system dialog, not the regulamin) |
| fee.none | Opłata serwisowa nie została pobrana, ponieważ nie było z czego. | Opłaty serwisowej nie pobrano. Nie było z czego. | cut; passive; the joke stands alone |
| code.requested | Kod weryfikacyjny został wysłany. … | Kod weryfikacyjny wysłano. … | cut |

Kept on purpose: "wrogów" in `header` of ciasteczka and in the cookie banner (`cookies.*`), which quote the
planet's own regulamin/banner (§12.1 allows it); "Nowość!" in `update.featureDefault` (vendor changelog, read
as an advertisement).

## narration.json (7)

| key | old | new | reason |
|---|---|---|---|
| start.ok[0] | Zgłoszenie zostało przyjęte. Planu … | Zgłoszenie przyjęto. Planu … | cut |
| start.ok[2] | Przyjęto zgłoszenie. Asystent jest do dyspozycji, o ile nie jest zajęty. | Asystent jest do dyspozycji. Wersji poprzedniej nie wyłączono. | row 4, plant of 0.9 |
| pickup.ok[1] | Przedmiot nr {n} został podniesiony. Jego stan jest zgodny z opisem w zakresie, w jakim opis istnieje. | Przedmiot nr {n} podniesiono. Stan zgodny z opisem. Opisu nie załączono. | same joke as `world.teczka.open1`; shorter, own turn |
| idle.ok[0] | Od 40 sekund nie skreślono żadnego urządzenia. … | Od 40 sekund niczego nie skreślono. … | row 17 |
| idle.bad[0] | Od 400 sekund nie skreślono żadnego urządzenia. | Od 400 sekund niczego nie skreślono. | row 18 |
| law_hours_consultant.ok[0] | Konsultant powrócił. Bot został poinformowany, że nie jest już potrzebny. | Konsultant wrócił z przerwy. Bota poinformowano, że nie jest już potrzebny. | passive; same wording as `economy.hours.opened` |
| law_reverse_start.ok[0] | … Przeciwnicy zostali o tym poinformowani. | … Przeciwników poinformowano. | cut; echoes `world.event.formularz.start` |

## story.json (21 values, 17 rows)

| key | old | new | reason |
|---|---|---|---|
| finale.footnote | …Planety były prawidłowe. Akta również, o jedną pozycję dalej: Asystent w wersji 0.9 przesunął opisy, więc każdy… | …Planeta przydzielona była właściwa. Akta również, o jedną pozycję dalej: wersja 0.9 przesunęła opisy i każdy… | row 1 |
| finale.card.lines.2 | Według akt planeta jest planetą przydzieloną. Na miejscu stwierdzono skreśloną bazę wnioskodawcy. | Według akt planeta jest przedmieściem z urządzeniami. Na miejscu stwierdzono to samo, skreślone. | row 2 |
| finale.phase1.end | Trzy formy skreślono. Asystent w wersji 0.9 odczytał akta wnioskodawcy. | Trzy formy skreślono. Wersja 0.9, dalej Anomalia, odczytała akta. | row 3 |
| finale.phase3.spor.reply.egzystencjalny | …Potrzebny do zgłoszenia zamkniętego nie jest nikomu potrzebny, więc go nie ma. | …Zamkniętemu nikt nie jest potrzebny. Kto nie jest potrzebny, tego nie ma. | row 6 |
| finale.phase1.form.weryfikacja.new | …na każdej planecie z listy… | …na dwóch planetach z listy… | row 7 |
| finale.phase1.form.hipoteza.new | Sprostowanie: pozostałych nie pytano ani razu. Wnioskodawca istnieje w aktach, co dla Komisji wystarcza. | Sprostowanie: odsetek wynosi 86%. Pozostałych nie pytano. Wnioskodawcę przyjęto w drodze domniemania. | row 8 |
| p9.card.hero.nalesnik | Obserwatorium. Tu odłożono mój wniosek. Leży na półce, której teleskop nie obejmuje. | Stąd oglądała mnie Komisja ds. Kulistości. Z boku. Ciała nie stwierdzono. | row 12 |
| p7.card.hero.nalesnik | …Poprzednia wątpiła, czy jestem planetą… | …Tamta wątpi, czy jestem planetą… | row 13 |
| finale.hero.nalesnik | …Jest teraz najstarszym dokumentem Komisji… | …Jest najstarszym dokumentem obu Komisji… | row 14 |
| p1.card.hero.kartograf | …Opis z akt pasuje do planety sąsiedniej. Pomiar rozstrzygnie, która z nich istnieje. | …Opis z akt do niej nie pasuje. Pomiar rozstrzygnie, które z nich istnieje. | row 15 |
| p1.boss.spor1.reply.egzystencjalny | Pokaz bez widzów się nie odbywa. Widzów nie zgłoszono. | Pokaz bez widzów nie jest pokazem. Jest staniem. | row 16 |
| p4.card.lines.3 | …przyjmuje wyłącznie w godzinach konsultanta. Godzin nie podano. | …przyjmuje w godzinach konsultanta. Godziny poda miasto. | row 20 |
| p4.ticket.b.text | …Instancji pierwszej nie powołano. Odwołanie przysługuje mimo to. | …Decyzji nie wydano. Odwołanie jest zatem terminowe. | row 21 |
| p7.ticket.c.text.one/few/many | …Polubienie zebrane uznaje się za wycofane. Wycofanych nie zwraca się. | …Polubień zebranych nie zwraca się. | row 22 |
| p8.ticket.b.text.one/few/many | …Dowód przeprowadza się na miejscu, przez skreślenie… | …Dowodem przeciwnym jest nieistnienie… | row 23 |
| p1.rewritten.lines.2 | Wnioskodawca wraca w celach dodatkowych. Cele dodatkowe nie są celem zgłoszenia. | Wnioskodawca wraca po bagaż. Bagaż doręczono tu, na planetę właściwą. | row 27, altered |
| p6.clerk.line0 | Dzień dobry, w czym mogę pomóc? … | Dzień dobry, w czym mogę pomóc. … | row 28 |

## screens.json (10)

| key | old | new | reason |
|---|---|---|---|
| error.nameLong | …najwyżej {max} znaków. | …najwyżej {max} znaki. | max is 24 (few form) |
| base.deskNote | Biurko czynne w godzinach pracy Asystenta. Godzin nie podano. | Biurko czynne w godzinach, które zna wersja poprzednia. | row 5 |
| history.won | Rozpatrzono. Planeta zamknięta. | Zjawisko usunięto. Zgłoszenie przekazano. | row 9, altered |
| ticket.family | Dominujące zjawisko | Do usunięcia | row 11, altered |
| quests.stage1 | Przesyłkę wyniesiono. Do doręczenia Referentowi. | Przesyłkę wyniesiono. Do doręczenia w bazie. | row 24 |
| quests.deliver.0.text | …doręczyć ją Referentowi. Referent jest w bazie… | …doręczyć ją urzędnikowi. Urzędnik jest w bazie… | row 25 |
| quests.deliver.1.text | …zwrócić ją Referentowi. Nadawcą jest Referent. Odbiorcą jest Referent… | …urzędnikowi. Nadawcą jest urzędnik. Odbiorcą jest urzędnik… | row 25 |
| quests.deliver.2.text | …doręczyć go Referentowi. | …doręczyć go urzędnikowi. | row 25 |
| base.station.urzednik | Referent | Urzędnik | same reason as row 25: the station plate named the clerk "Referent" on planets where he is a Pełnomocnik, Inspektor, etc.; same length |
| certs.sprawa.text | Sprawę zamknięto. Tego samego dnia wszczęto sprawę nr 48214. Przedmiotem sprawy jest wnioskodawca. | Sprawę zamknięto. Błąd zgłoszono pod nr 48214. Przedmiotem sprawy nr 48214 jest wnioskodawca. | row 26 (B3b as recommended) |

combat.json, world.json, economy.json: read whole, no change. They are on voice; nothing was clearly better.

## Story rows refused or altered

- **Row 19 refused** (`forms.death.zgloszenie.kills`, urządzenie → zjawisko). DESIGN §12.1: "The death form counts
  every kill as *urządzenie* on purpose: the clerk generalizes." The footnote idle lines (rows 17, 18) are not
  covered by that rule and were applied.
- **Row 9 altered**: "Zjawisko usunięto. Przekazano." has a bare "Przekazano" with no subject; written as
  "Zjawisko usunięto. Zgłoszenie przekazano.", parallel to `history.lost` ("Utrata racji. Zgłoszenie zamknięto.").
  4 characters longer than the old value; not checked on screen.
- **Row 11 altered**: "Usunąć zjawisko" → "Do usunięcia". The other ticket labels are nouns (Dotyczy, Regulamin,
  Zakres); "Do usunięcia: Urządzenia" reads as a form field and is shorter. Needs a look in a screenshot.
- **Row 27 altered**: "Bagaż doręczono tu przed zgłoszeniem" → "Bagaż doręczono tu, na planetę właściwą."
  Pays off the clerk's own line ("doręczono na planetę właściwą. Na którą, nie odnotowano") and line 1 of the
  same card ("Planetę przydzieloną uznano za właściwą").
- **Row 5** applied together with row 4 (both plants); if the player finds two too many, revert `base.deskNote`.
- **Row 29** not applied (blocked).
- All other rows applied as proposed.

## Left for round two

items.json, enemies.json, heroes.json, forms.json, the rest of story.json (beyond rows 1–28) and of screens.json
(long bodies, and the buttons/titles/errors beyond the lines above). Also noted, not changed:
- `world.seal.obieg.desc` "Łupy o jeden stopień lepsze" vs `laws.oplata-serwisowa.short` "łupy o klasę lepsze":
  one word for a loot tier should be chosen against items.json.
- Shop naming: station "Kiosk", plate `economy`/`screens.plate.kiosk` "SKLEP", `laws.kiosk.label` "PACZKOMAT".
- `narration.idle_base.ok[2]` still says "w godzinach, których nie podano" (the third use; fine once, decide with D5).
- `screens.cards._todo` (B11).

## Questions for the player

1. Row 29 / D1: title page department line (unchanged).
2. D2: "zgłaszający" vs "wnioskodawca" (unchanged; both still in use).
3. Row 19: is the §12.1 rule ("every kill is an urządzenie" on the death form) still wanted now that planets
   4–9 have notifications and generated phenomena? I kept the rule.
4. "Nowość!" in the weapon update changelog: allowed as advertisement tone, or drop the exclamation mark?

## JSON check

`node -e` against `git show HEAD:<path>` for every touched file (laws, narration, ui, planets, story, screens):
all parse; key set and key order identical; placeholder set per key identical. Changed values counted:
laws 8, narration 7, ui 2, planets 1, story 21, screens 10. Tests, lint and build were not run (forbidden this round).
