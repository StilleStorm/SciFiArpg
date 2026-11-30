# S2 voice pass, round two: items.json and forms.json

Scope: text values only in `src/i18n/pl/items.json` and `src/i18n/pl/forms.json`. Generated-name vocabulary
(base nouns, affix gender forms, models) was left alone; no misspelled forms found. Each changed fragment was
grepped in `src/**/*.test.ts` and `scripts/` first; none is pinned.

## items.json (11 values; `unique.ranks` counts as 3)

| key | old line | new line | reason |
|---|---|---|---|
| base.liczydlo.desc | …Wynik jest zawsze o jedną kulkę większy. | …Wynik jest zawsze o jeden koralik większy. | same abacus is "koraliki" in `unique.masaplanety` |
| unique.kabelrozny.story | …potwierdza, że coś zaczęło działać. Nie umie wskazać, co. | …potwierdza, że coś zaczęło działać. Nikt nie umie wskazać, co. | subject "Każdy" did not carry over |
| unique.zapasowe.story | Szelki dla dwóch osób naraz, obu tych samych. … | Szelki dla dwóch osób naraz. Obie są tą samą osobą. … | broken grammar; now said flatly |
| unique.pralnia.story | Egzemplarz z zakładu, który zamknięto za cykl. … | Egzemplarz z zakładu, który zamknięto w połowie cyklu. … | "za cykl" means nothing; laundry cycle made exact |
| unique.ranks.one/few/many | Umiejętność „{skill}”: +{count} ulepszenie… | Umiejętność {skill}: +{count} ulepszenie… | §12.1: no quotes around skill names |
| compat.set | Przedmioty nr {a} i nr {b} tworzą zestaw (wspólna słabość: {tag})… | …tworzą parę (wspólna słabość: {tag})… | "zestaw" is already a tier and the named sets |
| reveal.free | …Przedmiot działa nadal, z ograniczeniem o 40%. | …Przedmiot działa nadal, słabiej o 40%. | match `free.note` ("słabiej o 40%") |
| review.none | Przedmiot unikatowy. Opinii nie zebrano, ponieważ nie ma go z czym porównać. | Przedmiot unikatowy. Opinii nie zebrano. Nie ma go z czym porównać. | cut the explaining "ponieważ" |
| ads.a1 | Reklama: Przeglądaj planety bez ograniczeń. | Reklama: Przeglądaj planety bez ograniczeń! Ograniczenia w regulaminie. | flat; ad tone plus the small print |

## forms.json (4 values)

| key | old line | new line | reason |
|---|---|---|---|
| death.zawieszenie.lead | …(nie podano których). | …(nie podano, których). | missing comma |
| update.assign.lead | Zainstalowano umiejętność «{skill}». … | Zainstalowano umiejętność {skill}. … | §12.1: no quotes around skill names |
| konfiguracja.padLabel | Umieść „{skill}” na padzie {n} | Umieść umiejętność {skill} na padzie {n} | same rule; the noun before it keeps the name in the nominative (an aria-label, so length does not matter) |
| konfiguracja.ultPickLabel | Ustaw „{name}” jako argument ostateczny | Ustaw umiejętność {name} jako argument ostateczny | same (aria-label) |

## Term decision: loot tier

items.json calls a tier **klasa** (`items.ui.tierLine` "Klasa: {tier}. Poziom: {level}."), and "stopień" turns
up elsewhere in items only in its general sense ("w stopniu uznanym za wystarczający"). **"Klasa" wins.**
`world.seal.obieg.desc` "Łupy o jeden stopień lepsze" should be "Łupy o klasę lepsze" to match
`laws.oplata-serwisowa.short` (I am not allowed to edit planets/world or laws this round).

## Noted, not changed

- **Przycisk vs pad.** `forms.update.assign.*` and all of screens.json say "przycisk" ("Przypisz do przycisku {n}",
  "trzy przyciski"). `forms.konfiguracja.*` and `forms.pause.paragraphsNote` say "pad". The same three slots
  (PAD_SLOTS = 3) have two names. Most of the text says "przycisk", but changing konfiguracja's "Pady/Pad {n}"
  would go against §12.1 ("a pad label…"), so the player should decide (Q1).
- `items.unwanted.*`: all eight start with "Nowość!". This is the same open question as round one, Q4: they
  read as the item's own advertisement, so they may stay.
- `items.absurd.wycofany` says "Sklep", which is part of the shop-naming question from round one (Kiosk / SKLEP / PACZKOMAT).
  `forms…konsultant.10` says "w kiosku".
- `forms.update.passive.konsultant.10`: the skill name "Czy mogę jeszcze w czymś pomóc" in running text with
  no quotes and no "?" is hard to parse, but the §12.1 rule asks for it. Kept.
- `forms.update.passive.nalesnik.10` "Satelita … otrzymuje co sekundę 0,2 uderzenia": per §12.1 "otrzymuje N
  uderzenia" reads as damage *taken* (cf. kartograf.9). If the satellite *deals* the damage, it should be "zadaje
  co sekundę 0,2 uderzenia". This is a mechanic, so I did not guess (Q2).
- `items.unique.windykacja.story` "Korony nie przewidziano." and `unique.bladpomiaru.story` "Errata … wybucha"
  look like mechanic hints. Kept.
- `items.base.dongle.noun` "dongle": an indeclinable loanword. Its gender in the data was not checked against
  the affixes (vocabulary left alone).
- `forms.konfiguracja.capGranted` "Przyznano." vs `forms.karta.capGranted` "Przyznano": different slots, so the
  difference is left as is.
- No "wrogowie" in either file.

## Questions for the player

1. One name for the three skill slots: "przycisk" (screens.json and the assign form) or "pad" (Konfiguracja)?
2. Naleśnik §10 "Satelita stały": does the satellite deal or take 0,2 uderzenia per second?
3. Should `world.seal.obieg.desc` change to "o klasę lepsze" to match items.json and laws?

## JSON check

`node -e` against `git show HEAD:<path>` for both files: both parse. The key set, key order and per-key
placeholder set are identical. Changed values: items 11, forms 4. No npm scripts, tests or builds were run (forbidden).
