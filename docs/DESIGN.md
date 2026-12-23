# ZGŁOSZENIE NR 48213 — design brief

Working title: **Zgłoszenie** ("The Ticket"). A browser ARPG for one thumb on a phone, played in
Polish. The voice is Stanisław Lem's: the sober clerk who believes in the procedure
(*Dzienniki gwiazdowe*: planets with one stupid law, time loops; *Cyberiada*: constructor
robots, pompous machines, beasts that only probably exist). The **setting is today**: the
bureaucracy is no longer a ministry, it is a helpline chatbot, an app store, a paczkomat, a
cookie banner, a community-standards shadowban. Lem's register applied to 2026 life.
From the "space fantasy" tradition we take two things: classes with a hard identity, and hard
tech plus one inexplicable weird thing. Nothing else is borrowed. No clones.

This document is the source of truth for every agent working on the game. Read the sections your task names (see Contents below); builders get their sections in the brief.
Language of code, comments and docs: English. Language of the game: Polish, through i18n.

---

## Contents (read only the sections your task names)
- 1. Pillars
- 2. Platform and controls
  - 2.1 Pouczenie (the first lessons), 2.1b Stopniowe udostępnianie (one new thing at a time)
- 3. Visual anchor and the ban list
  - 3.1 Anchor
  - 3.2 Rules (hard)
  - 3.3 Ban list (if you are about to do one of these, stop)
  - 3.4 What a fight looks like, 3.4b What a skill looks like: cut paper
  - 3.5 How the look is verified
- 4. World: the run
  - 4.0 Rooms, 4.0b The office on the page (devices, referrals, narada), 4.0c Zgłoszenie dnia
  - 4.1 The base, the tunnel, pause and save (the Diablo structure)
  - 4.2 The campaign frame and page content (built in M2; the numbers that later slices rely on)
- 5. Combat
  - 5.1 Base numbers (now)
  - 5.2 Claims and rebuttals (now), 5.2c Tok instancji and the appeal
  - 5.3 Status effects as internet behaviour (now)
  - 5.4 Spór (bosses; two comments per boss, three replies in the margin, 5 s window)
  - 5.5 Existence coefficient (family *Wygenerowane*, §6)
  - 5.6 Aiming (celowanie)
- 6. Enemies
- 7. Loot and items
- 8. Progression
- 9. Death, economy, narration
  - 9.1 Death: one of three outcomes, chosen at random when you lose all racja
  - 9.2 Economy (base screen between runs)
  - 9.3 Narration
- 10. Heroes
  - 10.1 The fourth and fifth skills (through permissions; three of five on the pads)
- 11. i18n
- 12. Voice guide for Polish text
- 13. Scope for the first playable (tonight) and backlog
  - First playable, in build order (each step leaves the game runnable)
  - Planned next (decided 2026-10-18, in this order)
  - Backlog
- 14. Sound (phase after the first playable; design is final, build later)
  - 14.1 Where each source is used
  - 14.2 Ban list
  - 14.3 SFX (all synthesized in Web Audio from noise, clicks and short plucks; no samples)
  - 14.4 Music profiles (one per planet, chosen from the seed and the family mix)
  - 14.5 Implementation notes
  - 12.1 Editorial rules added after the first voice pass

---

## 1. Pillars

1. **Diablo loop, honestly.** Kill, loot, compare, equip, level, bigger numbers, boss. It must be
   fun with the absurdity switched off.
2. **Absurdity reaches every system.** Not only the writing. Combat, loot, progression, death,
   economy, narration and the world itself each carry one absurd rule that is also a real mechanic.
3. **It looks like an annotated printout, not like a game.** Ink on paper. See §3.
4. **One thumb, in bed.** Portrait. Tap to move. Nothing requires two hands or precision.
5. **Polish first, i18n from day one.** Every string lives in a language file. Procedural text
   is grammar-aware (gender agreement).

---

## 2. Platform and controls

- Mobile browser, installable PWA, works offline after first load.
- **Orientation: landscape only** (the player's decision, 2026-12-23). The manifest asks for a full screen held
  sideways; in a mobile browser the tap on *Rozpocznij* asks for the full screen and the landscape lock
  (`ui/turnNote.ts takeScreen`). Where there is no lock (iOS), an upright window gets one notice over everything
  ("Zgłoszenia rozpatruje się w poziomie") and the run waits on the pause sheet. There is no portrait layout to maintain;
  portrait CSS that is left is dead weight, not a promise.
- **Steering: joystick or tap**, setting "Sterowanie: joystick / dotyk". Joystick is the
  default in landscape, tap is the default in portrait; either works in either orientation.
  - *Joystick*: floating. It appears where the thumb lands on the steering half of the screen
    (left half; mirrored for left-handed), drawn as two ink circles (base and knob) with a
    hatched dead zone. Direction steers, distance scales speed (dead zone 12%). Releasing
    stops. Auto-attack keeps working while moving.
  - *Tap*: tap on the page = walk there. Hold = keep walking toward the finger. An ink "x"
    marks the tap.
- **Auto-attack** the nearest enemy in range, always, standing or moving. The player never
  taps enemies.
- **Pads.** Three skill pads under the right thumb, drawn as circled margin notes with a word
  label. The Załączniki (inventory) pad sits bottom-left in tap mode and moves to the top
  right under the HUD in joystick mode, so the steering half stays clear. Left-handed mirror
  swaps halves and pads.
- **Landscape layout.** HUD form top-left (compact, two lines), page header (clause) top
  centre, Załączniki/update line top-right, joystick or tap area on the left half, skill pads
  bottom-right (Q W E in a row on a desk), the dodge to their left, the newest footnote alone on a slip at the foot that
  leaves when it has been read, the page plan (you, the way out) under the HUD, the inventory and form sheets as
  two-column pages.
- The camera shows at least 700 units of height in portrait and 520 in landscape (844 x 390
  shows about 1125 x 520, so the page fills the width and figures read a third larger);
  enemy entry waves are placed in the actual view rect.
- **Two margin buttons on the HUD form**, on its top edge where no thumb rests: *Wstrzymaj*
  (pause) and *Tunel* (the service tunnel, §4.1). Pause stops the loop and opens a sheet styled
  as a form: Wznów, Ustawienia (orientation, steering, volumes, night edition, left-handed),
  Zakończ zgłoszenie. The Android back button opens the same sheet; it never leaves the app.
  Tunel opens the tunnel with one tap, no confirmation.
- **A pad is tapped or held.** Tap = auto cast. Hold and drag = aimed cast (§5.6), release to
  fire. A skill without an aim mode casts on release like a tap.
- **Desktop (keyboard and mouse, S29; mouse play 2026-11-28).** The phone controls stay as they
  are; touch and pen never take the mouse path. The mouse plays Diablo-style when "Celowanie"
  is *mysz* (unset = *mysz* once a fine-pointer mouse moved; an explicit choice is saved): a
  click or hold on the ground, left or right button alike, walks there (hold keeps walking
  toward the cursor); a click on an enemy walks to it until it is in reach and the auto-attack takes it first until it
  dies (another click, the arrows or a stick let it go); Shift held = stand still and attack (the auto-attack takes the enemy in reach nearest the cursor); Alt = walk to
  the point even over an enemy. A click still opens a station, the kiosk, a stop or the gate.
  The browser's right-click menu is held back everywhere except in text fields. Keys: *Q W E*
  the three skill pads in slot order, *R* the ultimate, *Spacja* the dodge, *1* uses the held potwierdzenie (like
  *F*), *2–3* kept for later usable items; the arrows steer like the joystick at full speed
  (WASD does not steer: W is a skill). In the base *1–6* open the stations and *Enter* sets off. *Esc* opens or closes the pause sheet (and closes any
  open sheet first), *I* the Załączniki, *T* the Tunel. Keys do nothing while a sheet, card or
  form has focus except Esc. In *mysz* a pad key aims at the cursor (kierunek = hero to cursor,
  wskazanie = the cursor point clamped to range, auto skills unchanged), drawn while the key is
  held with the same dotted ink preview as a drag and fired on key release. In *auto* a key
  casts like a tap and mouse clicks keep the tap-mode meaning. When a keyboard has been seen,
  each pad shows its key letter in Space Mono in the pad's corner (11 px at least, ink, no box).
- No pinch. No double-tap. No long menus mid-run. Walking over loot picks it up. Tapping an
  item on the ground shows its card first (not built yet).
- Must run at 60 fps on a mid-range phone with ~60 moving SVG elements. Entities are `<g>` with
  a `transform`, never rebuilt per frame. Filters on a few group nodes, never per element.

### 2.1 Pouczenie: the first lessons (2026-12-23)
The core rule (a claim is answered from the pad with the same sign) was told by a footnote that slid away in the first fight. It is now taught once, when it
is first needed, with the world held (`ui/lesson.ts`): a dark sheet with windows cut in it shows the opponent, the claim, the hero and the pad, and a line in the
colour of the argument is drawn from sign to sign. The pad (or its key) is the only way on, so the first riposte of a new player always lands. The first raised
blow is taught the same way with *Unik*. Walking is a hand on the ground after 1.4 s of standing still; it holds nothing. *Znam procedurę* skips all of it;
Ustawienia, *Pouczenia* gives it again. A blow whose red patch lies behind the hero is not taken for the lesson; and whoever raises a blow in front of the hero is drawn over him
for as long as the arm is up (`enemyFigures.ts`, depth rank 2). Taught steps are kept in `settings.lessons`; a file with a Historia is taken to know them.

### 2.1b Stopniowe udostępnianie: one new thing at a time (2026-12-23)
The player's first evening on a phone: "ilość rzeczy na start przytłacza". A new file begins with one argument, the basic answer and the way
out, and each further thing is opened when there is a use for it (`world/features.ts` the list, `world/opening.ts` when):
- **In the first ticket**: the second argument after 7 answered (or on page 2), the third after 15 and on page 2 at the earliest, at least 22 s
  apart and never in the middle of a crowd. Each is handed over on a card with the world held (`ui/lesson.ts grant`). The bag comes with the first
  thing in it, Potwierdzenia with the first one held, the plan of the page on page 2: these only with a footnote.
- **After the first closed ticket**: kiosk and biurko in the town, copiers and shelves on the pages; the courts from the first row of three; the tunnel once the
  ticket is under way. **After the second**: notice board, referrals and naradas, the posts of the przystanki. **After the third**: paczkomat and
  przystanki. Reputacja 3 opens the kiosk early; a parcel or a post that waits opens its stand.
- **Losing never closes anything**, and a file begun before the list existed has everything (`opened` absent = open). The daily ticket too.
- Closed things are not shown greyed out: they are not there. In the town their places are staked out as empty lots.

---

## 3. Visual anchor and the ban list

### 3.1 Anchor
Daniel Mróz's ink drawings for the Polish *Cyberiada* editions (spindly, assembled, hatched
contraptions with too many small parts) and 1960s–70s sci-fi paperback typography
(Microgramma/Eurostile titles, monospaced computer type), applied to **today's objects**:
a paczkomat with legs, a smart fridge, a push notification with a mouth, a captcha. The game is
a **printout of your support ticket** about the planet, annotated by hand in ink. The player
walks across its pages. Modern things drawn in a 1965 hand is the look nobody else has.

### 3.2 Rules (hard)
The page is a **cut-paper poster** (since 2026-12-23): flat colour, thick ink contour, a cream edge around every figure as if cut
with scissors. It replaced the pale watercolour print because nobody could find the joke on it.
- **Flat paper, strong shapes.** Each location is one flat ground colour with four quiet hues for props (`render/palette.ts`).
  No grain, no stains, no wobble filter, no typed text printed on the ground: what is written on the page is there to be read.
  Night edition: the same sheets mixed down.
- **Colour is a rule of the game, never decoration.** Three loud colours belong to the arguments alone: orange with a hammer =
  mechaniczny, blue with § = regulaminowy, yellow with ? = egzystencjalny. An enemy wears the colour of its claim, the pad
  that answers it wears the same colour and sign, so does the hero's reply and a boss's three replies. An answered enemy turns
  grey. The sign repeats the colour for those who do not see it.
- **Red is the player's and the stamp's** (`#b3261e`): the ring under the hero, racja, stamps, the raised blow on the ground, the way
  out (the folded corner, the arrow at the edge of the screen), the one main button of a form. One red button per form.
- **Thick contour.** Figures 3–4 units, props 2–2.5. No gradients, no glow, no drop shadows; a flat darker ellipse under a figure.
- **Type is large.** Claims 17+ css px, the hero's reply white on ink 19, notes 17 on a desk and 14 on a phone; nothing the
  player needs is under 11 px.
- **Things get drawn, not spawned.** An enemy appears by having its strokes drawn in
  (`stroke-dasharray`/`dashoffset`, 200–400 ms). Loot appears as a card sketched into the margin.
- **Things get crossed out, not exploded.** A dead enemy is struck through by the editor's pen
  (two quick strokes), gets a handwritten "skreślono" (elites and bosses only, 5.4b) and fades as if erased. No particle burst.
- **Hits are ink.** A hit leaves a small ink blot that dries. A crit is a larger blot with 3–5
  splatter dots. Blots are pooled (max ~20).
- **Stamps are events.** Level up, run start, boss death, death: a rubber stamp slams onto the
  page (scale 1.4→1.0 in 120 ms, slight rotation, red, uneven coverage via mask). Stamp texts
  are modern: ZWERYFIKOWANO, ZAWIESZONO, ZAKTUALIZOWANO, ZGŁOSZENIE PRZYJĘTO.
- **UI is a printed form annotated by hand.** The HUD is a typed form: labels in monospace,
  underlined blanks, values typed in. Racja (HP) is also a hand-drawn ink line that gets struck
  through as it drops. Tooltips are footnotes at the bottom of the page, numbered. Item cards
  are plates with captions ("Ryc. 7. Pieczątka serwisowa, wariant «Odmowa»").
- **Typography.** Titles, stamps, boss names, screen headers: `Michroma` (Microgramma look,
  uppercase, tracked). HUD, labels, values, buttons, forms: `Space Mono` (regular/bold/italic).
  Narration, footnotes, item descriptions, reviews: `EB Garamond` (regular/italic/semibold).
  All bundled in `public/fonts/` (OFL). Never load fonts from a CDN. Never any sans-serif.
- **Motion is modest.** No screen shake over 2 px. No slow-motion. No chromatic aberration.
  No bloom. Camera follows with a slight lag (the page is being turned toward you).
- **Icons are drawings.** Skill buttons are small ink drawings in a circled margin note, labeled
  with a word. No icon font. No emoji anywhere, including text and commit messages.

### 3.3 Ban list (if you are about to do one of these, stop)
- Dark/black backgrounds with glowing neon lines; cyan/purple/magenta palettes; any gradient.
- Rounded "glass" cards, blur backdrops, drop shadows, hexagon HUDs, "sci-fi" bracket corners.
- Emoji. Icon fonts. Material icons. Any symbol that looks like a chat app, **even though the
  content mocks chat apps**: a notification is drawn in ink, never rendered as a real UI toast.
- Inter, Roboto, Arial, system sans. Orbitron, Audiowide, any "futuristic" display font other
  than Michroma.
- Particle bursts, bloom, lens flares, screen flashes, big camera shake.
- Progress bars with rounded ends and gradient fills. Use a struck-through ink line or a typed
  number with a hand-drawn underline.
- Generic fantasy/sci-fi naming ("Plasma Rifle of the Void"). Item names must read like a
  product listing written by a clerk who has never seen the item.
- Any text written by an AI that sounds like an AI, unless it is the Asystent speaking in
  character (§9.3), and even then in Lem's sober register, never in marketing tone.

### 3.4 What a fight looks like
The claim hangs over the enemy on cream paper in italics with its badge. The hero's answer is a black balloon by the hero, white
letters, with the same badge; it lies over every stroke and stamp it causes. At most three claims speak at once. The dispute is also
written at the foot of a desk screen (claim struck, answer, "na temat × n").

### 3.4b What a skill looks like: cut paper (2026-12-23)
"Skille wyglądają słabo i mało efektownie." Each skill is one idea from office and appliance life, cut from paper in the colour of its argument, large, with the
thick contour and the cream edge of a figure: a spin cycle throws laundry, a paragraph falls as a sheet, a compass needle sweeps. It is held for 3–6 poses
at about 12 a second (`render/castFx.ts` the drawings, `render/cutPaper.ts` the scissors and the player), reaches exactly as far as the skill does, and
comes from the hand of the hero (`heroes/castSource.ts`). Force is size, contour and the held pose, never glow, flash or particles; the ban list
holds. What lies on the ground (rings, sheets) is painted under the figures (`#under`), what flies over them in `#fx`.

### 3.5 How the look is verified
Quick staged looks: `node scripts/shot-rework.mjs a`, `shot-fight.mjs a [seed]`, `shot-sheets.mjs a` (into `shots-rework/`).
Every agent that touches rendering or UI runs `npm run shot` (Playwright, bundled Chromium) and
inspects the PNGs in `shots/`. The lead rejects any screenshot that violates §3.2 or §3.3.
"It works" is not done. "One look tells who is who, what they claim and which pad answers" is done.

### 3.6 The cover
A living poster (`ui/coverScene.ts`): hero and phenomenon stand on a hill under a sun and argue, five exchanges in a loop, claim, reply,
strike. The first thing the player sees is the game's one joke and its one rule. One red button.

---

## 4. World: the run

- A run = one **planet**, one **regulamin** (its terms of service, one absurd clause that is a
  real modifier), 4–6 **pages**, one **boss** on the last page. 10–15 minutes.
- **Pages.** The world is the printout of your ticket thread. Each page is a rectangular area
  (roughly 3×4 screens). Page edges are walls (the paper simply ends; walking into the edge
  nudges you back with a tiny marginal note "margines"). An exit on one edge, drawn as a folded
  corner, turns to the next page: page-turn sweep (old sheet slides away, 400 ms), new page
  drawn in. Pages are linear for now; one optional side page ("załącznik") may branch off with
  a paczkomat or the shop.
- **Pages as levels (2026-11-30 quality pass; numbers in `src/balance/level.ts`, reasoning in
  reports/LEVEL-direction.md).** A run page is 2400×3000 units (about 2×6 landscape screens);
  the boss page, the finale page and the base stay 1200×1600. A page is 4–6 zones (rooms, yards,
  corridors from the location's layout kind) on a winding route from the entrance to an exit
  that is not in sight of the entrance, with one or two dead-end side zones holding the points
  of interest (elite pack, guarded teczka cache, seals, events, the stop post). Enemies stand in
  packs of 4–7, the first zone is quiet, about 2.2× the old page's count in total; enemies
  farther than 900 units are dormant and nothing outside the view is drawn. A small ink plan of
  the sheet in the HUD shows visited zones, the hero and the exit once seen. Kill xp ×0.6 and
  common drops ×0.65 on these pages keep a ticket's rewards near the old ones. Old bookmarks
  resume at the entrance of their page.
- **Obstacles** are inked: blots, coffee rings, a stapled-on note, a torn corner, a QR code
  drawn by hand (a grid of hatched squares), a sticky note. Enemies path around them.
- **Regulamin** is chosen at run start, shown as the "Akceptuję" screen (one button, you cannot
  decline; declining shows the same screen again with the note "Aby kontynuować, zaakceptuj
  regulamin."), printed as the page header of every page, and applied through the `laws`
  module. Implement at least 6:
  - *Parzystość* — "Na tej planecie wszystko występuje parami, włącznie z nieszczęściem."
    Enemies spawn in pairs. Loot drops in pairs (second is a worse "wariant").
  - *Grawitacja doradcza* — "Grawitacja ma tu charakter zalecenia." Move speed +30%, knockback
    ×3, enemies drift.
  - *Godziny konsultanta* — "Konsultant dostępny pon–pt 8–16. Poza godzinami obsługuje Cię
    bot." The run has a clock cycling every 40 s (30 s consultant, 10 s bot). During bot time
    enemies deal no damage and take none, and every player action is answered by a scripted
    bot footnote ("Rozumiem. Czy chodzi o: a) fakturę, b) dostawę, c) inne?").
  - *Czas wsteczny* — "Po 17:00 czas płyni wstecz." After 5 minutes, enemies walk backwards,
    XP is subtracted from the *next* level's requirement instead (net positive; the form says
    otherwise).
  - *Wymagana aktualizacja* — "Twoja broń wymaga aktualizacji." Weapon deals −50% damage until
    you accept the update, which drops from the first elite. The update also installs one
    unwanted feature (a random minor downside affix with a footnote "Nowość!").
  - *Nie przeszkadzać* — "Na planecie obowiązuje tryb nie przeszkadzać." Skills double the aggro
    radius (they make noise); auto-attacks are silent.
  - *Opłata serwisowa* — "Każde zwycięstwo podlega opłacie serwisowej." Every kill costs 1
    gwiazdka; loot quality +1 tier.
  - *Ciasteczka* — "Ta strona używa ciasteczek." Every page starts with a cookie banner over the
    map; "Akceptuję wszystkie" = enemies are "spersonalizowane" (+1 elite, +loot), "Tylko
    niezbędne" = fewer enemies, less loot. The banner reappears if you stand still for 30 s.
  - *Weryfikacja dwuetapowa* — "Wyjście wymaga weryfikacji dwuetapowej." The exit asks for a
    code; the code arrives as a footnote "SMS" 6–12 s after you request it; enemies keep coming.
- **Missions.** The planet picks an enemy family mix (§6), like acts in Diablo. The run start
  screen is the ticket header: ticket number, planet name (procedural, e.g. "Planeta
  Dwudziesta Trzecia (Nieprzyjemna)"), regulamin clause, dominant family, "Szacowany czas
  rozpatrzenia: 12 minut".

---

### 3.9 Costumes (2026-12-23)
Heroes are the most colourful things on a page. Each wears flat colours of its own (`dyes`, `legDye` in `heroes/<id>/figure.ts`): Pralka mint and plum,
Konsultant violet, Petlowiec rose and sea-green, Kartograf bottle green and leather, Nalesnik baked batter. Never orange, blue or yellow (arguments) and never
red. The cream cut edge lies behind the whole figure, never between its parts. The player's own figure is drawn over everybody and their bubbles. Copies are
faded. What lies on a page is coloured too: notes and clips from the sheet's hues, spilled ink violet, coffee brown. The plan of the page shows
every room, those visited in the colour of their floor.

### 4.0 Rooms (2026-12-23)
Each zone of a run page is a room: its own flat floor from the sheet's hues, one of five bold floor prints and its name painted on the floor in Michroma
(`world.room.<location>.0-7`, dry office humour, at most three lines). Cells outside the rooms are cut out of the paper; whoever leaps there is set
down in the nearest room. A click walks round things (`world/route.ts`, A* over the colliders); the red arrow follows the same road. The view leans
ahead of the walk. Encounters: `LEVEL_DENSITY` 2.5, up to three packs a room; common xp and drops are cut to match.

### 4.0b The office on the page (2026-12-23)
What the player decides during a ticket. Nothing here needs a new button.
- **Urządzenia** (`world/devices.ts`): three on an ordinary page, two on the boss's. The hero sets one off by coming up to it when there is somebody
  to work on. *Regał* falls on the nearest enemies the hero is not standing with (75% of a common enemy's racja); *numerkomat* stands up to nine of them in a line
  that waits 4.5 s (a straight blow then hits them all); *kserokopiarka* gives two copies of the hero for 14 s; *niszczarka* drags everybody near into itself
  for 3.4 s; *poczta pneumatyczna* carries the hero to the other end and back, as often as they like. The rest work once.
- **Skierowania** (`world/referrals.ts`): the folded corner asks where the case goes. Three cards, one of each risk (a breather, a gain with a price,
  trouble worth having), each a promise and its price in one line; the next page is made to match. Nine departments. The same seed offers the same cards.
- **Narada** (`world/meeting.ts`): a table in a room. Coming up to it closes a tape round it; three points of the agenda come in one after another,
  the third with a titled guest; then one of three things is picked, the worn one written under each for comparison. By referral, or on 22% of middle pages.
- The choice cards (`ui/choice.ts`) take a tap, a click or 1/2/3 and ignore the first 0.42 s, so a blow is never taken for a choice.
- **The arrow leads to what opens the gate** while the corner is shut (a folder or a crown by the arrow), then to the corner. Everything a gate waits for lies on
  the floor of a room; `world/reach.test.ts` walks to it on many seeds.

### 4.0c Zgłoszenie dnia (2026-12-23)
One ticket a day, the same for everybody: the date gives the applicant, planet, clause, pages, gear and the first two updates to pick (`world/daily.ts`). Three
pages, critical priority, about ten minutes. It has its own mode: no bookmark, no tunnel, nothing goes into a case file and a death costs nothing but the attempt.
The score counts kills, answers to the point, the longest row, the highest court, pages, the win and the seconds left; deaths take away. Six grades from
*Odrzucono z przyczyn formalnych* to *Postawiono za wzór*. The book keeps the best of each day, a week strip and the days in a row; the result can
be copied as text. The same applicant or planet never comes two days in a row.

### 4.1 The base, the tunnel, pause and save (the Diablo structure)
- **The base is a street** (2026-12-23): the hero lands at the left, six stations stand in one row along the road (tablica, biurko,
  kiosk, paczkomat, urzędnik, przystanki), each with a black name plate, and the road ends in the red corner W DROGĘ at the right. The
  whole street fits the screen. The same six stand in a menu along the foot with one line on what each is for, and one red button that
  sets off, so nobody has to walk to find out where to go (`world/base.ts`, `render/stations.ts`, `ui/baseMenu.ts`). Each form's
  header has its station's colour. The plate in the street says what the stand is for, not only its name ("KIOSK, kupno i sprzedaż"), on a phone
  as on a PC.
- **"Teraz"** (2026-12-23): over the menu one sentence says what is worth doing now, the stand it means has a red frame in the menu and a red arrow over it in
  the street: a stand just opened, then a ticket to report, a parcel to fetch, otherwise the road (`world/errand.ts`). New stands wear NOWE until they are
  looked at; those not opened yet (2.1b) are staked-out lots without a plate.
- **Every planet has a base**: a small walkable page (about one screen) where the ticket is
  processed on the ground: a landing spot, a village or a town depending on the planet, with its
  own slice of the absurd story. Fixed stations drawn as objects: the Sklep (a kiosk), the
  Asystent's desk (history, profile, resume or open a ticket), the paczkomat (deliveries,
  later), the settings as a notice board, and the base end of the tunnel. Walk up to a station
  and tap it to open its form. Built S10: the planet's **clerk** (Referent) stands by the desk as
  a station of its own (`urzednik`): a tap opens a short sheet of three lines, no dialogue tree;
  the notice board also lists the side tickets (§4.2). No enemies. The base page is generated from the planet seed like
  any other page, with its own obstacles; the run's pages follow it. The current base screen
  becomes the form that opens from the desk.
- **Tunel serwisowy** (town portal). The margin button on the HUD (§2) opens a tunnel on the
  page: a hole cut in the paper with the handwritten note "c.d. na stronie __". Walking into it
  takes you to the base; the other end stays open there. Walking back puts you on the same page,
  at the same spot, with the page **exactly as you left it**: enemies, their racja, loot on the
  ground, statuses, the clock. The tunnel then closes behind you (the hole is repaired, a strip
  of tape drawn over it). Free, no cooldown, no scrolls: a simple game, a simple design. Opening
  a second tunnel closes the first. Dying closes it.
- **Pause** stops the loop (music switches to "muzyka na czekanie"). The pause sheet: Wznów,
  Ustawienia, Zakończ zgłoszenie (back to the base with the run bookmarked, see below; the desk
  then offers "Wznów zgłoszenie nr …").
- **Save like Diablo 3.** The character (level, ranks, gear, bag, gwiazdki) is saved at every
  page turn, every tunnel use, on pause, on Zakończ and on `visibilitychange`. The world is
  saved as a bookmark only: planet seed, page index, clause, clock. Resuming after a close or a
  Zakończ regenerates the page from the seed: enemies back, floor loot gone, racja full, and a
  footnote says the ticket was reassigned to another consultant. The exact-state return belongs
  to the tunnel within one session only.
- **Przystanki** (waypoints, S21a, player 2026-10-19). A run has a stop (a timetable post, its
  timetable struck out) on page 1 and on every second page after it (page indices 0, 2, 4, ...;
  never the boss page's exit corner). Walking over one registers that page index on the character,
  per planet, with a footnote; registering is saved at once. The base gets a station, the stop
  board, listing the registered stops of every open planet (closed planets included; not past
  `CAMPAIGN_LAST`). A tap prints a fresh ticket for that planet (its campaign plan when it is the
  current planet, else a travel plan, the priority last chosen) whose exit leads straight to that
  page, as a bookmark does: enemies new, nothing carried over. The page count is at least the
  stop's index + 1. Inside a run, tapping a registered stop takes the player to the base without
  holding the run (unlike the tunnel): the run is settled as a Zakończ, so the bookmark points at
  the stop's page and the desk offers "Wznów zgłoszenie" from there.

---

### 4.2 The campaign frame and page content (built in M2; the numbers that later slices rely on)
The rationale is in PLAN §3, §7, §8 and STORY; this is what shipped and what the story slices
build on. Data lives in `world/campaign.ts`, `world/content.ts`, `world/quests.ts`, `world/npc.ts`.
- **Campaign**: nine planets in three acts, one record per planet (dominant family and mix, law
  pool, base layouts, location types, hosted set, page range, boss = the family boss of the
  dominant phenomenon in a planet variant, STORY §4). The next ticket is the next planet; after
  the last one (`CAMPAIGN_LAST`: 3 at the MVP, then 6, then 9, STORY §2) the return ticket to
  planet 1 is the finale; after the case, zgłoszenia dodatkowe and free travel to closed planets.
  Per character: current planet, closed list, cards seen. Cards: opening page, chapter card, the
  red rewritten card; one tap skips.
- **Priority** (difficulty) on the ticket: Niski / Normalny / Wysoki / Krytyczny, unlocked at
  levels 1 / 1 / 8 / 18; scales enemy racja and damage, tier weights, XP, gwiazdki, loot tier and
  item level (ITEMS §5.1). First-guess numbers until S16.
- **Characters**: a roster of case files; each has its progress, bag and personal archive (40);
  one shared Archiwum (40) moves items between them; export/import of the whole save.
- **Page content**: teczki 0–2 per page (tap, walk, open: one item of the page's ilvl, often
  gwiazdki, sometimes a potwierdzenie); pieczęcie 0–1 per page, six timed buffs of 40 s
  (pilność speed, kontrola crit, argument meter gain, obieg loot tier, zwolnienie z opłat = the
  paragraphs' price waived for 30 s, wypoczynek racja regen); one zdarzenie at most per page
  (formularz under fire, przesyłka to a door, audyt), never on page 1 or the boss page.
- **Elites**: packs (leader + 2–4 minions sharing the aura, bracketed) and named elites (2–3
  affixes, a recorded name, at most one per two pages, a guaranteed nietypowy+ drop).
- **Side tickets** at the board: four templates (kill N of a family, fetch N, reach page N,
  deliver), at most three active, two procedural offers per planet plus the planet's hand-written
  ones (STORY §5); rewards stars, a permission card, potwierdzenia; items only as an awizo (S18).
- **Karta osobowa**: the character sheet from the desk and the HUD's Reputacja line.
- **Recovery** (built S5, rule in PLAN §8): potwierdzenia drop by rank, vacuum 90, heal 25% or
  held up to 5 (tap or auto-use under 15%), regen 2%/s after 4 s out of combat. No potions.

What M3 added to the frame (built S11a–S16; the per-planet content is STORY §8):
- **The exit is always open** (player, 2026-10-19): the base opens with the plan accepted at the
  last priority; a bookmark is the exit's destination; story locks are **page gates** in a page's
  exit corner, at most one per planet, lifted by a teczka carried, a named elite struck or the
  boss struck, with a figure (NPC primitive, no nameplate) and two Asystent footnotes. Never on
  the first planet of an act.
- **Planet modules** (`src/world/planets/p<N>.ts`): clerk, side tickets, boss variant (variant
  line under the name, planet Spór table, one data change), location types with ≥6 drawn props
  each (`src/render/locations/`), `locationSplit` steering types to pages, `headline` (the first
  campaign ticket on an unclosed planet prints the headline clause; travel and extras roll the
  pool). Cards take `story.p<N>.*` with the hero's line and fall back to placeholders.
- **The finale**: the final ticket is one page, planet 1's base struck through, three phases
  (family forms with the footnote duel; the hero's face; existence from right Spór replies),
  the stamp SPRAWĘ ZAMKNIĘTO, a unique not yet held, the final footnote held alone on the slip.
  Not saved mid-fight: a bookmark restarts it at phase 1. First-meet notes are off for Anomalia
  bodies.
- **On-ramp**: five once-only footnotes on a character's first ticket (walk, attack, rebut,
  update, potwierdzenie), never wrong. **Balance numbers** live in `src/balance/*` and are tuned
  from `npm run balance` (a plain bot: auto aim, no dodging), never by ear.
- **No page bosses**: one planet boss per run; the named elite is the mid-run boss (ITEMS §6).

What M4 added to the frame (built S17–S21; the errata are SKILLS §6 and ITEMS §12.9–13):
- **Sets and paragraph uniques** (ITEMS §4): six sets, pieces are rzadki with a `setId` and a
  paperclip; 2/3-piece bonuses with a joint footnote; one hosted set per planet (none on the
  first planet of an act), the planet boss drops a piece 35%, the Sklep offers one 10%; ten
  uniques each carrying +1/+2 ranks and one § 2/§ 3 of a skill, unlocked while worn, stats only
  on another hero; a won Spór lifts the best drop one tier ("Komisja przychyliła się").
- **Sinks and the post** (ITEMS §6.4, §7.3, §8): Reklamacja at the Sklep and the in-run kiosk
  (one affix re-rolled, once per item per planet, struck and retyped); the bin at 10% of list;
  every zestaw piece, unique and 30% of rzadki from a common, elite or named elite arrives as an
  awizo (kiosk page in the run, else the base paczkomat, 15 gwiazdki, returned to sender after
  two runs); *w wersji darmowej* only by post; side-ticket items only as an awizo from the
  Komisja. The **named rank** (gwiazdki 12–18, the family's permission card when not held, the
  zestaw column) is the mid-run boss's drop.
- **Five heroes at ten skills** with § 1–3 each, **three ultimates** (12/24/36, a chooser on the
  Karta and in Konfiguracja), **ten passives** (the seventh is the rule, always on, never
  offered; 8–10 are update-form entries). Ultimates are never aimed (placed by cluster); the
  only slow is *do weryfikacji*; the ultimate record is 8 s and a summon it leaves may outlive
  it; specialization columns partition the ten skills (SKILLS §6.1).
- **Hero quirk hooks** read through `heroes/quirks.ts`, never by hero id: `priceCut` (the kiosk
  fee), `dealtMul`, `enemySpeedMul`, `racjaBracket` (the HUD bracket), `onSkim`; a hero's own
  zones and summons draw through `zoneParts`/`summonParts`. The footnote slip can **retract** its
  last line (`footnote:retract`, struck in red, kept struck in the history).
- **The bot aims** (`BAL_AIM` auto / claim / nearest, `BAL_LOADOUT`): the Konsultant's gap was not
  aiming (55% either way) but thin damage on the aimed kits; the player left Konsultant and
  Kartograf numbers as they are (2026-10-26). `npm run new-hero <id>` scaffolds a hero that passes
  the whole gate, and `--remove` takes it out.
- **Passive slots** at 10/20/30/40 were struck by the player (2026-10-26); passives stay permanent picks.

What M5 added to the frame (built S22–S24; the per-planet content is STORY §8.8–8.11, the
review's rulings §8.12):
- **Akt II as planned**: planets 4–6 (Przekierowana, Pilna, Nagrywana) with three new location
  types (miasto 17 drawings incl. five storefront props, centrum 9, archiwum 8) and three reused
  (biuro, serwerownia, parcels look); `locationSplit` as a page index or an array; the first
  campaign ticket's `headline` set per record (not always `lawPool[0]`). Weryfikacja on planets
  4 and 5 (racja 260; a drawn part: `BossVariant.grid: 'koszyk'` with `hintKey`), the act's new
  body **Ankieta** on planet 6 (`BossId`, `PLANETS[5].boss` set explicitly, `BOSS_FAMILY`,
  `bossBodyOf` so Spór, AI and figures ask which body a boss wears without importing the boss
  logic). Two gates: a named elite "Doręczyciel" at a parcels wall (planet 5, page 3) and a
  teczka "nagranie rozmowy" at the default band (planet 6, page 4); `spawnGateElite` names the
  elite from the run's planet. One item-paying hand-written ticket (planet 5 a: a set piece rolled
  from the character seed when the reward is sent, delivered as an awizo).
- **The Ankieta fight** on existing primitives: the Weryfikacja grid generalized to a row of five
  with two outcomes (1 star 1.5 s = zablokowany 3 s; 5 stars = +10% racja; unanswered 6 s = two
  Przypomnienia and a new row), phase 2 at half racja draws the row round the player. Racja 300
  after the bot. Bosses and their summons never carry elite affixes.
- **Elite affixes by act**: `eliteIdsFor(planet)` adds *oddzwaniający* (returns once 4 s after its
  strike at 30% racja as a new body with the same seed, not named; the strike is re-inked over it,
  `enemy:returned`) and *dwuetapowy* (a claim of two steps; the bubble text is the bracketed
  `enemies.claimStep.*` variant so a step is a new bubble; `enemy:rebutted` fires on the break
  only, per-hit counters still pay each step). Rule from the M5 review: pools **accumulate** from
  the act's first planet onward (S26 widens the Akt II pair to planets 4–9).
- **`CAMPAIGN_LAST` 6** and the red "Sprawę wznowiono" card (kind `reopened`, stamp WZNOWIONO,
  once ahead of the planet 4 chapter card, never over the finale card; the flag is cleared when
  shown and saved); `cloneCampaign` keeps `cards.finale`. The finale lines no longer count planets,
  so the rise to 9 is the constant alone. No `// SEAM:` left in src.
- **Measured** (S24 bot, level 14, Normalny, the S19–S21 kits): no hero dies on planets 4–6, the
  lowest racja seen 0.74 of max; boss fights 19–31 s; the Konsultant's tickets stall the bot
  25–38% (a pathing question, not his numbers). Whether Akt II Normalny is too soft is a player
  question (STATUS "Needs the player"); no number moved at the review.
- **Not built, where it went**: the Ankieta's star fill and the paper feed, the planet-4
  second-instance biuro props, the archiwum reels, the Spór cards over the survey row (S28);
  `solvedKey` and the wider affix pool (S26); two text fixes (S25 voice).

---

## 5. Combat

Every fight is an argument. HP is **Racja** ("being right"). Damage is an **argument**. A crit
is **argument nie do odparcia** (×2, bigger blot). Healing is **przyznanie się do błędu** (rare).
Death is **utrata racji**. Dodge is **unik od tematu**.

### 5.1 Base numbers (now)
- Three damage types, each with resist/weakness per enemy family:
  **mechaniczny** (hitting things), **regulaminowy** (terms, policies, forms, verification),
  **egzystencjalny** (doubt, arguments about whether something exists).
- Diablo-2-flavored: hit chance from **pewność siebie** (attack rating) vs **upór** (defense),
  damage ranges, resist as percent capped at 75. All formulas in `combat/damage.ts`, unit-tested.

### 5.2 Claims and rebuttals (now)
- Each enemy carries a **claim** (teza): a short text in a hand-drawn speech bubble above its
  head, and a type (one of the three). Claims are from a per-family list, e.g. a notification
  claims "Twój koszyk tęskni" (regulaminowy), a fridge claims "Wymagam aktualizacji"
  (mechaniczny), a generated beast claims "Istnieję według 87% użytkowników" (egzystencjalny).
- A hit whose damage type **matches the claim's type** is a **rebuttal** (riposta): it crits (×2), the bubble is struck through, the hero
  says the answer written for that very claim (`combat.dispute.reply.*`), and the pad is back almost at once. Answers in a row count
  ("na temat × n") and feed the Argument meter. A skill of another type is **nie na temat**: normal damage, full cooldown, a dry note.
- **Any skill can sit on any pad and the pad gives it its type**: pad 1 mechaniczny, 2 regulaminowy, 3 egzystencjalny. A chosen paragraph
  that names a type of its own wins and recolours the pad (`heroes/skills.ts padType`, `heroes/argument.ts`). What a skill does never
  depends on the pad. The pad that has something to answer pulses; a tap aims at the enemy it answers.
- Claims rotate on elites every 8 s (the bubble is redrawn). Common enemies keep one claim.
- The player's claim: a hero has a **default type** (auto-attack) and skills of specific types,
  so matching is a choice of which button to press, not a menu.

**The answer and the jury (2026-12-23).** The balloon by the hero carries the whole joke: the claim struck out in small italics, the reply under it.
There is no second copy at the foot of the screen. A row of 3, 5, 8, 12 and 20 answers is judged by a jury of three that rises from the corner away
from the pads (`ui/jury.ts`): a head of section, a recording clerk and a cactus standing in for a member on leave. The cactus always gives 6,0.

### 5.2c Tok instancji (2026-12-23)
A row of answers to the point carries the case up: I instancja at 3 (quicker step), II at 5 (an answer is heard by those standing round, 40% of its blow),
Sąd Najwyższy at 8 (every blow +25%), Trybunał at 12 (an answer gives back 4% racja), ostatnia instancja at 20 (the pads come back in 0.3 s). Each keeps what the
lower ones gave. An answer beside the point sends the case one instance back, not to zero; the row waits while nobody disputes it.
**Apelacja**: from the second instance on, each court won brings the other side in from the edge of the view (3 to 6, titled ones from the Trybunał), at most every
9 s, every 16 s while the last instance is held, never past 16 awake and never during a narada. The better the player argues, the harder the room argues back.
Code: `combat/instance.ts`, `ui/office.ts`.

### 5.3 Status effects as internet behaviour (now)
- **zablokowany** — stun. The enemy's drawing gets a hand-drawn padlock scribble.
- **wyciszony** — cannot use skills (player) / cannot use special (enemy). Bubble is crossed.
- **zgłoszony** — takes +30% damage for 6 s. A small red "!" is stamped on the drawing.
- **przeczytane, bez odpowiedzi** — taunt: the affected enemy chases only the taunter.
- **do weryfikacji** — slowed 50%; the enemy is drawn with a dotted outline until it "verifies".
- Each is a plain data record `{kind, remaining, source}` in `combat/status.ts`, with a single
  renderer that adds/removes one marker `<g>` per status.

### 5.4 Spór (bosses; built 2026-10-18)
- At each boss phase the boss posts a **comment** (a bubble with a 1–2 line claim). Three
  **replies** appear as buttons in the margin, each with a type; one matches. A wrong reply
  costs 10% racja and a footnote "Odpowiedź nie na temat". The right reply opens a 5 s window of
  ×2 damage against the boss and strikes the comment through. Only bosses, once per phase,
  skippable by just fighting.
- Phases: the first comment is posted 1.5 s after the boss is on the page (phase 1), the second
  on the boss's phase change (`boss:phase`: Prototyp at half racja, Weryfikacja when its grid is
  solved, Hipoteza when confirmed). Two comments per boss, six in all, each with three replies
  in a per-boss list; the matching reply is placed at random (seeded).
- A comment stays up 12 s, then is erased without penalty; the boss's death erases it. The
  reply buttons sit in the margin next to the footnote slip, typed in Space Mono as boxed form
  buttons with the reply's type in small type under the text. A reply once chosen closes the
  prompt: the wrong one is struck in red where it stands, the right one stamps ODPOWIEDZIANO
  on the comment and the bubble is struck through.
- The comment is the boss's own voice: a user comment under a post, sober, 1–2 lines, no
  exclamation marks (DESIGN §12). Replies are short clerical sentences in the hero's register,
  one per damage type, and the wrong two must be plausible, never jokes that explain themselves.
- The window multiplies the player's damage against that boss only (not summons' targets other
  than the boss, not other enemies). It stacks with a rebuttal crit.

- The three replies are cards along the foot of the screen in the colours and signs of the pads (`ui/spor.ts`); the notes step aside.

### 5.4b The raised blow and the dodge (2026-12-23)
- A melee enemy raises its blow for 0.45 s (a boss 0.6 s): it leans back on a red patch of ground. Whoever has left its reach by then is
  not hit (`systems/combat.ts`).
- **Unik od tematu** (`systems/dodge.ts`, Spacja or the pad *Unik*): a short leap in the direction of the walk, untouchable while it lasts.
- Figures keep a distance (`STAND`, `ELBOW`) so a crowd stands around the hero and not on them.
- **Kolejka** (`enemies/turns.ts`): four melee opponents argue at arm's length (five from planet 4 on or on *krytyczny*, one fewer
  beside a boss). The rest stand in a loose ring, facing the hero, and step in when a place is free; an elite waits less. Skills and
  ripostes still reach the ring. Shooters and bosses do not queue. A footnote remarks on the queue once a run.
- **One thing speaks at a time** (`render/quiet.ts`): the hero's riposte has the floor. While it is on the page claims keep off it and one
  fewer speaks, stamps under it fade, new stamps and pencilled words are set down where they cover the least. Only the nearest elite has
  its adjective written, a device shows its plate from 300 units, *skreślono* is written over elites and bosses only, an appeal is
  stamped on the strip of the instance. Do not add a margin note for what the form already says.

### 5.5 Existence coefficient (family *Wygenerowane*, §6)
An enemy exists at `e ∈ [0.3, 1]`, changing every few seconds (flicker: stroke opacity and
dasharray follow `e`). Damage dealt to it ×e; damage it deals ×e. A hero skill or item can
"potwierdzić istnienie", setting e=1 for 4 s.

---

### 5.6 Aiming (celowanie)
Every skill declares an aim mode in its hero definition; the pad behaves the same for all:
**tap = auto cast**, **hold and drag = aimed cast**, release to fire, drag back onto the pad to
cancel. A skill without an aim mode ignores the drag and casts on release like a tap.
- *auto*: the best target in range: an enemy whose claim type matches the skill's type (a
  rebuttal) before the nearest one. Wirowanie, Pranie wstępne, Przybycie przed wyjazdem, Spór,
  Czy mogę jeszcze w czymś pomóc, Pętla.
- *kierunek*: a direction. Drag sets it; a tap uses the joystick direction, or the direction to
  the auto target. Drawn while held as a dotted ink arrow from the hero. Odwirowanie,
  Przekierowuję, Triangulacja.
- *wskazanie*: a point within range. Drag moves it; a tap uses the auto target's position.
  Drawn while held as a dotted ink circle of the skill's area at the point. Proszę czekać (a
  target), Teren nieistniejący, Korekta.
A 4th and 5th skill per hero unlock through permissions (§8), three of five on the pads: §10.1.

---

## 6. Enemies

Three families; a mission mixes them with one dominant. Every enemy is procedurally assembled
from drawn parts, so no two are identical, but families are recognizable at a glance.

- **Urządzenia** (smart devices; the Cyberiad contraption, today). Bodies: fridge, robot vacuum,
  smart speaker, router, printer, a paczkomat column; legs: stilts, wheels, treads, a single
  spring; heads: a camera lens, a periscope, a small screen drawn as a hatched rectangle;
  decorations: antennas, cables, a tiny "smart" label. Each has a **serial number** and one
  **factory defect** printed in a footnote on first meeting; the defect is its weakness
  ("Wada fabryczna: lewa noga zamontowana w prawo. Skutek: obraca się przy każdym trafieniu.").
  Resist regulaminowy (they do not read the terms). Weak to egzystencjalny (a device told it
  might not exist stops to think). Claims: "Wymagam aktualizacji", "Nie znaleziono sieci",
  "Dostępna nowa wersja". Boss: **Prototyp**, a device with all the parts.
- **Powiadomienia** (notifications). Push notifications with legs, an envelope with a mouth, a
  badge with a number that grows, a telegram that runs. Tiers escalate: *Przypomnienie* →
  *Ostatnia szansa* → *Twój koszyk tęskni* → *Konto zostanie usunięte*. A tier left alive for
  20 s escalates to the next (redrawn, stamp sound). Resist mechaniczny (you cannot punch a
  notification). Weak to regulaminowy (answered with a policy). Claims are their tier names.
  Boss: **Weryfikacja**, a captcha: it asks "Czy jesteś robotem?" and spawns a 3×3 grid of
  hatched squares on the floor; standing on the squares that contain "hydranty" (drawn) for 2 s
  stuns it; otherwise it summons Przypomnienia while alive. Planet 6 (the last of Akt II) has the
  act's one new boss body instead (player 2026-10-19): **Ankieta**, the satisfaction survey, a
  clipboard on stilts that draws a row of five star squares; 1 star files a complaint (it is
  blocked), 5 stars thank it (it heals), an unanswered row summons Przypomnienia. Plan STORY
  §8.10, built S24.
- **Wygenerowane** (the generated ones). Cyberiad's probable beasts, today: creatures that exist
  in proportion to their likes. A dragon drawn in dotted line, a thing that is mostly legs, an
  "ewentualny" bear, a hand with seven fingers. They flicker with the existence coefficient.
  Resist egzystencjalny (used to being doubted). Weak to mechaniczny (a hit makes them real for
  a moment, which is lethal to them). Claims: "Istnieję według 87% użytkowników", "Zweryfikowane
  przez społeczność". Boss: **Hipoteza**, e=0.3 until the player stands in its drawn outline
  for 3 s to "confirm" it, after which it is e=1 and furious. Planet 9 (the last of Akt III) has
  the act's new boss body instead (proposed S25, STORY §8.15, built S27 unless the player
  objects): **Wizualizacja**, the picture that stands in a file in place of an observation, a
  framed drawing on an easel that exists at 0.4 until the player stands 2 s on a marked
  observation post (then e=1 for 6 s and blocked for 3); an unanswered post summons two
  Wygenerowane; from half racja two posts are marked, one generated (dotted), which heals it.

Elites carry one affix from a small list with Polish grammar (*zweryfikowany*, *sponsorowany*,
*nieuchronny*, *domniemany*) mapped to a mechanic (aura, speed, extra racja, teleport). Pools
grow by act and never retire (STORY §8.12): Akt II added *oddzwaniający* and *dwuetapowy* from
planet 4 on; Akt III adds *niepotwierdzony* (every 6 s exists at 0.3 for 2 s) and *polubiony*
(10% less damage taken per other enemy within 200 units, 40% at most) from planet 7 on (STORY
§8.16, S26).

---

## 7. Loot and items

Slots: **broń**, **nakrycie głowy**, **odzież**, **przyrząd** (instrument/trinket),
**dokument** (a second trinket slot that only holds papers: terms, certificates, screenshots).

- **Generation.** Base item + 0–3 affixes, tiers: *zwykły*, *nietypowy*, *rzadki*, *unikatowy*
  (hand-written uniques with a story footnote). Names are generated from templates **per
  language with grammatical gender**: `base.gender` + affix forms `{m,f,n,pl}`. Never
  concatenate adjectives without agreement. Polish listing style puts the adjective *after*
  the noun: "pieczątka serwisowa", "stempel serwisowy". Modern base items: pieczątka serwisowa,
  czytnik kodów, ładowarka, kabel (różny), dongle, odkurzacz ręczny, kask kurierski, kamizelka
  odblaskowa, karta lojalnościowa, zrzut ekranu, regulamin (dokument), certyfikat (dokument).
- **Reviews (claimed vs actual).** Every non-unique item shows **opinie**: a star rating and the
  claimed stats ("4.8, 213 opinii zweryfikowanych"). Equipping starts a trial: after N kills
  (5/10/15 by tier) the **faktyczne** stats are revealed and replace the claimed ones. Most
  items are honest ±10%. 15% have bought reviews (worse), 5% are "niedoceniony" (better). A lying
  item gets the footnote "Opinie nie znalazły potwierdzenia w użytkowaniu." The Konsultant
  trials items twice as fast.
- **Compatibility.** Items of tier *rzadki* and up have one **like** and one **dislike** tag
  (tags: *papier*, *metal*, *wątpliwość*, *hałas*, *porządek*, *chaos*). Two items that like
  each other grant a small "zestaw" bonus printed as a joint footnote. Two that dislike each
  other: the newer one is **niekompatybilny** ("Ten przedmiot nie jest kompatybilny z Twoim
  urządzeniem.") and sits in the slot doing nothing until the other is removed or you buy an
  **adapter** (costs gwiazdki, a dongle drawn on the card).
- **Free version (rare affix only).** Items with the affix *w wersji darmowej* are strong, but
  after M kills the trial ends: the item keeps working at −40% and starts **showing ads**: every
  30 s a footnote advertisement appears ("Reklama: Przeglądaj planety bez ograniczeń."). Buying
  the item out (gwiazdki) removes the ads. Never a general rule.
- **Przesyłka (rare).** Some drops are not items but a **delivery notice**: the item has gone to
  the page's paczkomat. Walking to the paczkomat and tapping it requests the code; the code
  arrives as an "SMS" footnote 6–12 s later; enemies keep coming. Rare items only, max 1 per page.
- **Cards.** The inventory ("Załączniki") lists items as numbered plates with small ink drawings
  generated from the base type. Comparison with the equipped item is a two-column typed table
  with deltas handwritten in red.

---

## 8. Progression

- XP is **reputacja**. Level up triggers an **AKTUALIZACJA**: a typed changelog "Poprawki błędów
  i usprawnienia" with three **nowości** (§ 1, § 2, § 3), each a skill or stat upgrade. Pick one;
  the others are "usunięte w przyszłej wersji".
- Some entries **wymagają uprawnień**: an item (permission) that drops from a specific family.
  Without it the entry is visible but greyed and stamped "BRAK UPRAWNIEŃ".
- Once per run you may **zgłosić problem z aktualizacją**: reroll the three entries.
- Skill upgrades per hero are a short list (5 skills × 3 ranks, the 4th and 5th skill's first rank
  gated by a permission, §10.1; + 6 passives). Stat upgrades:
  +racja, +pewność siebie, +upór, +resist to a type, +trial speed, +gwiazdki per kill.

---

## 9. Death, economy, narration
### 5.2b Posters in the fight (2026-12-23)
- **Torn, not faded**: the struck are crossed out, then ripped in two along the pen with the white fibre showing (`render/tear.ts`);
  at most seven at once, the rest are erased as before.
- **The parties** (`ui/posters.ts`): the first time a boss comes near, both sides are shown face to face on a torn sheet, with one dry
  remark (`combat.parties.remark.*`). The run stands still for 2.6 s; a tap or any key moves on. Once per page.
- **The final argument**: an ultimate opens with a strip across the page, the hero large and the argument by name; 0.6 s of stillness.
- Neither poster shows in the first 45 s of a run.
- **The boss's line** stands in ink right over the three reply cards (`.spor-ask`), not over the boss: question and answers are read in
  one place and the figure stays clear. The right answer strikes it out.
- **The townsfolk of the base** (`render/townsfolk.ts`): a queue for the sign that says KOLEJKA, whose first reads it and goes to the end,
  and two strollers; they speak now and then (`screens.base.queue.*`), block nobody and carry no state.

- **An update is chosen by its picture** (`ui/updateArt.ts`): the skill's pad drawing on its argument's colour, a shield for a resistance, the
  hero for a trait. The picked card has a red edge (not yellow: yellow is an argument).
- **A station's sheet shows the station** large on its empty side (`stationArt`), and every item's plate is on the paper of its rarity.
- **The three deaths are drawn** (`ui/deathArt.ts`), the applicant's own figure down the left of the form: torn in two (zgłoszenie), on a
  closed arrow with the previous version (pętla), hung on a line by a peg (konto zawieszone, taken literally).

### 9.0 The closing protocol (2026-12-23)
A won ticket ends on a full-screen poster (`ui/closing.ts`) before the base: the hero large on the colour of the finding, the stamp ROZPATRZONO,
the finding with its comment (*Racja bezsporna / uzasadniona / większościowa / siłą rozpędu*, by the share of kills that were answers to the point
and the longest row), five rows of figures, and one exchange from this very run entered into the record. *Do bazy*, Enter, Space or Esc files it.
A run under a minute or five kills has nothing to report and shows none.


### 9.0b Zbiór orzeczeń (2026-12-23)
Every claim answered to the point enters a collection of 78 (three families of 24, and the full bench: the bosses and the elites' one line). It lies on the
desk as a full page: claims struck out over their ripostes, in three columns by argument, the rest blacked out as documents are. A claim cited 5 times becomes a
*linia orzecznicza* (its riposte +15%), 15 times a *linia ugruntowana* (+30%); a chapter without a gap pays 60 gwiazdek, once. A slip on the riposte says when a
claim rises. One collection for all case files; a daily ticket neither uses nor fills it, so that everybody argues it alike.

### 9.1 Death: one of three outcomes, chosen at random when you lose all racja
- **Zgłoszenie.** A ticket form appears: "Twoje zgłoszenie jest dla nas ważne. Szacowany czas
  oczekiwania: 4 minuty." The timer counts down absurdly (4:00 → 3:59 → 7:12 → 0:03 → done in
  ~6 real seconds). You return to base with character and items found so far; the run is
  stamped "ZAMKNIĘTO" and the planet is gone.
- **Pętla.** You return to the start of the current page with full racja, but a **copy of you**
  as you were (same gear, same skills, simplified AI) is left on that page as an enemy. Killing
  it drops one of your own items back. It argues with you via footnotes.
- **Zawieszenie.** You keep playing, shadowbanned. Stamp "ZAWIESZONO" on the HUD with the
  footnote "Przyczyna: naruszenie standardów społeczności (nie podano których)." Enemies
  ignore you (you are invisible to them) but you cannot pick up loot and deal −30% damage,
  until you find and file the appeal form, which the next elite drops. Dying again while
  suspended is a Zgłoszenie.

### 9.2 Economy (base screen between runs)
- Currency: **gwiazdki** (stars, the ratings people leave you). Dropped by enemies as small
  five-pointed scribbles.
- The **Sklep** is an app store drawn in ink. Prices are shown **without** the "opłata
  serwisowa", which is added at checkout (+20%, footnote "Cena nie zawiera opłaty serwisowej").
- The vendor **lies** about 1 in 6 items: you receive a **wariant** (different roll, same base)
  or the price differs. Revealed after purchase in a footnote; gwiazdki not refunded. A
  "Zgłoś problem" button records it; after 3 reports the store "updates" and the lie rate changes.
- **Office hours** inside a run: the Sklep exists on a page only during consultant hours (with
  the *Godziny konsultanta* clause, only during the lunch break; otherwise a fixed 2-minute
  window announced by a footnote). Outside hours a bot kiosk stands there and answers every tap
  with a scripted footnote.

### 9.3 Narration
- **Footnotes** are written by the **Asystent**, the ticket system's assistant. Sober, exact,
  and about 1 in 8 confidently **wrong** (misnames the enemy, miscounts, contradicts an earlier
  note); a later note corrects it: "Przepraszam za nieścisłość w przypisie 2." Triggers: first
  meeting of an enemy, an item picked up, a clause triggering, 40 s without a kill, a death,
  entering a page. The slip has a reading pace (`ui/notePace.ts`, 2026-12-23): a note stays alone 1.3 s and 24 ms a letter before
  the next is printed; at most two wait, the older ones go straight to the history sheet.
- **Historia zgłoszeń.** At base, past runs are listed as tickets. When the player dies, the
  entry for that run is **rewritten** on the next visit: crossed-out lines, a different outcome
  typed over, a note that the previous version was an error of the system.

---

## 10. Heroes

Four, all available from the start on a hero-select screen styled as a profile printout
("PROFIL UŻYTKOWNIKA", with a hand-drawn avatar frame and a "zweryfikowany" tick that is
crossed out). Each: 1 auto-attack type, 3 skills (typed, see §5.2) plus two more installed later (§10.1), 1 passive quirk.

1. **Pralka Emancypowana** — a washing machine whose firmware update gave it opinions; it filed
   for personhood (application pending). Melee tank. Auto: mechaniczny, short, slow.
   - *Wirowanie*: AoE mechaniczny around self, pulls enemies in slightly.
   - *Pranie wstępne*: foam shield for 5 s; enemies touching it are **do weryfikacji**.
   - *Odwirowanie*: dash dragging one enemy, drops it **zablokowany**.
   - Quirk: every 10th hit on her causes a *błąd programu*: a random skill fires for free.
2. **Konsultant Infolinii** — a helpline consultant who escaped the queue. Mid-range control.
   Auto: regulaminowy, thrown ticket, medium range.
   - *Proszę czekać*: target is **zablokowany** 1.5 s; a hand-drawn hourglass over it.
   - *Przekierowuję*: cone; enemies become **zgłoszony** and attack each other for 3 s.
   - *Czy mogę jeszcze w czymś pomóc*: self buff, +crit, every kill during it drops 1 gwiazdka.
   - Quirk: trials items twice as fast; sees devices' defects immediately.
3. **Pętlowiec** — a cosmonaut who arrived before departing. Summoner. Auto: egzystencjalny, a
   pointed remark, short-medium range.
   - *Przybycie przed wyjazdem*: summon a copy of yourself from another loop for 8 s (max 2).
     Copies auto-attack and disagree with you in footnotes.
   - *Spór*: all copies argue, AoE egzystencjalny around each copy.
   - *Pętla*: teleport to where you were 3 s ago, restore the racja you had then.
   - Quirk: on death outcome *Pętla*, the copy left behind is friendly for the first 10 s.
4. **Kartograf Planet Nieistniejących** — maps worlds that the navigation app insists exist.
   Ranged. Auto: mechaniczny, surveying shot, long range, pierces on crit.
   - *Triangulacja*: line shot piercing all enemies, damage grows per enemy passed.
   - *Teren nieistniejący*: mark an area; enemies inside are **do weryfikacji** and, if
     *Wygenerowane*, their existence coefficient drops to 0.3.
   - *Korekta*: short blink to a tapped point, leaves a "błąd pomiaru" decoy with
     **przeczytane, bez odpowiedzi** on nearby enemies.
   - Quirk: the page map is revealed on entry (others see blank paper as fog).

---

5. **Naleśnik** (idea: the player's daughter) — a flat, pancake-shaped asteroid that has applied
   to the Komisja ds. Kulistości for dwarf-planet status. The application was received and set
   aside. Pending a decision, it considers itself a dwarf planet. Hero id `nalesnik`. The first
   time it is chosen the Asystent notes: "Postać zgłoszona przez osobę niepełnoletnią.
   Zgłoszenie uznano." Identity: a roller and a gravity well. It walks by rolling on its edge
   (the fastest hero; the figure rotates while moving, pores and the folded edge make the spin
   readable) and attacks flat.
   Auto: mechaniczny, close range: it flips onto its other side onto the enemy
   ("przewrócenie na drugą stronę"), with an ink slap.
   - *Orbita* (kierunek): rolls along the line, bouncing off obstacles, mechaniczny damage to
     everything on the path; the first enemy hit becomes its satellite for 3 s (it circles the
     pancake at 70 units and attacks nothing else; **przeczytane** on the pancake as source).
   - *Grawitacja własna* (auto, area): for 2 s everything within 180 units falls toward it,
     loot included; enemies reaching the rim take egzystencjalny damage (falling onto a planet
     that is not one is hard to explain) and are slowed (**do weryfikacji**).
   - *Wniosek o status* (wskazanie): plants a small flag at the point; within 120 units the
     pancake is officially a planet: enemies entering are **zablokowany** 1 s ("oczekują na
     decyzję Komisji") and take regulaminowy damage; the pancake regains 4 racja/s inside.
     One flag at a time, 8 s.
   - Quirk, *równowaga hydrostatyczna*: from 90% racja it is flat and projectiles skim off it
     (−30% projectile damage taken); below one third it rounds up for 5 s (+20 upór, immune to
     knockback, figure drawn rounder) and the Asystent notes that the application is being
     reconsidered.
   Drawing: a disc with pancake pores as craters, a folded edge, one small planted flag, a
   dotted orbit ring with a pebble satellite. Paint hue: ochre. Profile line: "Naleśnik.
   Planetoida spłaszczona. Wniosek o uznanie za planetę karłowatą przyjęto i odłożono.
   W oczekiwaniu na decyzję uważa się za planetę karłowatą."

---

### 10.1 The fourth and fifth skills (through permissions; three of five on the pads)

Every hero has five skills. Skills 1–3 are on the pads from the start. Skills 4 and 5 are
**zainstalowane przez aktualizację**: they appear in the AKTUALIZACJA as entries "Nowa
umiejętność: <name>" and their first rank **wymaga uprawnień** of one enemy family (the card
that family drops, §8); ranks II and III of them are free, like any skill's. The pads hold three
skills at a time. When a new skill is installed the form asks "Przypisz do przycisku" and shows
the three pads with the words they carry; picking one puts the new skill there, the displaced one
goes off the pads; "Później" leaves the pads as they are. The pause sheet (run and base) has a line
"Umiejętności" that opens the loadout: five rows (name, type, rank in roman numerals, the one-line
description; not-yet-installed skills greyed with "nie zainstalowano"), each with the pad numbers
1 2 3; tapping a number moves that skill onto that pad (if it was on another pad, the two swap).
Always exactly three different installed skills on the pads. Cooldowns belong to the skill, not the
pad: a skill taken off a pad keeps cooling. Pralka's *błąd programu* fires a random installed skill,
on the pads or not. Saved with the character (§4.1): ranks and the pad assignment.

| Hero | 4th (uprawnienia) | 5th (uprawnienia) |
|---|---|---|
| Pralka | *Otwarcie bębna* (urządzenia) | *Wniosek o osobowość* (wygenerowane) |
| Konsultant | *Numer sprawy* (powiadomienia) | *Rozłączenie* (urządzenia) |
| Pętlowiec | *Już to było* (wygenerowane) | *Odłożony start* (powiadomienia) |
| Kartograf | *Skala 1:1* (powiadomienia) | *Legenda* (wygenerowane) |
| Naleśnik | *Pływy* (urządzenia) | *Księżyc* (powiadomienia) |

1. **Pralka Emancypowana**
   - *Otwarcie bębna* (kierunek, mechaniczny, 11 s): she opens the drum mid-cycle and the wet load
     flies out in a cone (reach 150, half-angle 35°): 1.3× damage, knockback 40 along the cone, the
     hit are **do weryfikacji** for 3 s (wet laundry has to be checked). Drawn: the cone sketch and a
     few wet strokes that land on the enemies and dry out.
   - *Wniosek o osobowość* (auto, egzystencjalny, 22 s): for 6 s she reads her application aloud.
     Enemies within 140 take 0.35× egzystencjalny damage per second and, if *Wygenerowane*, their
     existence coefficient falls to 0.5 (she has filed; they have not). She gets +20 upór for the
     reading. A ring that follows her, a pencil "§" on it. Footnote on the first cast: the
     application number.
2. **Konsultant Infolinii**
   - *Numer sprawy* (wskazanie, regulaminowy, 13 s): stamps a case number on the target: for 6 s it
     takes +35% damage from everything (a case with a number gets attention), 0.5× damage on the
     stamp. When it dies with time left the number is reassigned to the nearest enemy within 160
     with the remaining time (at most 3 handovers). Drawn: a small stamped number above the figure
     that follows it, like the hourglass.
   - *Rozłączenie* (kierunek, mechaniczny, 18 s): "Rozmowa została zakończona." A line (reach 220):
     the first enemy on it is cut off: thrown 180 units further along the line (stopped by
     obstacles) and **zablokowany** 2 s, 1.0× damage. If it is below 25% racja the call simply drops:
     it dies (normal death, normal drops). Drawn: a dotted line to the hit, cut by a short stroke, a
     struck "połączenie" word.
3. **Pętlowiec**
   - *Już to było* (auto, egzystencjalny, 14 s): casts again, for free, the last skill he cast
     other than this one (with its last aim); every live copy also casts it at its own position.
     With nothing to repeat: three pointed remarks fly at once (the auto, triple). The footnote
     insists it already said this.
   - *Odłożony start* (wskazanie, mechaniczny, 12 s): the capsule he arrived in finally leaves, and
     lands at the point 0.8 s later (a dotted circle counts down, then the capsule is drawn in
     falling): 2.0× mechaniczny within 90, knockback 60, the hit are **przeczytane, bez odpowiedzi**
     toward the Pętlowiec for 2 s. Obstacles do not stop it (it comes from above).
4. **Kartograf Planet Nieistniejących**
   - *Skala 1:1* (auto, regulaminowy, 16 s): for 5 s the map is at full scale: auto range +60%, every
     survey line pierces as if it had crit, and every enemy it crosses is **do weryfikacji** 1.5 s.
     Drawn: the measuring laser doubles its ticks; a "1:1" note on the HUD line.
   - *Legenda* (wskazanie, egzystencjalny, 15 s): a legend box at the point (radius 130, 4 s). Every
     enemy inside is given a wrong name by the legend (one margin label per enemy, from a short
     list) and, named wrongly, is **przeczytane, bez odpowiedzi** toward the Kartograf and takes
     0.35× egzystencjalny per second. Drawn: a ruled box with three legend lines at the point.
5. **Naleśnik**
   - *Pływy* (auto, mechaniczny, 12 s): its gravity raises a tide: a ring runs out from the rim to
     160 units over 0.4 s, pushing enemies out 70 and dealing 1.2× mechaniczny; loot inside is pulled
     in instead. The opposite of Grawitacja; the two chain. Drawn: the ring sketch, wider strokes.
   - *Księżyc* (kierunek, egzystencjalny, 20 s): launches a pebble moon in the direction; it settles
     on an orbit at 90 units and circles the pancake for 8 s (a summon, variant `moon`, 1.4 rad/s),
     striking every enemy it passes for 0.5× egzystencjalny (each enemy at most once per 0.6 s). A
     body with a moon is a planet in its own opinion: +10 upór while it lasts. One moon at a time.
     Drawn: the pebble on a dotted orbit, like the satellite but smaller and on its own ring.

Aim modes follow §5.6. Numbers scale with ranks like the first three (helpers.ts). Pad words are
one word where possible (Bęben, Wniosek, Numer, Rozłącz, Już było, Start, Skala, Legenda, Pływy,
Księżyc); the voice editor decides the final words.

## 10.2 Skill system (accepted 2026-10-18; the full proposal and rationale are in docs/PLAN.md §2)
- **Slots:** three skill pads plus a fourth **ultimate pad** drawn as a stamp pad, placed above
  the three in portrait and in the pad arc in landscape, plus the auto-attack. Loadout is set at
  the desk ("Konfiguracja" form) and at the pause sheet; paragraphs switch in the same places.
- **Categories:** podstawowa, ofensywna, obronna, użytkowa, ostateczna. 10–11 skills per hero
  (2 / 2–3 / 2 / 2–3) and 3 ultimates at levels 12 / 24 / 36. The desk form shows the
  categories; the rule of three (one per category on the pads) is recommended, not enforced.
- **Paragraphs (runes):** every skill and ultimate has § 1, § 2, § 3, one active. § 1 is the base;
  § 2 and § 3 are two different variants, each patching at most four fields (shape, aim, count,
  duration, type, status); at least one of the two carries a cost (racja, cooldown, or a
  self-status). Which one reshapes and which retypes is per skill (decided 2026-10-19 to match
  the built data). Unlock: § 2 at skill level + 6, § 3 at + 14, or by a
  family permission for the rare ones. The permission-gated fourth and fifth skills need the
  permission for their first rank only.
- **Ultimates: argument ostateczny.** No mana; skills run on cooldowns. The **Argument meter**
  fills from rebuttals (matching the claim's type), from kills more slowly, from a correct Spór
  reply by half, and drains slowly out of combat. Full meter = one ultimate. Each ultimate: at
  most 8 s, one stamp, one page reaction, radius at most 220 or the hero's own path; at most one
  ultimate per hero acts page-wide and only through a status.
- **Passives (cechy):** 10 per hero; the seventh is the hero's absurd rule, always on and never
  offered. The others are permanent update-form picks (Diablo 2 permanence, the form's
  "pozostałe zostaną usunięte"); there are no passive slots (player, 2026-10-26).
- **Progression:** levels 1–40 (MVP 1–30). Skills unlock by category on a schedule (level 1: one
  podstawowa and one obronna; one mobility and one obronna that works alone by level 3; one
  skill of each damage type by level 7). The aktualizacja form stays the level-up moment and
  offers the newly unlocked skill or paragraph plus two stat/passive entries.
- **Primitives:** skill effects are composed from a library (dash, aoe, cone, line, projectile,
  zone, summon, pull/push, status apply, buff, heal, teleport, decoy, hitscan, plus the three
  accepted additions: cooldown reset, deferred damage, echo). A skill is data plus primitives;
  a paragraph is a patch on that data. Hero code lives in one folder per hero with a registry;
  no code outside it names a hero id. `npm run new-hero <id>` scaffolds the folder.
- **Per-hero content:** docs/SKILLS.md is the accepted roster (names, categories, types, aim
  modes, unlock levels, paragraphs, ultimates, passives, loadouts, synergies, cross-hero rules).

## 10.3 Skill chart and specializations (Karta uprawnień)
There is no locking tree: any unlocked skill can be equipped. What gives the Diablo 2 feeling
of a tree is a **printed chart per hero**, the "Karta uprawnień", opened at the desk and from
the profile: skills, paragraphs and passives drawn as boxes on a form, connected by dotted lines
in unlock order, stamped ZATWIERDZONO when unlocked, greyed with BRAK UPRAWNIEŃ when gated.
On top of it, **three specializations per hero** (the three sample loadouts in docs/SKILLS.md
become their names, e.g. Pralka: Pralnia, Osoba, Serwis): a specialization is a column on the
chart; equipping at least two skills from one column grants its **capstone** (a small named
bonus printed at the column's foot, e.g. "Pralnia: Wirowanie pulls 20% wider"). Capstones are
the only exclusive choice: one column's capstone at a time. This keeps freedom and still makes
a build readable at a glance on the form.

---

## 11. i18n

- `src/i18n/` holds `pl/*.json` (source language) split by domain: `ui.json`, `items.json`,
  `enemies.json`, `heroes.json`, `laws.json`, `narration.json`, `forms.json`, `combat.json`.
  Other languages will be sibling folders. Missing keys fall back to `pl` and log once.
- `t(key, params)` with Polish plurals (one / few / many). Never pluralize with "s" in code.
- **Grammar for generated names**: a base noun carries `gender: "m" | "f" | "n" | "pl"`; an
  affix carries forms per gender. Adjective after the noun in Polish (per-language setting).
- Numbers, dates and the run clock are formatted per locale.
- English is NOT to be written now. Keys are English identifiers; values are Polish.

---

## 12. Voice guide for Polish text

Sober, official, exact, and therefore funny. The narrator (the Asystent) believes in the
procedure and has never once questioned a policy. Humor comes from applying the procedure to
the absurd, never from the text winking at the reader. No exclamation marks except in stamps and
in advertisements. No jokes that explain themselves. Short sentences. Passive voice welcome.
Vocabulary: today's service language in Lem's register — *zgłoszenie, weryfikacja, aktualizacja,
regulamin, konsultant, bot, opinie zweryfikowane, wariant, opłata serwisowa, standardy
społeczności, uprawnienia, kompatybilność, przesyłka, paczkomat, kod odbioru, szacowany czas* —
next to Lem's own: *egzemplarz, aparat, urządzenie, zjawisko, domniemany, ewentualny, kontrapcja*.

Examples of the right register (reuse the tone, not the sentences):

- Item card: „Ryc. 7. Pieczątka serwisowa, wariant «Odmowa». Stempel kauczukowy z rękojeścią.
  Deklarowana siła argumentu: 12. Opinie: 4,8 (213 zweryfikowanych). Opinie nie były
  weryfikowane.”
- Footnote: „¹ Urządzenie nr 4471-B zostało skreślone zgodnie z procedurą. Procedury nie
  odnaleziono.”
- Footnote (wrong, later corrected): „² Napotkano niedźwiedzia.” … „⁴ Przepraszam za
  nieścisłość w przypisie 2. Nie był to niedźwiedź, lecz coś, co według 87% użytkowników nim
  bywa.”
- Regulamin header: „Na Planecie Dwudziestej Trzeciej wszystko występuje parami, włącznie
  z nieszczęściem. Korzystając z planety, akceptujesz ten stan rzeczy.”
- Update form: „AKTUALIZACJA 1.4. Poprawki błędów i usprawnienia. Wybierz jedną nowość.
  Pozostałe zostaną usunięte w przyszłej wersji.”
- Enemy defect: „Wada fabryczna: lewa noga zamontowana w prawo. Podatność: obrażenia
  mechaniczne.”
- Death (zgłoszenie): „Twoje zgłoszenie jest dla nas ważne. Szacowany czas oczekiwania:
  4 minuty. Zgłaszający twierdzi, że zmarł. Zgłoszenie uznano za zasadne.”
- Incompatibility: „Przedmiot nr 14 nie jest kompatybilny z przedmiotem nr 9. Powód: hałas.
  Dostępny adapter.”
- Vendor lie revealed: „Sprostowanie: zamiast czytnika kodów wydano czytnik kodów (wariant).
  Gwiazdek nie zwraca się.”
- Bot hours: „Rozumiem. Czy chodzi o: a) fakturę, b) dostawę, c) inne?”
- Claim bubbles (short, no verbs needed): „Twój koszyk tęskni”, „Wymagam aktualizacji”,
  „Istnieję według 87% użytkowników”.

Wrong register (do not write like this): „Epicki blaster plazmowy! +50 do mocy! Zniszcz
wrogów!” — anything with exclamation marks, superlatives, or that sounds like a shop banner,
except inside an *advertisement* footnote, which is the one place marketing tone is allowed
and is funny precisely because the Asystent reads it out flatly.

---

## 13. Scope for the first playable (tonight) and backlog

### First playable, in build order (each step leaves the game runnable)
1. Scaffold, SVG renderer with paper + ink filter, loop, tap-to-move, camera, one page.
2. Four heroes, auto-attack, three skills each (typed), HUD form, status effects (§5.3).
3. Enemies: three families with procedural assembly, drawn-in spawn, crossed-out death, claims
   and rebuttals (§5.2), defects (Urządzenia), escalation (Powiadomienia), existence
   (Wygenerowane). One boss per family (Weryfikacja's captcha grid may be simplified).
4. Pages, page turn, obstacles, run structure, regulamin (6 clauses minimum), "Akceptuję" screen.
5. Loot: generation with grammar, cards, inventory, equip, reviews/trial, compatibility,
   free-version affix. Przesyłka if time allows.
6. Progression: aktualizacja with permissions and one problem report (reroll).
7. Death outcomes (3), base screen, Sklep with service fee/lies/office hours, Historia zgłoszeń,
   Asystent footnotes with wrong notes and corrections.
8. Save (localStorage), PWA, deploy to GitHub Pages, night edition toggle.

### Planned next (decided 2026-10-18, in this order)
All seven items shipped (paint, pause and save, tunnel, base page, aiming, 4th/5th skills,
Spór) except przesyłka/paczkomat deliveries, which is PRODUCTION S18. The plan from here is
docs/PRODUCTION.md (milestones M3–M7); STATUS.md records progress.

### Backlog
- Branching pages with side załącznik pages.
- Quests as ticket correspondence with the Asystent.
- More clauses, uniques, parts. English and other languages.
- Sound: keyboard clicks, notification ping drawn as a pen scratch, stamp thud. No music yet.
- Leaderboard as "Ranking użytkowników (nieoficjalny)".

---

## 14. Sound (phase after the first playable; design is final, build later)

Same method as the look: real anchors, a ban list, verified against them. Three sources,
mixed per stage: **A** the document's foley, **B** tape-treated hold music, **C** the page as a
punched roll. Conventional adaptive ambient is out.

### 14.1 Where each source is used
- **Menus, forms, footnotes, inventory, store, ticket, base: A only.** Quiet, dry, paper.
- **Combat: A sources with Diablo 3 weight.** A fight that is too quiet is worse than one that
  is too loud. Every combat sound is layered like an action-RPG hit: a **transient** (click,
  crack, pen snap), a **body** (a 60–140 Hz thump or a damped low pluck, 80–200 ms), and a
  **tail** (scratch debris, paper crackle, a short ring). The sources stay absurd (a pen, a
  stapler, a rubber stamp) but the mix gives them mass. Crits add a sub layer and a longer
  tail. Kills add a second, heavier stroke. Short hit-stop (40 ms) on crits and kills.
- **Music: chosen per planet by a sound profile** (see 14.4). B and C are the first two
  profiles; more come later (a heavy-metal planet is explicitly planned; its anchor and ban
  list get written when it is built, not improvised).
- **Mix:** SFX sit in front; music sits under (−10 to −14 dB relative), ducked a further 6 dB
  for 300 ms on kills and boss phases. Everything through one master limiter; nothing clips.

### 14.2 Ban list
Sawtooth or supersaw pads, big reverbs, chiptune square-wave bleeps, "sci-fi" whooshes and
risers, major/minor pop scales, four-on-the-floor loops, orchestral hits, sidechain pumping,
sample packs. No oscillator tone may be heard raw. A combat sound without a body layer.

### 14.3 SFX (all synthesized in Web Audio from noise, clicks and short plucks; no samples)
Menus and page (dry, light):
- footnote: one typewriter key; correction: carriage return "ding + zip".
- stamp (forms, confirmations): rubber stamp thud + tiny paper slap.
- loot card drawn, inventory open/close: paper slide, three quick scratches.
- page turn: a sheet lifted and laid down (two noise sweeps, 400 ms).
- page edge: a dull paper bump. Walking: nothing.
- bot hours: a hold-line beep (one telephone-band sine is the single allowed raw tone).

Combat (weighted, see 14.1):
- hit: pen scratch transient + 90 Hz thump body + scratch-debris tail.
- crit: longer scratch + sub thump (50 Hz) + blot "plop" + splatter dots as tail.
- kill: two heavy strokes (each with body) + pencil scribble tail as the figure is rubbed out.
- player hurt: a paper tear with a low body; low racja: the tear gets a faint hiss bed.
- skills: each hero has three distinct sounds from the same recipe (Pralka: drum spin, foam
  hiss, dragged box; Konsultant: hold beep stab, redirect zip, headset click; Pętlowiec: two
  overlapping remarks, a tape splice, a loop rewind; Kartograf: theodolite click-shot, dashed
  area hum, a pin pulled).
- enemy families: devices clank (metal body), notifications ping dry (damped pluck, never a
  chat-app ping), generated beasts sound like dotted lines: granular ticks with no body until
  confirmed (existence coefficient scales the body layer).
- boss: a low tape-motor hum under the whole fight; each phase a hard splice.

### 14.4 Music profiles (one per planet, chosen from the seed and the family mix)
- **Profile B: hold line.** Hold music the way the Studio Eksperymentalne Polskiego Radia
  (1958–) made tape music: loops, splices, wow and flutter, hiss, filtered noise. Framed as
  "Muzyka na czekanie, utwór nr 7". Default for Powiadomienia-dominant planets.
- **Profile C: punched roll.** The page's obstacle layout read as a piano roll (x = time, y =
  pitch class), so each page plays its own motif. Music box / barrel organ timbre
  (Karplus–Strong plucks, 2-op FM bells, slight detune), then a light tape treatment. Each
  planet picks a strange fixed scale (never major/minor). Default for Urządzenia planets.
- **Profile B+C** for Wygenerowane planets: the roll played through the hold line, with
  reversed fragments.
- **Variety inside a profile:** tempo, scale, loop length, filter band and splice rate are
  rolled from the seed, so two planets with the same profile do not sound the same.
- **Adaptation** (state → layers, crossfaded over 2–4 s), shared by all profiles:
  calm: sparse. Enemies near (>2): second voice, a fifth below, slightly late. Elite: splices
  begin, a reversed fragment every 8 bars. Boss: tempo ×1.25, hiss up, hard cut per phase.
  Bot hours: telephone band only + hold beep every 4 s. Czas wsteczny: the loop runs
  backwards. Zawieszenie: music ducked −12 dB, as if behind a door. Death: the mechanism
  slows to a stop, no sting. Page turn: a splice.
- **Planned profiles:** heavy metal (own anchor and ban list to be written), others as the
  map themes grow.

### 14.5 Implementation notes
One `AudioContext` unlocked on the first tap ("Akceptuję regulamin" is the natural unlock).
`audio/sfx.ts` (recipes as data: layers with type, frequency, envelope, gain), `audio/music/`
(profiles as modules sharing the adaptation layer), `audio/mix.ts` (buses: sfx, music, master
limiter, ducking). State in, sound out: `setState(flags)` from the run each frame; no sound
code inside game systems beyond emitting events. Everything renders from a seed with the run
rng fork 'music'. An offline render script (`npm run render-audio`) writes a 20 s WAV per
profile and state for inspection: peak and RMS levels, spectrum within band, no clipping,
every combat sound shows a body layer. Taste is judged by the player on the phone. Settings:
music and SFX volume, both persisted; defaults on.

### 12.1 Editorial rules added after the first voice pass
- Enemies are *przeciwnicy* in system text; *wrogowie* only when a form or clause is quoting
  the planet's own regulamin (the regulamin is allowed to be cruder than the Asystent).
- The death form counts every kill as *urządzenie* on purpose: the clerk generalizes.
- An elite affix's effect line is shared by every family, so it carries no gendered word
  (no "potwierdzony", no "mu"); gender lives only in the m/f/n/pl caption forms.
- A form that DESIGN says lies must keep lying (e.g. *Czas wsteczny*: "reputacja ujemna").
- One-letter words (w, z, i, a, o, u) never end a line. This is a typography rule for the
  renderer (bind them to the next word in `wrapText`/`wrapClaim` and in `t()`), not for the
  JSON, so tests that pin exact text keep passing.
- Skill names are nouns or noun phrases without end punctuation, so they compose into
  "{skill}, ulepszenie {rank}". The Konsultant's question is therefore printed without "?"
  on purpose; the Asystent notes it once as a clerical omission (backlog).
- Skill names are printed without quotation marks in running text, inflected as nouns
  ("Odnowienie Pętli krótsze o 1 s"), player decision 2026-10-26.
- Added at the M4 review (SKILLS §6.3): damage *taken* is "przyjmuje o N% mniej/więcej
  obrażeń"; damage *dealt* is "N uderzenia" (a multiplier of the weapon roll) or "obrażenia
  większe o N%". Kartograf's auto laser is *odczyt*; *Pomiar* is only the skill. A pad label may
  be the button's own word ("Oszczędnie"); a skill name stays a noun. Multipliers are written
  with a comma ("0,8 uderzenia"); four-digit numbers take no thousands separator.
