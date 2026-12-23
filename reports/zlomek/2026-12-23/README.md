# Złomek, 23.12.2026: miganie i lagi, stara (na żywo) kontra nowa (07acde9)

Telefon: Xiaomi 11 Lite 5G NE (lisa), Android 14, HyperOS OS1.0, Chrome 159.0.8154.112, ekran 2400x1080, 60 Hz. Gra w karcie Chrome, poziomo.
Stara: https://stillestorm.github.io/SciFiArpg/ . Nowa: build 07acde9 z `vite preview` na PC studia, przez `adb reverse`, http://localhost:4173/SciFiArpg/ .

## Wynik `phone-probe.mjs --only as-is,no-world`

| wersja | wariant | fps | mediana ms | p90 ms | klatki > 34 ms | dropped | layerChanges |
|---|---|---|---|---|---|---|---|
| stara | as-is | 13,8 | 66,2 | 99,3 | 108 | 394 | 42 |
| nowa | as-is | 54,8 | 16,5 | 16,7 | 2 | 48 | 0 |

Pliki: `stara.json`, `nowa.json`.

## Miganie okiem (z nagrań)

- Stara: miga. W pojedynczych klatkach znika tło ramki HUD (Racja, Reputacja, Gwiazdki), minimapa, przyciski Potw./Tunel i tło przypisu: `stara-miganie-3-klatki.jpg` (klatka środkowa). To samo w aplikacji (PWA) i w karcie; w walce ok. 4–5% klatek. Klip z walki w PWA: `stara-pwa-walka-10s.mp4`.
- Nowa: w nagraniu walki bota (as-is) nie znalazłem migania. Automatyczne porównanie sąsiednich klatek w obszarach HUD, prawej kolumny przycisków i lewego dołu: 0 pojedynczych klatek z dziurą (na 452 klatki), w starej 5 na 104. Kilka klatek do obejrzenia: `nowa-walka-klatki.jpg`, klip `nowa-karta-walka-10s.mp4`.
- Pouczeń w tym przebiegu nie było (skrypt je wyłącza), więc pouczenia w nowej wersji okiem niesprawdzone.

## Uwaga do skryptu

W pełnym przebiegu 7 wariantów na starej wersji (`stara-7-wariantow.json`) walkę rozegrał tylko pierwszy wariant (as-is). W każdym następnym: „the run stands”, czas gry stoi na 0.0167, `walked: 0`, więc ich 60 fps nic nie mówi. To samo z `no-world` w obu pomiarach powyżej. Wygląda na to, że po `Page.reload` gra nie startuje drugi raz (w `open` widać m.in. `turn-note`, `sheet full`).
