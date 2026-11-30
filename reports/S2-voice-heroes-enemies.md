# S2 voice pass, round two: heroes.json and enemies.json

Both files were read whole and are mostly on voice already. Changes cover consistency with
DESIGN §12.1, the gender-free rule for elite effect lines, and two grammar or clarity fixes.
No proper names were touched (enemy, elite, boss, hero, skill names all unchanged).

## heroes.json (3)

| key | old line | new line | reason |
|---|---|---|---|
| `pralka.auto` | Uderzenie obudową. Mechaniczne, krótkie, wolne. | Uderzenie obudową. Mechaniczne, krótki zasięg, wolne. | same pattern as the other four autos ("…, krótki zasięg") |
| `kartograf.exit` | Kartograf zaznacza wyjście: w {corner} rogu strony. Terenu nie sprawdzano. | Kartograf zaznacza wyjście w {corner} rogu strony. Terenu nie sprawdzano. | stray colon split the phrase |
| `nalesnik.quirk` | …pociski ześlizgują się po nim: obrażenia od pocisków niższe o 30%. … | …pociski ześlizgują się po nim: przyjmuje od nich o 30% mniej obrażeń. … | §12.1: damage taken is "przyjmuje o N% mniej obrażeń"; "pocisków" repeated |

## enemies.json (5)

| key | old line | new line | reason |
|---|---|---|---|
| `defect.standby.effect` | nie reaguje, dopóki ktoś się nie zbliży lub nie uderzy | nie reaguje, dopóki ktoś się nie zbliży lub go nie uderzy | "uderzy" needed an object |
| `elite.zweryfikowany.effect` | Aura zaufania: pobliskie egzemplarze zadają o 25% większe obrażenia. | Aura zaufania: pobliskie egzemplarze zadają obrażenia większe o 25%. | §12.1 wording for damage dealt |
| `elite.powielony.effect` | Po usunięciu pozostawia dwa odpisy. | Po skreśleniu pozostawia dwa odpisy. | kills are "skreślenie" everywhere else (`oddzwaniajacy`, `copy.killed`) |
| `elite.poufny.effect` | Treść poufna. Obrażenia mniejsze o 30%, chyba że trafienie odpowiada na tezę. | Treść poufna. Przyjmuje o 30% mniej obrażeń, chyba że trafienie odpowiada na tezę. | §12.1 damage taken; the old line did not say whose damage |
| `elite.wielokrotny.effect` | Składany w trzech egzemplarzach: strzela trzykrotnie, a z bliska sięga dalej. | W trzech egzemplarzach: strzela trzykrotnie, a w walce wręcz sięga dalej. | §12.1: no gendered word in a shared effect line ("Składany" was m only); "z bliska sięga dalej" read as a contradiction, code is melee reach (`elitePacks.test.ts` "reaches further in melee") |

No changed string is pinned by a test or script (grepped `src` and `scripts`).

## Noted, not changed

- `konsultant.skill2.desc` "Zgłoszeni przeciwnicy…": "Zgłoszeni" is vague (means "hit by the cone"), but
  `heroes/konsultant.json` uses the same word ("Stożek. Zgłoszeni zajmują się sobą…"), so it stays as a term.
  If changed, change both to "Trafieni".
- Two hero-text sources: `heroes.json` skill descriptions duplicate `heroes/*.json` (e.g. Konsultant skill1,
  Kartograf skill2 identical). Out of scope this round; a future edit must touch both or they drift.
- `heroes/nalesnik.json`, `heroes/petlowiec.json` still write "obrażenia mniejsze o 30%" for upgrade lines
  (there it means damage dealt, so it is §12.1-correct as "obrażenia mniejsze"); not in scope.
- `konsultant.skill3.desc` and `nalesnik.skill5.desc` ("upór wyższy") give no numbers; I did not invent any.
- `pralka.skill3.desc` repeats "przeciwnik"; it is acceptable and not clearly improvable at the same length.
- `boss.wizualizacja.meet` says "wnioskodawcy"; the rest of these files say "zgłaszający" (open question D2).
- `boss.hipoteza.spor2` says twelve fingers while the generated hand body is "siedmiopalczasta"; read as
  deliberate (a hypothesis overstates), kept.

## Questions for the player

1. D2 again: "wnioskodawca" (Wizualizacja) vs "zgłaszający" (copy texts). Pick one for the person being played.
2. Should `heroes.json` skill descriptions and `heroes/*.json` be one source? Today they duplicate text.

## JSON check

`node -e` against `git show HEAD:<path>`: both files parse; key set, key order and per-key placeholder set
identical. Changed values: heroes.json 3, enemies.json 5. No npm script, test, lint or build was run (forbidden
this round).
