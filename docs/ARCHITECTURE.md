# Architecture (the contract builders code against)

Plain data, pure functions, one thin render layer. One `<svg id="stage">` plus an HTML overlay `<div id="ui">`; `window.__game` drives it from tests,
shots and the smoke script. Folder READMEs in `src/*/` say what each domain owns. Fonts: Michroma (titles, stamps), Space Mono (HUD, forms), EB
Garamond (narration, footnotes). Damage types: `mechaniczny | regulaminowy | egzystencjalny`. Folded through M5 (S1–S24); a new slice adds its section
at the end and the integrator folds it at the milestone end. Beyond the CLAUDE.md layout: `world/planets/`, `render/locations/`, `enemies/anomalia/`,
`narration/onramp.ts`, `balance/` (each below).

## Screens, phases, state
Router (`main.ts`): title -> profile (the roster, or the creation form when there is no case file) -> **`baza`** (the walkable base page of a planet)
-> **`run`** -> `baza`. Desk, ticket, Sklep, board, archive and settings are sheets (`openSheet`, one history entry); cards (`ui/cards.ts`) are modal
layers. `RunState` (`world/run.ts`, `createRun(seed, opts)`) is the one live state; `phase: 'base' | 'run'`. The base is the run it becomes:
`createRun(seed, {phase: 'base'})` holds `page` = the base page (900 x 700, `world/base.ts generateBase`), `base` (`BaseState`: layout, resume
bookmark) and `pageIndex` = the run page the exit leads to. Walking through the exit (always open; `world/pageTurn.ts enterPage` -> `beginRun`) flips
the phase and emits `run:started`. In the base: no clock, laws, spawns, fights, bookmark or `heroStep` (`heroBaseStep` cools the pads; `castSkill`
ignores them). While a tunnel holds a run, that RunState waits in `hold` (`createRunHold`, never copied) and a second, base-phase RunState is live;
`Game.adopt(held)` makes the held one live again. Other fields: rng streams `ai combat loot spawn`, `time`, `status` (`running | paused | dead`;
sheets and forms use `paused`), `modal` (law sheets), `turning`, `pages` (`Page.content?`: teczki, seal, event), `player`, `enemies projectiles
pickups summons zones`, `law`, `hero` (`heroes/state.ts`), `victoryAt`, `tunnel?`, `spor?`, `plan?` (`TicketPlan`), `mix`, `campaign?`
(`CampaignState`), `quests?` (`QuestState`, saved with the character), `buffs?` (`ActiveBuff[]`, seal stamps, run only, never saved). `MetaState`
(`save/save.ts`, SAVE_VERSION 3, localStorage `zgloszenie.meta`): settings, `stamps`, `runsCompleted`, the roster `characters: CharacterRecord[]`
(`{id, name, character, bookmark?, history, archive}`), `sharedArchive`, `activeCharacterId?`. The active record is **mirrored** at the top level
(`character` (`save/character.ts`), `bookmark` (`save/bookmark.ts`: ticketNumber, seed, pageIndex, lawId, clockS, planetName, pageCount, `plan?`),
`history`, `heroId`); `syncActive` folds the mirror into its record, `withMirror` the reverse, `toStored` is what storage and the archive file get.
`migrate` reads v3 and v2 (a roster of one); loading never throws. `Character` carries level, upgrades, gear, bag, purse, `potwierdzenia`, `pads`,
`paragraphs?`, `ultimate?`, `specialization?`, `ultParagraph?`, `campaign?`, quests. Roster (`save/roster.ts`, pure: meta in, `{ok, meta}` out; the
caller writes): `createCharacter(meta, heroId, name='')` (`'hero' | 'full' | 'duplicate'`), `selectCharacter`, `deleteCharacter` (shared archive
stays), `moveItem(meta, {zone, index}, to)` (`Zone = 'bag' | 'personal' | 'shared'`, caps 20/40/40; `'noCharacter' | 'missing' | 'full' | 'same'`),
`rosterOf`, `activeRecord`, `itemsIn`, `zoneCap`, `cleanName`, `nextCaseName`; `MAX_CHARACTERS 8`, `ARCHIVE_CAP 40`, `NAME_MAX 24`.
`ui/rosterStore.ts` is the only UI file on that API (codes -> `ui/rosterModel.ts errorText`). `go('profile')` first runs `settleForRoster()`.

**Entity kinds** (`entities/types.ts`, all `{kind, id, x, y, r}`): `player`, `enemy` (family, tier, claim, defect, elite, boss, runtime bag `rtOf()`:
`affixes, packOf, packSize, named, age, returned?, survey?`), `projectile`, `pickup` (item plate, gwiazdki star, permission card, or `potwierdzenie`
slip), `summon` (copy, decoy, ghost, `moon`), `zone` (`teren`, `hourglass`, `wniosek`, `legenda`, `start`, `numer`). Radii match the drawing
(`ENEMY_SCALE` 1.2, `HERO_SCALE` 1.15, `CARD_SCALE` 1.3). Adding a kind: type + factory, array on `RunState`, a `Builder` (`create`, `patch`,
`drawInMs`), a case in `render/view.ts`.

## Loop and systems
`core/loop.ts`: fixed 60 Hz `update`, rAF `render`, `loop.after()` timers (never `setTimeout`), `pause()/resume()`, `freeze(ms)` (hit-stop).
`systems/step.ts` order (run phase): `contentPre`, law pre, statuses, `movePlayer`, `tickDormancy` then enemy AI inside `withAwake`, `playerAttacks` + `enemiesAttack` (skipped in bot
hours), `heroStep`, `collectPickups`, `updateLoot` (with `tickRecovery`), `tickContent`, `trickleSpawn`, law post, `tickLaw`, `tickPageTurn`,
`tickTunnel`. Base phase: `movePlayer`, `heroBaseStep`, `tickBase`, `tickTunnel`. `systems/combat.ts applyDamage(s, bus, defender, amount, crit,
type?, credit = true)` is the only place racja changes (claims, existence, zgloszony, Spór via `enemies/hooks.ts modifyDamage`); pass `type` always;
`credit = false` for a blow that is not the player's (no meter). A blow on the player calls `systems/recovery.ts onPlayerBlow` first; `items/stats.ts
wearerDefence(p, combat rng)` is the defender block of every hit on the player. Formula in `combat/damage.ts`. Update queue (`progression/queue.ts`):
a level up only queues (`pendingLevels++`); the form opens on a calm page, a page turn or the HUD tap, never with a live boss, a sheet up, or after
the boss fell (`canOpenUpdate`). In the base only the HUD tap opens it.

## Law flags (`world/laws.ts`; neutral values when no clause is active; read unconditionally; run phase only)
| flag | read by |
|---|---|
| `spawnPairs`, `lootPairs`, `extraElites`, `enemyCountMul`, `lootMul`, `lootTierBonus` | spawn and loot code |
| `speedMul`, `weaponDamageMul` | `lawPre/lawPost` around the step |
| `knockbackMul` | `systems/combat.ts knockback`, Wirowanie pull |
| `botTime` | step, skills, summons, player projectiles, enemy shots, bosses, music |
| `noiseAggroMul`, `noisyUntil` | `aggroMul(state)` in `enemies/ai.ts` |
| `reversed`, `reverseAfter` | `tickLaw` pushes enemies back; HUD prints negative reputacja |
| `killCost`, `cookies`, `twoFactorExit`, `officeOpen`, `hours` | economy, `ui/lawSheets.ts`, kiosk |

## Events (`core/events.ts`; adding one to `GameEvents` makes the compiler check every use)
- Input: `skill:1|2|3`, `inventory`, `player:tap {x,y}`, `skill:aim {slot, mode, x, y, dx, dy}` (while a pad is held).
- Flow: `screen:changed {screen}`, `base:entered {layout, seed, number}`, `station:opened {station}` (biurko, kiosk, tablica, paczkomat, urzednik),
  `ticket:accepted`, `base:exit` (before the exit's `page:turn`), `run:started {seed}`, `page:entered {index, count}`, `page:turn {from, to}`,
  `page:edge {x, y, side}`, `run:ended {outcome}` (exactly once per run), `game:paused {paused}`, `run:bookmarked {pageIndex}`.
- Tunnel: `tunnel:opened {x, y, pageIndex}`, `tunnel:entered`, `tunnel:returned`, `tunnel:closed {reason: return | second | death | end | page}`.
- Combat: `attack:started {attackerId, attacker, x, y, tx, ty, ranged, laser?}`, `player:hit`, `enemy:hit|miss` (`enemy:hit.skill?`: the skill index whose non-free cast, or its projectile / Orbita roll, dealt it; `heroes/hitSource.ts withSkill/hitSkill`), `enemy:died {id, x, y, tier?,
  family?}`, `boss:died`, `boss:phase`, `enemy:rebutted|offTopic|escalated` (`rebutted` fires once per broken bubble: a two-step claim only on its
  last step), `enemy:returned {id, x, y}` (an oddzwaniajacy back once, a new id).
- Spór: `spor:posted {id, phase, commentKey, replies, params?}` (`params` interpolate the comment: the finale's `{number}`), `spor:answered {id,
  index, right}`, `spor:closed {id, reason: answered | expired | died}`.
- Hero: `skill:cast {slot, skill, free, aim}`, `ultimate:cast {heroId, ultimateId, x, y}`, `skill:fx {kind, x, y, x2, y2, r}`, `summon:expired`,
  `player:levelup`, `update:ready`, `player:died`, `player:unsuspended`.
- Presentation: `footnote {text, correction?}` (main prints `correction` as a correction), `footnote:added {n, text, correction}`, `footnote:retract`
  (main calls `Footnotes.retract()`: the last note struck in red, `.fn.struck`, kept struck in the history), `stamp {text, x, y, quiet?, away?: StampAway}` (`{x, y}` a figure kept STAMP_CLEAR off; with `up/down/downPx` a drawing the slanted frame must clear, the finale's desk)
  (`quiet`: audio plays no thud; `away`: a point it must not cover), `margin:note {text, x, y, ttl?}`, `law:trigger`, `law:ask`, `pickup:taken`.
- Campaign: `campaign:advanced {from, to, finale}`, `case:closed` (both from `settleCampaign` on `run:ended 'ukonczono'`).
- Elites: `elite:named {id, x, y, name}`, `elite:slain {id, x, y, name, minTier}` (no sound yet).
- Recovery: `recovery:taken {healed, held}` (0 healed = kept), `recovery:used {auto, healed, held}`.
- Page content: `content:opened {kind, id, x, y}`, `content:sealed {seal, x, y}`, `content:event {event, id, phase, x, y}`, `content:changed {id}`.
  Quests: `quest:changed {id, what: accepted|progress|ready|done|dropped}`.
- `Bus.recent(n = 10)`: the last events (ring of 40, minus `skill:aim`, `player:tap`, `enemy:miss`, `attack:started`) as text, for the bug dump.

## The base page, stations, the tunnel, pause and save (DESIGN 4.1)
`world/base.ts`: layouts from the seed and `PlanetDef.baseLayouts`, stations (`stationAt`, `labelBox`), `tickBase` (the exit is never locked:
  `base:exit`, then `page:turn`), `acceptTicket(s, bookmark?)` (repeatable), `bookmarkAllowed`, `arrivalKey`. A bookmark is the exit's destination
  (`createRun(..., {phase:'base', resume})` sets `pageIndex`); `takePlan` re-lays the base. `main.ts` settles a run held in the tunnel on `base:exit`.
  Stations open on a tap only (`Game.onTap` -> `station:opened`; targets >= 44 css px). `render/stations.ts drawBase(..., {header, planet})` returns
  `BaseView {frame(s), ink}`; `game.ts` passes `planet: questPlanet(s)`. Base HUD hides Tunel, Potw. and pads (`.pads.in-base`);
  `holdBase`/`releaseBase` around a station sheet. Board `ui/board.ts open(meta, quests?)`. Desk lines `[data-desk=...]`: Nowe zgłoszenie, `roster`,
  `karta`, `konfiguracja`, `osobowa`, `archiwum`, `export|import`. `go('settings')` opens pause + settings. `world/tunnel.ts`: pure `planOpen,
  stepTunnel, isOnHole, closeFor, fateOfHeldRun, createRunHold, carryPurse` (purse, bag, gear, awizos and the hero's progress changed in the base: permissions, potwierdzenia, updates, pads, paragraphs, ultimate, specialization), thin `openTunnel, closeTunnel, tickTunnel, bindTunnel, cutBaseHole`.
  `returnFromTunnel` adopts the held run (`tunnelFx.restore(pageIndex)`, `show(...)`); another ticket, the bookmark or a file change settles it.
  `render/tunnelFx.ts bindTunnelFx(bus, {page, pageWidth})` -> unbind + `show(x, y, animate?, page?)`, `restore`, `tapes`. Pause:
  `Game.pause()/resume()` (status `paused`, input off, `Loop.pause()`); lines `[data-pause=resume|settings|skills|paragraphs|report|end|exit]` (report
  hidden by `bugButton: false`). Android back: `popstate` in a run toggles the pause sheet. Save: `save/autosave.ts` writes the character on
  `page:entered`, `game:paused`, Zakończ, `run:ended`, hidden tab; `settleRun` files the ticket and clears the bookmark. Save safety
  (`save/export.ts`): `requestPersistence()` on boot; archive `{kind: 'zgloszenie-archiwum', format 1, version, exportedAt, meta}`;
  `parseArchive(text)` -> `{ok, meta}` | `{ok: false, reason: parse | kind | newer}`; `describeMeta`; `main.ts importSave`. Bug dump: `bugDump({meta,
  bus, planet, page, total, device})` -> `copyText` -> a footnote on the pause sheet (`PauseSheet.note`).
**Przystanki** (DESIGN 4.1; `world/stops.ts`): `stopIndices(pageCount)` (0, 2, 4, ... `STOP_EVERY`), `ticketHasStops(plan)` (campaign/extra/travel
below `CAMPAIGN_LAST`), `installStops(pages, rng.fork('stops'))` sets `Page.stop?: PageStop`. `RunState.stops` mirrors `Character.stops?:
Record<planet, pageIndex[]>` (CHARACTER_VERSION 2, `toStops`). `tickStops` (in `systems/step.ts`) registers within `STOP_WALK_R` 52: `stop:registered`
-> footnote, stamp, `render/stop.ts redrawStop`, save. A tap on a registered post (`tapStop`) emits `stop:tapped` -> `endTicket()` (bookmark at that
page). Base station `przystanek` (`render/stop.ts drawStopBoard`) opens `ui/stops.ts openStops(root, host)` listing `stopRows(campaign, stops)`; a row
tap -> `planStopTravel(c, stops, planet, index, o)` (campaign plan on the current planet, else travel; the bookmark points at the stop) ->
`main.travelToStop` (drops a held tunnel run, `enterBase({resume})`, `acceptNow`). Hook `__game.stops.{list, register, place, travel, info}`.
**Page gates** (`world/gate.ts`): `Page.gate?: PageGate {kind: boss|teczka|quest|elite, id?, need?, key?, liftKey?, look?, figure? {look, key},
keyTeczka?, eliteId?, slain?}`, set from `PlanetDef.gates: PlanetGate[] {page, gate}` by `applyPlanetGates` in `createRun`. `installGate` adds an
obstacle of kind `gate` (`GATE_RADIUS` arc of colliders over the exit corner, `Obstacle.variant` = look: `parcels`, `turnstile`, none = hatched band;
`render/obstacles.ts drawGate/redrawGate`). `tickPageTurn` calls `stepGate` (`gateHolds`; `gateLiftKey(g)`, `gateKey(g)` within `GATE_NOTE_DIST`).
Conditions: boss (`bindGates` on `boss:died` on that page), teczka (`need` opened, or with `keyTeczka` the one key folder: `placeKeyTeczka`,
`Teczka.key`), quest (`id` in the log), elite (`bindGates` sets `slain` on `elite:slain` with `eliteId`; `enemies/spawn.ts spawnGateElite`, first in
`populatePage`, places the one named elite; none rolled on that page). `tapGateFigure`; a lifted figure has `data-gate-seated`.

## Heroes (DESIGN 10; `src/heroes/README.md` is the folder contract)
One folder per hero `src/heroes/<id>/` exporting `hero: HeroModule` (`heroes/module.ts`): `def` (`HeroDef`, via `defineHero`/`defineSkill`), `figure`
(`HeroFigure`: `hue`, `drive/build/patch`, optional `zoneParts(z)`/`summonParts(e)`), `sounds`, `casts` (`Record<skillId, SkillFn>`), `pads` (one
glyph per skill), `passives` (`HeroPassive`, `rule?`), `paragraphs`, `ultimates`, `specs`, optional `quirk` (see Hero quirk hooks).
`heroes/registry.ts` is the one list: `HERO_ID_LIST` (pralka, konsultant, petlowiec, kartograf, nalesnik), `HeroId`, `HEROES`, `HERO_IDS`,
`heroById(id)`, `heroDef(id)`, `DEFAULT_HERO_ID`, `isHeroId`. No hero id outside its folder (lint `hero-id-literal`); per-hero branches are data:
`HeroDef.traits` (`trialSpeed`, `seesDefects`, `revealsPage`, `skim`, `friendlyCopy`, `buffKillGwiazdki`), `auto.lash`, `chosenNoteKey`. Casts are
step lists (`heroes/cast.ts cast(i, steps)`, `CastEnv`; a step returning `false` = no cooldown) over the primitives in `heroes/primitives/` (`dash
teleport pull push aoe cone line hitscan projectile forkProjectile zone summon removeSummon decoy statusApply buff heal shield cooldownReset
deferredDamage echo stepDeferred`). Figures: `heroes/figureKit.ts` (`FigureDef.detail/legHatch/legDetail`, `PartDef.detail`, `limbPath(a, k, b,
half, foot?, joint?)`), `heroes/poseKit.ts`, `render/heroFigures.ts` (contour `HERO_CONTOUR_PX` 2.2, detail `HERO_DETAIL_PX` 1.3 on the page at any scale). Scaffold `npm run new-hero <id>`
(`heroes/_template/*.tpl`; undo with `-- --remove`). Contract test `heroes/contract.test.ts` vs `contract.snapshot.json` replays every skill of every
hero (`-u` only for an intended change). Numbers in `heroes/numbers.ts`, aim geometry in `heroes/aim.ts GEOMETRY`, per-step effects in
`heroes/steps2.ts`; `heroes/shield.ts projectileDamageMul` (skim), `bindNumerBonus` (an `enemy:hit` listener). Skills: `SkillIndex 0..10`
(`heroes/defs.ts`; `HeroDef.skills` is `readonly [SkillDef x5, ...SkillDef[]]`: ask `skillAt(def, i)`, never `skills[i]`, and `skillIndicesOf(def)`;
`SKILL_INDICES` is the whole range), `PadSlot 0..2`, `SkillDef.requires?: FamilyId` (rank 1 of skills 3 and 4), `SkillDef.aim: 'auto' | 'kierunek' |
'wskazanie'`. `HeroRun.cd/cdTotal/ranks` are `Slots<number>` keyed by SkillIndex, five long until a skill past the fifth writes (read `?? 0`); `pads:
[SkillIndex x3]`; `HeroSounds.skills`, `HeroPadGlyphs` are rest tuples. Skills 0..2 are always installed, 3+ through an update rank (`skill<i+1>`);
from `LEVELLED_FROM` 5 (`progression/update.ts`) no permission, first offered at `SkillParagraphs.level`, leading the form as the new skill
(`featureOf` `skill4..skill11`, `newSkillOf` 3..10). `HeroPassive.rule: true` (passive 7) is never an update entry, always stamped on the Karta.
`heroes/loadout.ts`: `isInstalled`, `installedSkills`, `padSkill` (carries paragraph + capstone), `padOf`, `assignPad`, `fixPads`, `effectiveSkill(s,
i)` (every read of a skill's shape). `castSkill(s, bus, slot, free, aim)` -> `fire(...)` (inside `withCapstone`) -> `skill:cast`, `HeroRun.lastCast`.
Aiming: `heroes/aim.ts autoTarget, dragToAim, isCancel, isTap`, `render/aimFx.ts`, the pad hands it on through `queueAim`. Kartograf's auto:
`fireLaser`, `attack:started.laser {sx, sy, ex, ey, crit, metres, scale?}`. Paragraphs: `heroes/paragraphs.ts` (`Paragraph {n, nameKey, descKey,
patch, permission?}`, at most four patch fields, `applyParagraph`, `PARAGRAPH_STEP {2: 6, 3: 14}`; ids `para:<0..10>:<2|3>`); engine
`progression/paragraphs.ts` (`paragraphsOf`, `isParagraphUnlocked`, `unlockedParagraphs`, `setActiveParagraph`, `runParagraph`, `setRunParagraph(s,
skillId, n, force?)`, `applyParagraphs`). Update form (`progression/update.ts`): `offerVersion`, `paragraphEntries` (`para:<i>:<n>`), `pickFeature`,
`composeOffer`, `confirmUpdate`, `requirementOf`, `newSkillOf`; a new skill goes to `UpdateForm.assign` ("Przypisz do przycisku",
`.assign-pad[data-pad]`, `.report.later`). Sheets: `ui/loadout.ts openLoadout` (`.lo-row[data-skill]`, `.lo-pad[data-pad]`), `ui/konfiguracja.ts
openKonfiguracja` (`.kf-box[data-n]`, `.kf-slot[data-slot=1..3|ult]`, `.kf-spec[data-spec]`, `.kf-cap-line`, `.kf-pad[data-pad]`, `.kf-advice`),
`ui/karta.ts openKarta(root, kartaModel(input), onBack)` (`.kt-col`, `.kt-node[data-state=granted|gated|open]`, `.kt-cap`; from `[data-desk=karta]`
and `[data-profile=karta]`). Argument meter (`combat/meter.ts`, `Player.meter` 0..1, never saved): `meterGain`, `meterSpend`, `killFill(tier)`,
`tickMeter`; gains and drain are `METER_*` in `balance/meter.ts`. Ultimates (`heroes/ultimateDefs.ts defineUltimate`, `MAX_ULT_S 8`, `MAX_ULT_RADIUS
220`, `FIRST_ULTIMATE_LEVEL 12`; three per hero at levels 12 / 24 / 36; runtime `heroes/ultimate.ts` `ultimateOf, ultimateUnlocked, castUltimate,
stepUltimates, setUltimateParagraph, ultimateAuto`): a quiet stamp at `ultStampSpot`, a margin note, `ultimate:cast`; `render/ultFx.ts` `.ult-area`.
`HeroSounds.ultimate` is one name or a record by ultimate id (`audio/bindings.ts ultimateSound(heroId, ultimateId)`). UI door `ui/ultimate.ts`; the
fourth pad `.pad.ult` (`.locked`, `.off`, `.ready`). Choosing: `ui/konfiguracja.ts konfiguracjaUltimates(s)` (`.kf-ultpick[data-ultimate]`,
`commitLoadout(s, {ultimate})`); `ui/karta.ts` prints every ultimate (chosen first, `data-node=ult`). Specializations (`heroes/specDefs.ts`,
`heroes/specializations.ts`): `categoryOf`, `specializationsOf`, `activeCapstone` (chosen column with >= 2 of its skills on the pads), `setLoadout(c,
{pads, ultimate, specialization|null})`, `loadoutAdvice`; UI door `ui/konfLoadout.ts commitLoadout`.
**Hero quirk hooks** (`HeroQuirk`, each read only through its dispatcher in `heroes/quirks.ts`): `onHit`, `tick` (no dt; reads the run clock),
`priceCut(s)` 0..1 (`SklepOptions.feeCut`, `economy/sklep.ts feeRateOf, feeOf, totalOf, buy(..., cut)`), `dealtMul` (`applyDamage`, the player's
blows), `enemySpeedMul` (`enemies/ai.ts`), `racjaBracket(s)` (racja owed or null; `ui/hud.ts bracketPath`, `.racja path.bracket`), `onSkim(s, bus,
from)` (`enemies/projectiles.ts`, a cut shot; `Projectile.from`). **Per-run records** live in the hero folder in a `WeakMap` keyed by the run (never
in `HeroRun`, never saved). `Zone.own: true` = the quirk steps that zone (`heroes/system.ts stepZones` skips it); `Zone.angle` = a drawn line's
direction. Render hooks `HeroFigure.zoneParts(z)` / `summonParts(e)` return path strings ("~" = dotted), asked by `render/heroFx.ts zoneBuilder` /
`render/heroFigures.ts summonBuilder` first (`appendParts`). The five filled heroes: skills 6..10 = indices 5..9, ultimates at 12 / 24 / 36, `IX`
index map in each `numbers.ts`, `GEOMETRY` entries in `heroes/aim.ts`, passive 7 = the rule, recipes `<prefix>*`, shots `scripts/shot-<id>.mjs`.

| hero | skills 6..10 | ultimates | per-run record, hooks, variants | recipes, shot |
|---|---|---|---|---|
| pralka | `plukanie program90 trybOszczedny zmianaProgramu odpompowanie` | `pelnyCykl uznanieOsobowosci reklamacja` | `running.ts tickPralka`, `syncSpeed`; fx `steam\|puddle` | `pralka*`, 4198 |
| konsultant | `zgloszenie formularz muzyka przerwaTechniczna oddzwonimy` | `przekazanie koniecKolejki ankieta` | `state.ts` + `quirk.ts`; passive 10 = `priceCut`; `Zone formularz\|stave\|nagranie`, `Summon chair\|phone`; `hook.info()` `aims`, `types` | `kons*`, 4199 |
| kartograf | `pomiar przekroj granica punktOdniesienia rozaWiatrow` | `mapaOstateczna skreslenie pomiarKontrolny` | `state.ts`, `quirk.ts` (passive 7 misnaming; Awaria `enemySpeedMul` `AWARIA_SLOW` 0.8), `hits.ts lineHit`; passive 8 = `dealtMul`; `Zone przekroj\|granica\|roza\|skreslenie`, `Summon benchmark` (`steps2.ts benchmarkNear`) | `karto*`, 4182 |
| petlowiec | `uwaga powtorzenie paradoks opoznienie zamiana` | `zebranie cofniecie przedwczesny` | `state.ts tickPetl`; `bindPetl(bus)` on `player:hit`, `enemy:hit`, `skill:cast` via `trackedRun()`; zones `paradoks\|zapis` (`own`), fx `swap`; Opóźnienie = `racjaBracket`; Cofnięcie emits `footnote:retract`; passive 7 `traits.friendlyCopy`, `NIEZGODA_AFTER_S` 2 -> `heroes.copy.argue.N` (`death/outcomes.ts ARGUE_LINES`) | `petl*`, 4181 |
| nalesnik | `krawedz pierscien zaokraglenie upadek zmianaOrbity` | `decyzjaKomisji zderzenie pelnia` (three `moon` summons, `Summon.orbit.grow`, `.knock`, `steps2.ts stepMoon`) | `state.ts`, `quirk.ts` (`beginRound/endRound`; § 3 `Player.flat` -> `projectileDamageMul` 0), `hits.ts`; Pory = `onSkim` (0.3x mechaniczny); passive 9 via `dealtMul`; `Zone pierscien\|krater\|luk` | `nales*`, 4183 |

## Items, loot, recovery, Sklep, sets, uniques (ITEMS 2–9, 12; PLAN 8)
Items: bases (`items/bases.ts`, 40, `excludeAffixes`, `odd` via `oddStats`), affixes (`items/affixes.ts`, 32, tiers I–V `modTier`, `absurd`,
`UNWANTED_FEATURES`, `randomAffixPool`; `rollAffixIds` never rolls the free-version affix), names by `items/grammar.ts` (`withRegisterMark`).
StatBlock percentages `zasieg`, `tempo`, `gwiazdki`, `proba`, read by `recomputeStats`; stars through `economy/stars.earnStars`. `items/absurd.ts
pageEntryAll` runs on `page:entered`. `disposalRefusal(item, 'sell'|'bin'|'reklamacja'|'drop')` is the guard every way of getting rid of an item must
call. Item level `items/level.ts`: `ilvlFor({planet, priority, pageIndex, pageCount, boss})` (cap 40), `shopIlvl(planet)`, `ilvlScale`,
`TIER_BASE_MUL/TIER_BUDGET/TIER_PRICE_MUL`, `listPrice`, `actualOverClaim`.
**Drops** (`systems/loot.ts`): `DROP_TIER_WEIGHTS` five columns (`DropWeights`, zestaw fourth); `rollDropColumn(rng, weights, priority, lawBonus)` ->
`DropColumn` (a tier or `'zestaw'`: a piece of `planetDef(planet).hostedSet`, else rzadki); `rollDropTier` keeps its four-column callers (teczki,
`dropGuaranteed`). `dropLevel`; `LootRank = DropSource | 'named'`: `dropLoot(s, x, y, rank, bus?)` (potwierdzenie rolled last; `DROPS.named` 12–18
gwiazdki), `dropNamedItem(s, x, y, minTier, bus?)`. `bindLoot` on `enemy:died`: `enemies/named.claimNamedDrop` -> `dropGuaranteed`, then
`rollPermission(s, 'named' | tier, family)` (`NAMED_PERMISSION_CHANCE` 1). The planet boss's first item is a hosted set piece at `BOSS_SET_CHANCE`
35%; `RunState.sporWon` (set by `bindLoot` on `spor:answered` right) lifts it rzadki -> piece -> unique. Sklep `economy/sklep.ts restock(state, seed,
visit, level, planet)`: low, rzadki, `oferta` (`SHOP_SET_CHANCE`), `adapter` (`Listing.kind`, `.sk-kind`); `mountSklep(..., {planet})`,
`RollOptions.shop`. Elites: `ELITE_IDS` 10, `spawnElite(..., {makeNamed, pack})`, packs of 2–4, named elites `enemies/named.ts`
(`pickNamedAffixes(rng, from)`). Rolls pick from `eliteIdsFor(planet)`: the ten, plus `AKT2_ELITE_IDS` (`oddzwaniajacy`, `dwuetapowy`) on
`AKT2_PLANETS` [3, 5]; bosses and their summons take none. Oddzwaniajacy (`enemies/spawn.ts queueReturn/tickReturns`, run time):
`ODDZWANIAJACY_DELAY_S` after its strike it returns once (`ODDZWANIAJACY_RACJA`, `ODDZWANIAM_CLAIM`, `rt.returned`; not across a page turn);
`render/ink.ts restrike`. Dwuetapowy: `combat/claims.ts staged(claim)` (`Claim.step/of/base/stepAt`, text `stepKey` =
`enemies.claimStep.<family>.<id>.<n>`), `rebut(claim, now)` (true when struck; `STEP_GAP_S`, `CLAIM_STEPS`); the elite caption types the step too
(`render/enemyFigures.ts eliteCaption`: `tspan[data-part=step]`, key `ui.hud.pages`, "1/2", gone when struck). Marks `render/itemMarks.ts`:
`buildTierMark`, `affixMarks`, `groundMark`, `buildAffixMarks` (black ink but the seal's red dot). `drawingSvg(id, item)`; `itemView.itemRowText`,
`declaredHead`, `isStruck`. Recovery (`systems/recovery.ts`, numbers in `balance/recovery.ts`): `takePotwierdzenie`, `useHeld(s, bus, auto?,
incoming?)`, `onPlayerBlow`. HUD `ui/hud.ts createPotwButton` (`.potw-btn`, `.count`). Archive: `ui/archive.ts openArchive` (`.ar-sec[data-place]
.ar-cell[data-uid]`, `.ar-move[data-to]`).
**Sets** `items/sets.ts`: `SETS` (6, one per tag; `SetId`); a piece is a rzadki `Item` with `setId`, built by `items/setPieces.makeSetPiece(rng,
setId, level, index?)`. `recomputeStats` derives (never saves) `Player.sets` (`wornSetCounts`; niekompatybilny pieces do not count),
`Player.gearSpeed` (read by `systems/movement.ts`) and `Player.grants`. Two pieces: `bonus2` (+`speed2`); three: `effect3` (`hasEffect(p, effect)`)
and `skills3` patches by skill id (`setSkillPatches`; every id acts). Event effects `items/setFx.ts bindSetEffects` (from `items/install.ts`): Obieg
on `enemy:rebutted`, Serwis on `enemy:hit` + `skill:cast`, Awaria re-roll on `page:entered` -> `Item.rollMul`; `onSetHurt` from
`enemies/hooks.onEnemyHurt`. Awaria doubling the rule passive is read in place (quirks, `projectileDamageMul`, `trialMultiplier`, `applyPetla`).
**Uniques** `items/uniques.ts`: `UniqueDef.grant {skill, para, ranks}` names a skill id, never a hero; `grantsOf(equipment)`, `grantOfItem`. A fill
must keep these skill ids or remap `UNIQUES`: program95 `wirowanie` §3, pralnia `pranieWstepne` §2, oczekiwanie `prosze` §3, windykacja `rozlaczenie`
§3, przedwykonaniem `spor` §2, zapasowe `przybycie` §2, granica `triangulacja` §3, bladpomiaru `korekta` §2, masaplanety `grawitacja` §2, atmosfera
`zaokraglenie` §3. `heroes/grants.ts`: **every skill read goes through `rankOf(s, i)`** (update + item ranks, may exceed 3; a worn grant installs its
skill) **and `patchAt(s, i)`** (run paragraph, a higher carried one, set patches laid on); `paragraphAt`, `heroOfSkill`, `layPatch`. Never read
`s.hero.ranks`/`s.hero.patch` directly in a skill.
**Przesyłka** `items/delivery.ts`: `Awizo {n, item, page, age, seed?, komisja?, fresh?}` (`fresh`: at the base but reached it during a run; that run's end files it without ageing) in `Player.awizos` (saved as `Character.awizos`, carried by
`world/tunnel.ts carryPurse`). `sendByPost(s, bus, rng, item)` (from `dropLoot`, never a boss): a set piece or unique always, a rzadki at
`RZADKI_AWIZO_CHANCE` (then `items/generate.ts freeVersionOf`, the only free-version channel), one per page; `page` = `paczkomatPage(s)` (kiosk page
ahead, else 0 = base). `tickDelivery(s, bus, dt)` (from `updateLoot`): near the kiosk (`CODE_REACH`, `CODE_DELAY`) the item enters the bag
(`CODE_KEEP`). `bindDelivery`: `run:ended` -> `settleAwizos` (`AWIZO_RUNS_AT_BASE`); `run:started` with another seed moves a given-up ticket's awizos
to the base. `claimAwizo(p, n)` (`PACZKOMAT_FEE` 15). `QuestReward.item` (`{unique}` or `{set, piece?}`): `completeQuest` -> `sendReward` -> an awizo
at the base with `komisja`. UI `ui/paczkomat.ts awizoCard(a)` (also on the Załączniki sheet), `openPaczkomat(root, host)`; sheet kind `paczkomat`.
`highestNumber` counts awizo items.
**Reklamacja** `economy/reklamacja.ts`: `reclaim(purse, item, planet)`, `reclaimRefusal`, `reklamacjaCost` (`TIER_PRICE_MUL`, a set piece
`ZESTAW_PRICE_MUL` 10), `rerollable`, `reklamacjaWords`; `Item.reklamacje[{planet, struck, typed, mod}]`; roll
`createRng(item.uid).fork('reklamacja:<times>')`, `Item.modTier` stays. Refused: uniques, wycofany, set fixed lines, absurd / free / unwanted lines,
trial period. UI: the Reklamacja section of `ui/sklep.ts` (a refused row: reason, no button). **Bin** `economy/kosz.ts`: `binItem(p, item)`
(`BIN_SHARE` 10% of `itemValue`), `needsAsk` (rzadki and up ask once on the Załączniki sheet's one-line form).

## Campaign, page content, quests (PLAN 3, 7, 8)
`world/campaign.ts` owns the priorities (`PRIORITIES`, `PRIORITY_IDS`, `DEFAULT_PRIORITY`, `priorityUnlocked`, `availablePriorities`, `clampPriority`;
unlock 1/1/8/18), the nine planets (`PLANETS`, `planetDef(i)`; `planets.pN.name|loc` is the only planet-name source), `CampaignState {current, closed,
finalTicket, caseClosed, extras, cards?}` and the plans (`nextCampaignPlan`, `extraPlan`, `travelList`, `travelPlan`, `defaultPlan`, `closeTicket`,
`toCampaign`, `toPlan`, `toCardsSeen`), `CAMPAIGN_LAST` 6 (the return ticket follows it; a case closed shorter is reopened by `toCampaign`:
`CampaignState.reopened?` -> card `reopened` before any chapter card, never over the finale; `showCard` calls `clearReopened(c)`), `headlineOf(i)`,
`lawForPlanet(i, seed, first)` (`PlanetDef.headline`, else `lawPool`). `TicketPlan {kind: campaign|final|extra|travel, planet, priority, lawId}`;
`createRun(seed, {plan})` uses `world/ticket.ts ticketForPlan`; enemies scale by `planScale(s.plan)`, xp by `xpMul`, loot by `lootTierBonus`,
`starMul`, `ilvlBonus`; no plan = neutral. main.ts `enterBase(over)` picks the plan (over -> held -> bookmark -> `defaultPlan`) and shows the card
(`ui/ticketModel.cardToShow`); `acceptNow(priority)`; ticket form `ui/ticket.ts open(info, {level, view})` (`onAccept`, `onTravel`, `onExtra` ->
`takePlan`). `bindCampaign(bus, () => game.state)` is bound after `bindTunnel` and before main's `run:ended`; `settleCampaign` once per plan object.
Cards `ui/cards.ts openCard(root, {kind: opening|chapter|rewritten|finale|reopened, planetIndex}, {number, onDone})` (`.card-layer[data-card]`,
`.card-skip`); `finale` once per character (`CardsSeen`). Page content: `world/contentKinds.ts` (`SEALS` six, `CONTENT`, `paragraphsFree(buffs)`,
`waivePrice(patch)`), `world/content.ts` (`contentPre`, `tickContent`, `grantSeal`, `activeBuffs`, `effectsOf`); `pages.placeContent` (never page 1 or
the boss page); `bindContent(bus, getState)` bound once at boot; `render/obstacles.redrawContent`. Quests `world/quests.ts`: `QuestState {active,
done, log}`, kinds kill/fetch/reach/deliver, max 3, `offersFor`, `takeQuest/dropQuest/completeQuest/visitClerk`, `bindQuests`, `questPlanet(s)`. NPC
`world/npc.ts npcAt/registerNpc`, `render/npc.ts drawNpc`, `ui/npcSheet.ts`; `ui/karta-osobowa.ts openKartaOsobowa` (`.field.rep`).
**Planet modules** (`world/planets/`, imported once by `main.ts`): `pN.ts` registers the clerk (`registerNpc`), side tickets `h:pN:*`
(`registerSideTickets`) and the boss variant (`enemies/bosses.ts registerBossVariant(planet, {..., attackRange?, arm?: 'stapler'})`, `bossVariantOf`,
`bossVariantLine`, `bossVariantArm`; drawn by `render/enemyFigures.ts`); the planet's record stays in `world/campaign.ts`. Boss bodies: `BossId` (…
`'ankieta'`), `BOSS_FAMILY` (body -> family), `PlanetDef.boss?` picks a body of its family (`bossBodyFor(family, planet)`, else `BOSS_OF`); the chosen
body is kept on the enemy by `enemies/bossBody.ts setBossBody/bossBodyOf(e, family)` (never import the boss logic for it). Figures: `enemies/assemble.ts` (`heightMaxOf(family)`: 80, Urzadzenia `DEVICE_HEIGHT_MAX` 96; `Assembly.arms` by hash; `layoutAssembly` -> `Layout{layers[].role, anchorAt, bodyHw, bodyTop}`); boss drawn scales are drawing only (radii are literals; `BOSS_WIZUALIZACJA_TOP` 210 keeps its frame below the landscape HUD at the page top). Ankieta (planet 6):
`EnemyRt.survey: Survey`, `tickSurvey`, `surveyCellCenter/At`, `SURVEY_*` (`sendSurvey` clamps the row's centre to `SURVEY_REACH` 53 across of the
player: five squares on a 390-wide view). `combat/spor.ts STORY_ANSWERS[planet]`, `storyEntry`, `promptFor(..., planet?)`. `storyKeys.ts
hasStory(path)`. Locations (`world/planets/locations.ts`): `LOCATIONS` (przedmiescie, magazyn, serwerownia, biuro, miasto, centrum, archiwum),
`LocationSpec {layout: rows|aisles|corridors|rooms, wall?, wallSide?, row?, props}`, `locationSpec`, `propSpec`, `propColliders`. `world/pages.ts`:
obstacle kind `prop` (`Obstacle.variant` = prop id), `Page.location?`, `pickLocations/generateRunPages(rng, count, locations?, split?)`
(`PlanetDef.locationSplit`: a number or an array of cuts, e.g. planet 6 `[2, 3]`, cut k -> `locations[k]`), `base.ts generateBase(seed, planet?)` from
`PlanetDef.baseLayouts`. Drawings: `render/locations/` (`registerDrawings(type, {id: PropDrawer})`, `drawProp`, `drawingsOf`). `CardOptions.heroId?`
picks the hero's story lines.

## Narration (`narration/asystent.ts`)
One narrator per ticket (seed + number; `base:entered` for a new ticket starts it and writes the arrival note once; footnote numbers likewise,
`main.ts notesFor`); it ticks on the walkable screen, not under sheets. 1 in 8 notes is wrong and corrected 10–20 s later by number. On-ramp
(`narration/onramp.ts`, bound inside `bindAsystent` when `AsystentDeps.firstTicket()` = `meta.history.length === 0`): `bindOnramp(bus, {say, getState,
firstTicket}) -> {tick(dt), said}`; steps `ONRAMP_STEPS` `walk`, `attack` (first player `attack:started`), `rebut`, `update` (`update:ready`), `potw`
(`recovery:taken`); each once, never wrong; text `narration.onramp.*`.

## Pages as levels (DESIGN 4 "Pages as levels"; `balance/level.ts`)
Every run page but the last is `Page.gen === LEVEL_GEN` (2): `LEVEL_PAGE_W x LEVEL_PAGE_H` (2400 x 3000), `Page.zones: Zone[]` (`{id, x, y, w, h,
kind: 'route'|'side', order}`; the 3x4 grid cells; route ids 0..n-1 entrance -> exit zone, side zones carry the order of their route zone). The boss
page, finale, base and tunnel are gen 1 (1200 x 1600, one route zone covering the sheet). Run code reads size only from `page.w/h` (`PAGE_W/H` are the
gen-1 defaults). Generation: `world/zones.ts` (`planZones`, `flood` on FLOOD_CELL cells for a FLOOD_BODY body, `zoneReach`, `inSight`),
`world/levelPage.ts generateLevelPage` (walls from the location's props with DOOR_W doors, landmarks, clutter; exit out of sight, everything
reachable). Encounters: `world/levelSpawn.ts planEncounters` (pure) + `populateLevel` (quiet entrance, packs of PACK_SIZE per later route zone, side
zones hold the points of interest; every pack's enemies get `Enemy.pack` 1..n). `enemies/spawn.ts spawnSpot(s, minDist)`: the trickle and a
point-less `spawnElite` take a walkable cell reached from the entry within DORMANT_RADIUS of the player (gen 1: anywhere, same draws).
`systems/dormancy.ts`: beyond DORMANT_RADIUS an enemy skips its AI (`isDormant`, `withAwake`), woken by distance or a hit, with its pack; bosses and the
gate elite never sleep. Render: `views.sync(..., {cull})` hides enemy/pickup views outside view + `CULL_MARGIN` (never a boss);
`render/staticCull.ts` buckets the page ink once per page and toggles `display` on change; `render/pagePlan.ts` is the HUD "plan strony" (zones
visited, hero dot, exit corner once within EXIT_SEEN_R; a keep-out block). `world/pages.ts resolveMove` uses a per-page collider grid (rebuilt when
`page.obstacles` changes identity or length; mutate colliders only by replacing the list). `world/base.ts reachableCells(page, from, step, r)` is the
rasterised flood the tests and the gate/stop placement use. Economy: `levelXpMul(gen, tier)`, `levelDropMul(gen, tier)` (commons: xp, item and star
chance). Stops stand near the centre of an inner route zone. A bookmark stores `gen`; one without it resumes at the entrance of the same page index.
Camera: landscape may slide `OVERSCAN_TOP_LANDSCAPE` above the page top so a top-corner exit leaves the HUD box. Music roll: at most `ROLL_PER_STEP`
pins a step, `ROLL_MAX` a loop.

## Balance (`src/balance/`, no imports from the game)
One numbers file per domain, re-exported under the same names by their readers: `recovery.ts` (`POTWIERDZENIE_DROP`, `HELD_CAP`, `HEAL_SHARE`,
`AUTO_FLOOR`, `VACUUM_RADIUS`, `REGEN_*`), `meter.ts` (`METER_*`), `loot.ts` (`DROPS`, `DROP_TIER_WEIGHTS`, `PRIORITY_TIER_SHIFT`,
`PRIORITY_STAR_MUL`, `BOSS_UNIQUE_CHANCE`, `TIER_BASE_MUL/BUDGET/PRICE_MUL`, `QUEST_STARS`), `campaign.ts` (`PRIORITY_ROWS` [hp, dmg, tierShift,
eliteMul, xp, stars, lootTier, ilvl], `PLANET_HP_GROWTH`, `PLANET_DMG_GROWTH`), `level.ts` (page size, zones, doors, packs, `LEVEL_DENSITY`,
`LEVEL_XP_MUL`, `LEVEL_DROP_MUL`, `DORMANT_RADIUS`). Change a number here, never at the reader; `balance.test.ts` checks
the orderings, and `world/campaign.test.ts` keeps planet 1 Normalny neutral.

## Render, controls, layout (DESIGN 2)
`views.sync(entities, timeMs, {drawIn?})` creates one `<g data-id>` per entity and patches only `transform` and a few attributes. Layers: `#page`
(paper, `render/pagePrint.ts drawPrint(page, {blocks?, number?})` printed ticket, obstacles, header, exit, holes, stations, `g.dried-blots`; no filter) -> `#world` (entities; no filter) -> `#fx` (blots, strikes, stamps, notes) -> `#ui`.
`render/bindings.ts bindFx(bus, views, page, view, damageNumbers, blocks)`: hit blots, death strikes, `marginSpot(side, x, y, page)`, stamps at
`placeStamp(x, y, w, h, view, away?, blocks)` inside `freeViewRect(camera, 'stamp')`. Ink: `drawIn, eraseOut, strike, blot, stamp, marginNote,
tapMark, clearBlots(layer)` (`render/ink.ts`; drying blots move to the page's dried layer, `drawPage` clears them); Colours only via `render/palette.ts` (`laySheet`, `ARG_CLASS`, `ARG_SIGN`, `TIER_PAPER`); balloons via `render/balloon.ts`. `stampsOnPage()` counts fx stamps until they fade. Headers: `obstacles.ts
drawHeader/headerBox/wrapLines`; `headerFor(s, view?)`, `baseHeaderFor(s, frame?)` take `headerFrame(camera)` = `{view?: portraitSpan, avoid?:
headerKeepOut}`. Camera (`render/camera.ts`): at least 390 wide, 700 tall in portrait, 520 in landscape; `bounds` follow the page shown;
`readableUnits(units, minPx=11)` for world text. Claim bubbles (`render/bubbleFocus.ts`, from game.ts render): `pickBubbles` shows at most `BUBBLE_CAP
2` (bosses, elites, nearest), none while `stampsOnPage() > 0`; shown ones are moved by `avoidBoxes` inside `freeViewRect(camera)`, off
`keepOutBlocks(camera)`, `heroBox(p)` (`HERO_BOX`) and `bubblePlaced`; a boss's Spór comment and claim bubble are clamped into the view as one box
(`bubbleShift`). Keep-out (`render/keepOut.ts`, measured by `ui/keepOut.ts watchLayout(ui)`): `screenLayout()` = `{w, h, top, bottom, blocks, row}` in
css px from the DOM (blocks: pads, `.upd`, notes, the Spór `.spor-reply` boxes, the `.page-plan` thumbnail). Never fixed pixels outside camera.ts's fallback insets.
`render/attackFx.ts` turns `attack:started` into transform-only poses; `render/damageNumbers.ts`. Sheets share `ui/sheet.ts` (`createSheet`, `c.d.
poniżej` cue `runsOn/cutEdge`, `.set-more`; `guardGhostClicks`, `isGhostOf`). Every `#ui` button >= 44 x 44 css px.
**Controls**: `ui/layout.ts` sets `data-orient` and `data-steer` on `<html>`; landscape and joystick rules live in `ui/landscape.css`. `input.ts`:
`held()` (tap mode), `steer()` (joystick), `setEnabled`, `setMode`, `setLeftHanded`, `inject`. Joystick: a quick tap calls `onTap(x, y, false)`. Pads
and notes act on `pointerdown`. HUD notes Pauza/Tunel/Potw. (`ui/{pause,tunnel,potw}.css`): 48 x 48 paper-filled circled words in 56 px slots,
mirrored when left-handed. Settings (`Settings`, kept by `migrate` only when not default): theme, hand, orientation, steering, volumes, `textSize?:
0|1|2` (`--ts` zoom, `ui/textsize.css`), `damageNumbers?: true`, `bugButton?: false`.

## Audio (`audio/`, DESIGN 14) and i18n
Web Audio, synthesized; `audio/bindings.ts` is the one place events meet sounds; nothing exists before the first gesture; errors are swallowed. Music
flags (`deriveFlags`): enemiesNear, elite, boss, botTime, `paused`, reversed, suspended, dead, pageTurn, `base` (calm layer, 6 dB down). Music runs
from `run:started` to `run:ended` and in the base. Hero sounds from `heroById(id).sounds`; ultimates `pralkaUlt, konsUlt, petlUlt, kartoUlt,
nalesUlt`; `recovery:taken` -> `paperSlide`; Spór posted -> `footnote`, right -> `strikeThrough`, wrong -> `crumple`. `npm run
render-audio`.
**i18n**: `t('domain.key', params)`; `src/i18n/pl/<domain>.json` (file name = prefix; heroes in `pl/heroes/<id>.json`). Plurals `{one, few, many}`.
One-letter words are bound to the next with U+00A0 by `t()`. No user-facing strings in `.ts`.

## Test hook and scripts
`scripts/smoke.mjs` runs its parts a, b and c side by side on ports `SMOKE_PORT`+420..422; `SMOKE_PART=b` runs one. At the folded corner a script takes a referral
with `pickCard(page, nth)` (`scripts/browser.mjs`); `scripts/pathwalk.mjs` taps the corner and lets the hero find the way, as a player does.

`window.__game`: `start(seed, opts)`, `go`, `state`, `meta/setMeta`, `screen`, `advance(s)`, `turnTo(page)`, `attack`, `hitEnemy`, `killEnemy`,
`hurtPlayer`, `placePlayer`, `snapshot`, `footnote(text)`, `notes()`, `giveItem`, `giveNamed({set, piece}|{unique}, {wear, ground})`,
`recomputeStats`, `giveAwizo`, `awizos`, `endRun`, `renameItem`, `demoInventory`, `openInventory`, `openSklep`, `openKiosk`, `setTheme`,
`setOrientation`, `setSteering`, `setLeftHanded`, `setSettings(patch)`, `controls`, `dropPotwierdzenie(dist)`, `heldPotwierdzenia`,
`setHeldPotwierdzenia(n)`, `usePotwierdzenie`, `exportArchive()`, `importArchive(text)`, `joystick(dx, dy)`, `pause`, `resume`, `endTicket`,
`resumeTicket`, `character`, `startBase(seed?)`, `station(name)`, `acceptTicket`, `walkToExit`, `gate.{set(kind, opts), info, approach, push(s)}`,
`openTunnel`, `enterTunnel`, `returnFromTunnel`, `tapUltimate`, `ultimatePad() {ready, off, inked, hidden}`, `keepOut()`, `setLevel(n)`,
`fillMeter(v=1)`, `setMeterUi(v)`, `castUltimate`, `ultimateInfo()`, `setSpecialization(id|null)`, `loadoutInfo()`, `aimCast`, `holdPad`,
`releasePad`, `itemGallery(mode)`, `setCampaignView(v|null)`, `showCard(kind)`, `priority()`, `spor.{answer, info}`, `finale.{start(heroId?, opts),
info, skipTo}`, `hero.{cast(slot, aim?), installSkill, openAssign, assignPad, setParagraph(skillId, n, force=true), info, levelUp, grantXp,
requestUpdate, openUpdate, pickUpdate, die, givePermission}`, `enemies.{spawnFamily, spawnBoss, spawnPack, spawnNamed, hit, clear, list}`,
`content.{list, put(kind, {seal, dist, dy}), tap, open, seal, buffs}`, `quests.{offers, active, accept(idOrKind), drop, finish, report, happen,
done}`, `audio.{renderProfile, renderSfx, music, contextState}`. DOM hooks: `[data-pause=...]`, `[data-desk=...]`,
`[data-roster=new|open|karta|remove|back]`, `.rs-case[data-case] [data-hero]`, `[data-profile=name|karta]`, `.card-skip`, `.spor-reply[data-reply]`.
`npm run check` = typecheck, vitest, `lint:rules`, build. `npm run shot`: 390x844 @2x and 844x390 into `shots/` (`SHOT_PORT`, `SHOT_OUT`, `SHOT_DIR`). `scripts/shot-level.mjs`: a page of zones at the entrance, middle and exit, both orientations, night and left-handed, with the cull counts (`SHOT_DIR=shots-level`).
Per-domain `scripts/shot-<name>.mjs` (same env; port from its usage line): base 4189, tunnel 4188, pause 4187, attacks 4186, enemies 4181, heroes
4183, items 4182, aim 4195, skills 4197, loadout 4198, s2 4182, s3 4183, s4 4184, s5 4185, recovery 4176, s6 4186, s7 4187, s8 4182, elite-packs 4188,
s10-content 4183, s10-quests 4188, s12 4192, s13 4193, s14 4194, s15 4194, s15-faces 4195, spor 4199, sets 4196, reklamacja 4197, the five heroes
(table above), stops 4200, s23p5 4185, s24p6 4186 (both `settle()` the AKTUALIZACJA sheet first; `SHOT_TAG` prefixes names), s24akt2 4187 (waits until
no stamp is up). Node `fetch` refuses port 4190 (fetch-standard block): `e2e:m4` probes with `node:http`, other scripts use another port. `npm run
smoke` (`SMOKE_PORT` 4191) plays a ticket with real buttons through every screen and system (legs in its header; 6g'/6h'/6h'' enter planets 4–6 via
`intoCase`, 6k' the reopened card and Akt II affixes), then 5 s of frame times with 40 enemies (`PERF_MAX_MS`, `SMOKE_UNCAPPED`). Milestone gates:
`npm run e2e:mN` (`scripts/e2e-milestone-N.mjs`, builds into `dist-mN`; each takes `PERF_MAX_MS` and ends with perf): `e2e:m1` (`M1_PORT` 4177: every
hero x orientation, loadout, ultimate); `e2e:m2` (`M2_PORT` 4192, `M2_ONLY`: campaign, cards, teczka, packs, named elites, side ticket, finale,
travel, reload); `e2e:m3` (`M3_PORT` 4189, `M3_OUT`, `M3_DIR`, `M3_ONLY` portrait|landscape|pralka|kartograf: Akt I from a fresh profile to case
closed); `e2e:m4` (`M4_PORT` 4190, `M4_OUT`, `M4_DIR` shots-m4, `M4_ONLY` portrait|landscape|heroes|depth|<hero id>: every skill and ultimate in each
paragraph, sets, Reklamacja, archive transfer, reload); `e2e:m5` (`M5_PORT` 4195, `M5_OUT`, `M5_DIR` shots-m5, `M5_ONLY`
portrait|landscape|konsultant|nalesnik: Akt II from a case file closed at the old last planet: the reopened card once, planets 4–6 with gates and
bosses, return ticket, Anomalia, travel, reload, both Akt II affixes). `scripts/pathwalk.mjs pathWalk(maxSeconds)` (m3, m5): a breadth-first walk
around the colliders to the exit, stepped for real; it stops when a law sheet holds the run (the caller settles it, calls again). All exit 1 on a
failed check or page error. `npm run balance` (`scripts/balance-report.mjs`, `BAL_PORT` 4197, `BAL_OUT`): a bot plays fresh files per hero and prints
a table; env `BAL_RUNS` (6; 20 = full), `BAL_HEROES`, `BAL_PLANET` (0-based), `BAL_PRIORITY`, `BAL_LEVEL`, `BAL_MODE=finale`,
`BAL_AIM=auto|nearest|claim`, `BAL_LOADOUT=<ids>`, `BAL_SEED`, `BAL_JSON`, `BAL_VERBOSE`, `BAL_TRACE`.

## Spór (DESIGN 5.4; `combat/spor.ts`) and the Anomalia (STORY 3, 8.4; `enemies/anomalia/`)
`RunState.spor?: {prompt, bossId, phase, ttl, window, answered}`; `SPOR_TTL_S 12`, `SPOR_WINDOW_S 5`, `SPOR_WRONG_COST 0.1`; `promptFor(boss, phase,
rng)`, `postSpor` (from `enemies/bosses.ts tickBoss`: phase 1 at `rt.sporAt`, phase 2 with `boss:phase`), `answerSpor(s, bus, index)`, `tickSpor`,
`sporMul(s, defenderId)`. Keys `enemies.boss.<boss>.spor<1|2>.*`. UI `ui/spor.ts`: three `.spor-reply[data-reply]` by the footnote slip; the boss's
`.bubble.comment` in enemyFigures.
**Anomalia**: `TicketPlan.kind 'final'`: one page, `world/finale.ts finalePage(seed)` (`render/finale.ts`); `populatePage` -> `startFinale` ->
`core.ts beginFinale`; `tickBoss` calls `tickAnomalia` first. Each stage is its own body (`bodies.ts makeBody/swapBody`; the old one ends by a
loot-less `enemy:died`, `isRetired`; `boss:phase` each change). Phases `phase1.ts` (footnote duel, `footnote {correction}`), 2 (the hero's face),
`phase3.ts` (at racja 1 `killEnemy`, unique from `finalUnique`), `run:ended ukonczono` 2.8 s later (`settleCampaign`), main reprints
`story.finale.footnote` on the base (`ui/footnotes LONG_NOTE`). Spór: one comment per stage via `combat/spor.ts postPromptSpor(s, bus, boss, phase,
prompt)`. Hits: `hooks.modifyDamage` -> `gate.ts anomaliaHit` (phase 2 x `face.damageMul` at `bodyPoint`); `state.ts FACE_END_FRACTION` 0.4. Faces:
`AnomaliaFace {heroId, sporAnswer, start, tick, damageMul(s,e,x,y), done, stop, figure, parts?(e)}` (`index.ts`; `parts` drawn by
`render/enemyFigures.ts`), `registerFace`, `faceFor`, `faceKeys`; one per hero in `faces/<face>.ts`, state in a WeakMap per enemy, text
`story.finale.face.<hero>.*`. **Boot order**: only `game.ts` imports `register.ts`; the rest reads faces through `state.ts` (`faceOf`, `faceDrawing`,
`facePartsOf`, `captionKeyOf`, `wearsOwnBody`); lint `anomalia-boot-order` rejects a value import of `anomalia/index|register|faces/*` elsewhere.

## The easel (`src/render/easel/`, 2026-12-23): how a frame is made
Why: on a real phone the live version ran at 14 fps and flickered. The browser repainted every moving figure in every frame, and layers that came
and went (CSS-animated transform/opacity) were lost for single frames.
- **Sheets on the screen, always the same ones**: `#ground` (svg with `#page`, painted once per page, slid by the camera) -> `#easel` (canvas) -> `#stage` (svg: `#under`,
  `#world`, `#fx`; not shown) -> `#ui`. The number of layers does not change in play.
- **The SVG stays the drawing.** Figures, balloons and ink are made as before (`h`, `setAttribute`, `<g data-id>`, `poster.css`). The browser does not lay them out; a
  `MutationObserver` keeps an account, each root drawing is painted once per pose on a small sheet of its own, and a frame only lays the sheets
  (`drawImage`). A drawing that changes all the time is repainted every 3rd frame (`POSE_FRAMES`), small ones (`FEW` leaves) are drawn straight.
- **What the easel understands** (`geom.ts`, `look.ts`): path, circle, ellipse, rect, line, polyline, polygon, text/tspan; matrix/translate/rotate/scale; fill, stroke,
  dashes, opacity, fonts, `clip-path`, the hatch patterns and the stamp mask. Styles come from the same CSS through a cache keyed by parent, tag, class and style. A new SVG
  feature (gradient, image, filter) must be taught to it first; `node scripts/easel-diff.mjs --dist <build>` compares the easel with the browser pixel by pixel.
- **Never measure in the loop.** `render/boxes.ts pageBox(node)` and `wordsWidth(text)` answer from the easel's account; the camera converts with its own numbers
  (`camera.view`, `worldToScreen`, `screenToWorld`), not `getScreenCTM`.
- **A phone that does not keep up** (`setup.ts createPace`): when over 20% of 240 frames come late, figures are painted coarser, 2.5 -> 2 -> 1.5 device pixels per css px.
- **Ways of drawing by the address**: `#rysunki` = the browser draws the SVG (the old way), `#plotno` = as for a player even in a scripted browser; a scripted browser by default
  also lays the drawings out at `opacity: 0` (`data-easel="measured"`), so tests may use `getBoundingClientRect`. `#pouczenia` = lessons and the staged start in a scripted browser.
  Words join with `+` (`src/core/address.ts`). What works only when measured is a bug for the player: run the smoke once with `SMOKE_HASH=#plotno` before a release.
- **Measured** on a Xiaomi 11 Lite 5G NE, same fight, 40 opponents on the page: live before 13.8 fps; drawings 52.9 fps, 70 dropped frames; easel 59.4 fps, 13 dropped; the floor and the form alone 60.5.
  Main thread and raster 19.6 -> 10.0 ms a frame, GPU 16.0 -> 10.2 (alone 8.1 and 5.9). Flicker: none in the recordings. `scripts/phone-probe.mjs` repeats it over adb.
- **Ghost clicks** (`ui/sheet.ts guardGhostClicks`): a press on a word of a button is a press on the button (`controlOf`); a phone may send the click to the button's other word.

## The rework of 2026-12-23: new modules
- `combat/dispute.ts`: `ripostable(s, slot, type)`, streak on `RunState.dispute`, bus `dispute:answer|streak|miss`. `heroes/skills.ts padType(s, slot)`
  is the type a pad argues with now; `heroes/argument.ts sheetOf(sk)` is the skill's own printed type: hero files branch on `sheetOf`, never on `sk.type`.
- `systems/dodge.ts`: `player.dodge`, bus `player:dodge|dodged`. `systems/combat.ts`: `e.windup`, `WINDUP_S`, `ENEMY_BLOW`, `standOff`.
- `render/`: `palette`, `balloon`, `dispute` (ripostes; call `frame()` after `game.render`), `exitPointer` (same). `ui/`: `coverScene`, `baseMenu`,
  `jury` (the marks for a row of answers), `turnNote`, `poster.css` (last import of `main.ts`).
- `world/route.ts` (`routeTo`, `clearWay`, `alongRoute`; grid cached per page by `pageColliders(page).key`), `render/roomFloor.ts` (`drawRooms`), `ui/closing.ts`
  (`record(s)` before `game.stop()`, the returned function shows the poster after `go('baza')`).
- `RunOptions.office` (set by `game.ts start`) lays the devices and naradas and sets `RunState.routing`; a bare `createRun` in a test has none.
  `world/devices.ts` (`Page.devices`, `useDevice`, `tickDevices`), `world/meeting.ts` (`Page.meeting`), `world/referrals.ts` (`offerFor`, `askReferral` at
  the exit, `pickReferral`, `settleReferral` once the page is filled; `RunState.offer|referral`), `render/devices.ts` (`officeOf(page)`, `bindDevices().frame()`),
  `ui/choice.ts` (`bindChoices`; modals `skierowanie` and `nagroda`), `ui/referralArt.ts`, `ui/office.ts` (court widget, agenda). Hook: `__game.office`.
- `world/features.ts` (`isOpen(s, feature)`, `padOpen`), `world/opening.ts` (`openedAtStart`, `dueNow`, `openFeature`, `visitStand`; `RunState.opened|unseen|openedAt`,
  bus `feature:opened`), `world/errand.ts` (`errandOf`), `narration/opening.ts`: DESIGN 2.1b, 4.1. No list = everything open, which is what tests and the bot get.
- `combat/instance.ts`: `INSTANCE_AT`, `instanceOf(s)`, `tickInstance`, `appealOf(n, awake)`; bus `instance:changed|echo|appeal`.
- `world/daily.ts`: pure (`dailyFor(key)`, `fitDaily`, `scoreOf`, `gradeOf`, `enterResult`, `streakOf`); the book is `meta['daily']`. `RunState.daily` marks the mode:
  `save/autosave.ts`, `world/tunnel.ts` and the stops do nothing for it. `ui/daily.ts` (call, result, count, the slip on cover and board). Hook: `__game.daily`.
- `ui/lesson.ts`: `createLessons(root, fx, deps)`: `holding` (main.ts does not step the game while true), `frame(dt)`; steps `walk | claim | dodge`, `settings.lessons`
  keeps the learnt ones; `narration/onramp.ts` spares its notes about them (`taught()`). A scripted browser plays without lessons unless the address ends in `#pouczenia`.
- `enemies/turns.ts`: `callTurns(s, bus, shoots)` at the start of `updateEnemyAi` sets `EnemyRt.waits`; `servedAtOnce(s)`, `waitStep(dx, dy)`; the chase branch of
  `tickEnemy` obeys it. `render/quiet.ts`: `setFloor(() => Floor | null)` (main.ts) says what is on the page, `settle(x, y, w, h)` finds the spot (used by the `stamp`
  handler in `render/bindings.ts` and by `marginNote`), pure `quietSpot`, `coverCost`. `render/bubbleFocus.ts`: `setReply(box)` from `render/dispute.ts`,
  `captionShown(e)`, `captionPlaced(box)`. `render/ink.ts hushStamps(rect)`.
- `world/rulings.ts`: `CHAPTERS` (from `enemies/families.ts CLAIMS`), `cite(book, key)` called by `combat/dispute.ts riposte`, `toRulings`, `mergeRulings`; the book is
  `meta['rulings']`, the run argues with its own copy (`RunState.rulings`) and `save/autosave.ts withCharacter` merges it back. `ui/rulings.ts` opens from the desk.
- `world/gate.ts wayOn(s)` is where the road leads now. `world/base.ts reachableCells` stays on the floors of the rooms (`route.ts inRoom`): use it, never a
  fill of your own, to put anything a player must reach.
- `render/`: `tear`, `townsfolk`; `ui/`: `posters`, `deathArt`, `updateArt`.
- `scripts/smoke-office.mjs` is the smoke leg for all of this (5 s alone against a preview). `npm run balance`: `BAL_MODE=daily` (`BAL_SEED` = day offset from
  2026-12-01), `BAL_SKILL=0.85` plays with human reflexes and slips instead of a machine's.
