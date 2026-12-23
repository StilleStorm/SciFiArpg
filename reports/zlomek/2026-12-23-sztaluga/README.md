# Złomek, 23.12.2026 ok. 23:10: Canvas (easel) kontra rysunki (drawings), commit 8ff7017

Ten sam telefon co w `../2026-12-23/` (Android 14, HyperOS, Chrome 159, 2400x1080, 60 Hz), karta Chrome, poziomo. Build 8ff7017 z `vite preview` na PC studia przez `adb reverse`.
`node scripts/phone-probe.mjs --url http://localhost:4173/SciFiArpg/ --only easel,drawings,empty --seconds 8` → `zlomek-sztaluga.json`. Wszystkie trzy warianty rozegrały walkę (walked ok. 1050, 40 wrogów).

| wariant | fps | p90 ms | p99 ms | klatki > 34 ms | dropped | Layout ms/kl. | Paint ms/kl. |
|---|---|---|---|---|---|---|---|
| easel | 59,4 | 16,6 | 33 | 1 | 13 | 0,48 | 1,25 |
| drawings | 52,9 | 33 | 33,2 | 2 | 70 | 3,5 | 4,68 |
| empty | 60,5 | 16,6 | 16,7 | 0 | 2 | 0,11 | 1,58 |

Easel ma za to więcej GPUTask (ok. 10 ms/kl., pełne liczby w JSON).

Miganie: nagranie ekranu w trakcie wszystkich trzech wariantów; porównanie sąsiednich klatek w obszarach HUD, prawej kolumny i lewego dołu: 0 pojedynczych klatek z dziurą w każdym wariancie (511 / 445 / 514 klatek). Postacie i obrysy w easel ostre (`easel-zblizenie.png`), klip `easel-walka-9s.mp4`.

Punktu 3 (minuta zwykłej gry z pouczeniami, przewracanie strony) nie robiłem: Pjoter traktuje Zgłoszenie jako mały projekt poboczny i prosił, żeby nie robić za dużo. Pouczenia na telefonie są więc dalej niesprawdzone okiem.
