import { pageBox } from './render/boxes';
import type { Camera } from './render/camera';
import type { Easel } from './render/easel/easel';
import { dist } from './core/vec';
import type { Screen } from './core/events';
import type { Game } from './game';
import { currentTheme, setTheme, type Theme } from './render/stage';
import { addFootnote } from './ui/footnotes';
import type { Enemy } from './entities';
import type { Bus } from './core/events';
import { applyDamage } from './systems/combat';
import { createPickup, createPotwierdzeniePickup } from './entities/factory';
import { createRng } from './core/rng';
import { addItem, equipItem } from './items/inventory';
import { makeSetPiece } from './items/setPieces';
import { renameItem } from './items/rename';
import { reclaimRefusal } from './economy/reklamacja';
import { recomputeStats } from './items/stats';
import { UNIQUES_BY_ID, makeUnique } from './items/uniques';
import type { Awizo, SetId } from './items/types';
import { issueAwizo } from './items/delivery';
import { rollItem } from './items/generate';
import { HELD_CAP, heldOf, useHeld } from './systems/recovery';
import { nextId } from './world/run';
import { exportText, parseArchive } from './save/export';
import { attack as attackWith } from './systems/combat';
import { fireAuto } from './heroes/auto';
import type { Input } from './input';
import type { Character } from './save/character';
import type { MetaState, Settings } from './save/save';
import { steerVector } from './ui/joystick';
import { currentOrient, effectiveSteering, type Orient, type Steering } from './ui/layout';
import type { RunOptions, RunState } from './world/run';
import { openKiosk } from './economy/kiosk';
import { fillDemoInventory, giveRandomItem } from './items/demo';
import type { Item, ItemTier, Slot } from './items';
import { mountSklep, type SklepHandle } from './ui/sklep';
import { mountGallery } from './ui/itemGallery';
import { createHeroHook, type HeroHook } from './heroes/hook';
import type { Aim } from './heroes/aim';
import { castSkill } from './heroes/skills';
import { holdPad, releasePad, tapUltimatePad, ultimatePadInfo } from './ui/pads';
import { setMeterForUi } from './ui/ultimate';
import { castUltimate, meterOf, ultimateReady } from './heroes/ultimate';
import { screenLayout, type ScreenLayout } from './render/keepOut';
import { heroDef, skillAt } from './heroes/defs';
import { categoryOf, loadoutAdvice, runCapstone, specializationOf } from './heroes/specializations';
import { createEnemyHook, createSporHook, type EnemyHook, type SporHook } from './enemies/hook';
import { createAudioHook, type AudioHook } from './audio/hook';
import type { CampaignView } from './ui/ticketModel';
import type { PriorityId } from './world/campaign';
import { createContentHook, type ContentHook } from './world/content';
import type { DailyBook, DailyTicket } from './world/daily';
import { createOfficeHook, type OfficeHook } from './world/officeHook';
import { createQuestHook, type QuestHook } from './world/quests';
import { createStopsHook, type StopsHook } from './world/stops';
import { gateHolds, installGate, type GateKind } from './world/gate';
import { redrawGate } from './render/obstacles';
import { createFinaleHook, type FinaleHook } from './enemies/anomalia/hook';

export interface GateHook {
  /** Put a gate on the current run page (default) or page `opts.page`; the barrier is drawn at once. False without an exit or when one is there already. */
  set(kind: GateKind, opts?: { page?: number; id?: string; need?: number }): boolean;
  /** The gate of the current page: whether it holds, its obstacle and colliders, the distance of the player from the exit. Null without a gate. */
  info(): { kind: GateKind; holds: boolean; obstacle: boolean; colliders: number; dist: number; look: string | null; figure: boolean; keyTeczka: boolean; elite: number | null } | null;
  /** Stand 260 units from the blocked corner on its diagonal and run one step: the footnote naming the condition is written. */
  approach(): boolean;
  /** Walk toward the exit corner for `seconds` of game time: how close the player got and whether the page turned. */
  push(seconds: number): { dist: number; turned: boolean; page: number };
}

export interface GameHook {
  /** Start a run from a seed (default 1) and show the run screen. */
  start(seed?: number, opts?: RunOptions): void;
  /** Run the simulation for `seconds` of game time at once (60 Hz steps). */
  advance(seconds: number): void;
  /** The easel (render/easel), when it paints: `settle()` shows every drawing in its present pose, `stats` counts the last frame. */
  readonly easel: Pick<Easel, 'settle' | 'stats'> | null;
  /** The live run (read-only use in shots and tests). */
  state(): RunState | null;
  /** Play the page turn to page `index` at once, as if the exit was reached. */
  turnTo(index: number): void;
  meta(): MetaState;
  setMeta(meta: MetaState): void;
  screen(): Screen;
  go(screen: Screen): void;
  /**
   * One attack at the nearest enemy, as the step would do it (pulled into view if far): by the player's auto-attack
   * (a thrown shot for the ranged heroes, the Kartograf's laser at once) or, with 'enemy', that enemy's blow at the player. Emits attack:started.
   */
  attack(who?: 'player' | 'enemy'): boolean;
  /** Wound the nearest enemy without killing it (moves it near the player first if far away). */
  hitEnemy(): boolean;
  /** Kill the nearest enemy through the normal path (blot, strike, pickup, footnote). */
  killEnemy(): boolean;
  /** Take away `amount` racja from the player (lethal amounts kill). */
  hurtPlayer(amount: number): void;
  /** Put the player at world (x, y) and clear its walk target. */
  placePlayer(x: number, y: number): void;
  /** Where a drawing of the figures' or the ink's layer is on the screen, css px, also on a phone, where the browser does not know. */
  rectOf(node: SVGGraphicsElement): { left: number; right: number; top: number; bottom: number; width: number; height: number } | null;
  /** Page units to css px, as the camera shows them now: x = a * px + e, y = d * py + f. Asked of the camera, since nobody lays the stage out on a phone. */
  screenMatrix(): { a: number; d: number; e: number; f: number };
  /** Potwierdzenia (systems/recovery.ts): lay one slip `dist` units from the player (default 60); the held count; set it (0..5); tap the note. */
  dropPotwierdzenie(dist?: number): void;
  heldPotwierdzenia(): number;
  setHeldPotwierdzenia(n: number): void;
  usePotwierdzenie(): boolean;
  setTheme(theme: Theme): void;
  theme(): 'day' | 'night';
  footnote(text: string): void;
  /** The printed footnotes, oldest first (the last 60): their numbers run on through one ticket, base page and run. */
  notes(): { n: number; text: string }[];
  /** Put a rolled item of `tier` (default zwykly) into the inventory; returns it, or null when there is no run or no room. */
  giveItem(tier?: ItemTier | 'unikatowy', slot?: Slot): Item | null;
  /**
   * S17: put a named item into the inventory: piece 0..2 of a set (`{set, piece}`) or a paragraph unique (`{unique}`); `wear` puts it
   * on, `ground` leaves it on the page beside the player instead. Returns it, or null when there is no run or no room.
   */
  giveNamed(what: { set: SetId; piece: 0 | 1 | 2 } | { unique: string }, opts?: { wear?: boolean; ground?: boolean }): Item | null;
  /** Recompute the player's stats, sets and grants after a script changed `equipment` by hand. */
  recomputeStats(): void;
  /** Regenerate an item's name from its base and affixes after a script changed `affixes` by hand (grammar agreement included). */
  renameItem(item: Item): string;
  /** Why the kiosk would refuse a Reklamacja of `item` on the current planet (economy/reklamacja.ts), or null when it would take it. */
  reclaimRefusal(item: Item): string | null;
  /**
   * S18: put a delivery notice on the player: a set piece, a unique or a rolled item of `tier`. `page` 0 (default) = waiting at the base
   * paczkomat, N = the paczkomat of page N of the run. Returns it, or null when there is no state or the name is unknown.
   */
  giveAwizo(what: { set: SetId; piece: 0 | 1 | 2 } | { unique: string } | { tier: ItemTier }, page?: number): Awizo | null;
  /** The delivery notices the player holds. */
  awizos(): { n: number; page: number; age: number; name: string }[];
  /** S18: end the run as the game does (`run:ended`, once): the ticket is filed and the base page of the next one shows. */
  endRun(outcome?: 'zgloszenie' | 'petla' | 'zawieszenie' | 'ukonczono'): void;
  /** Mount a screenshot gallery of item figures over the screen (S8): tiers per slot, all 40 bases, absurd-affix marks, ground plates. */
  itemGallery(mode: 'tiers' | 'bases' | 'affixes' | 'ground'): void;
  /** Replace the inventory with six fixed items (two worn, one niekompatybilny, a unique, a free version). */
  demoInventory(): void;
  /** Open the Załączniki sheet (same as the pad). */
  openInventory(): void;
  /** Open the base Sklep sheet over the current screen (gwiazdki are topped up to 40 if lower). */
  openSklep(): void;
  /** Tap the in-run kiosk: the sheet when the office is open, a bot footnote otherwise. */
  openKiosk(): string;
  /** Hero skills, updates, permissions and deaths (heroes/hook.ts). */
  hero: HeroHook;
  /**
   * Fire skill 1, 2 or 3 with an aim now: `{kind:'kierunek', dx, dy}`, `{kind:'wskazanie', x, y}` (world units) or
   * `{kind:'auto'}` (heroes/aim.ts). False on cooldown or if nothing happened.
   */
  aimCast(slot: 1 | 2 | 3, aim: Aim): boolean;
  /** Hold skill pad 1..3 with the finger (dx, dy) css px from the pad's centre (0, 0 = back on the pad); the preview is drawn. */
  holdPad(slot: 1 | 2 | 3, dx: number, dy: number): void;
  /** Lift the finger held by `holdPad`: the skill fires with that aim, or nothing if the finger is back on the pad. True when a cast was asked for. */
  releasePad(slot: 1 | 2 | 3): boolean;
  /** Press the ultimate stamp pad (S3). True when a cast happened (the pad is disabled until the meter is full). */
  tapUltimate(): boolean;
  /** What the ultimate pad shows: ready, drawn disabled, strokes inked, hidden (below the level of the first ultimate). Null before the pads exist. */
  ultimatePad(): { ready: boolean; off: boolean; inked: number; hidden: boolean } | null;
  /** What the HUD, pads and margin notes cover, in css px (render/keepOut.ts), measured now if stale. */
  keepOut(): ScreenLayout | null;
  /** Set the player's level directly (no update form, no reputacja): shows the ultimate pad at FIRST_ULTIMATE_LEVEL and lets the cast go. */
  setLevel(level: number): void;
  /** Set the Argument meter (0..1) of the live run, for the interface only (shots, the pad leg). */
  setMeterUi(v: number): void;
  /** Fill the Argument meter of the live run (default full). The meter itself, not only its drawing. */
  fillMeter(v?: number): void;
  /** Cast the hero's ultimate now (heroes/ultimate.ts): needs a full meter. True when cast. */
  castUltimate(): boolean;
  /** Plain data: the meter and the running ultimates. */
  ultimateInfo(): { meter: number; ready: boolean; active: string[]; paragraph: number } | null;
  /** Choose the specialization of the live run (null = none); true when it is a column of the hero (heroes/specializations.ts). */
  setSpecialization(id: string | null): boolean;
  /** Plain data: pad skill ids, categories, the chosen specialization, the capstone in force (skill id or null), advice. */
  loadoutInfo(): { pads: string[]; categories: (string | null)[]; specialization: string | null; capstone: string | null; advice: string[] } | null;
  /** Families, bosses and statuses on demand (enemies/hook.ts). */
  enemies: EnemyHook;
  /** The boss argument: answer a reply, read the prompt and the x2 window (enemies/hook.ts). */
  spor: SporHook;
  /** Offline audio renders and the live context state (audio/hook.ts). */
  audio: AudioHook;
  /** Page content (world/content.ts): teczki, seals, events; stamps on the player. */
  content: ContentHook;
  /** Devices, the narada and the referrals (world/officeHook.ts). */
  office: OfficeHook;
  /** Side tickets (world/quests.ts): the board's offers, taking, finishing and reporting one. */
  quests: QuestHook;
  /** Przystanki (world/stops.ts, S21a): the registered stops, registering one, standing at the post, travelling from the board. */
  stops: StopsHook;
  /** Page gates (world/gate.ts), the fixture of S11a: no real planet carries one yet. */
  gate: GateHook;
  /** The finale (S15, enemies/anomalia/hook.ts): start the final ticket for a hero, read its stage, skip to a phase. */
  finale: FinaleHook;
  /** Choose joystick or tap as the player would in the settings (it is remembered as his choice). */
  setSteering(steering: Steering): void;
  /** The left-handed mirror, as the settings screen sets it. */
  setLeftHanded(on: boolean): void;
  /** Merge into the saved settings and apply them (text size, damage numbers, bug button, ...). */
  setSettings(patch: Partial<Settings>): void;
  /** The archive file's text as "Zapisz archiwum do pliku" writes it (save/export.ts). */
  exportArchive(): string;
  /** Read an archive's text and, when valid, replace the save as a confirmed import does. False when the file is refused. */
  importArchive(text: string): boolean;
  /** What steers now: the layout orientation and the steering in force. */
  controls(): { orient: Orient; steering: Steering };
  /** Hold the stick at a finger offset of (dx, dy) css px from its centre (null lets go). Needs joystick mode. */
  joystick(dx: number, dy: number): void;
  /** The pause button: hold the run and open the pause sheet. False when a form or the sheet already holds it. */
  pause(): boolean;
  /** Wznów on the pause sheet. */
  resume(): void;
  /** Zakończ zgłoszenie on the pause sheet: character and bookmark saved, back to the base. */
  endTicket(): void;
  /** "Wznów zgłoszenie nr ..." on the base; false when there is no bookmark. */
  resumeTicket(): boolean;
  /** The Tunel note on the HUD: cut a hole at the player's feet. False when nothing can be cut now. */
  openTunnel(): boolean;
  /**
   * Walk onto the open hole: the hole is armed, the player is put on it and one step runs, so the real rule takes him in
   * (the run is held, the screen is 'baza'). False when no tunnel is open or the screen did not change.
   */
  enterTunnel(): boolean;
  /** "Wróć do zgłoszenia" on the base: the held run continues. False when none is held. */
  returnFromTunnel(): boolean;
  /** The saved character record (null before the first save). */
  character(): Character | null;
  /**
   * The base page of a planet (DESIGN 4.1) for `seed` (default: the next ticket's planet), as `go('baza')` shows it: a
   * walkable page with the stations, no enemies, the exit open. Returns the state.
   */
  startBase(seed?: number): RunState;
  /** Walk up to a station and tap it: its sheet opens ('biurko' the desk, 'kiosk' the Sklep, 'tablica' the settings, 'paczkomat' a footnote). */
  station(name: 'biurko' | 'kiosk' | 'tablica' | 'paczkomat' | 'urzednik' | 'przystanek'): boolean;
  /** The ticket form's button without the sheet: the plan on the desk is accepted again (the exit is open anyway). False outside the base. */
  acceptTicket(): boolean;
  /** Zgłoszenie dnia (world/daily.ts): the calling poster, a start, the end of an attempt, the book. */
  daily: {
    call(key: string): void;
    start(key: string): boolean;
    file(won: boolean): boolean;
    book(): DailyBook;
    ticket(key: string): DailyTicket;
  };
  /** Show the ticket form and the cards as for another campaign state (null: the real one). */
  setCampaignView(v: CampaignView | null): void;
  showCard(kind: 'opening' | 'chapter' | 'rewritten' | 'finale' | 'reopened'): void;
  /** The priority chosen on the ticket accepted last. */
  priority(): PriorityId;
  /**
   * Put the player into the exit of the base page and run one step: the page turn to the first page of
   * the run (or the bookmarked page) starts (the run begins). Returns whether the turn started.
   */
  walkToExit(): boolean;
  /** Plain-data snapshot for assertions. */
  snapshot(): { screen: Screen; time: number; hp: number; enemies: number; pickups: number; kills: number; x: number; y: number } | null;
}

declare global {
  interface Window {
    __game?: GameHook;
  }
}

export interface HookDeps {
  game: Game;
  camera: Pick<Camera, 'view'>;
  easel: Easel | null;
  getScreen(): Screen;
  go(screen: Screen, seed?: number, opts?: RunOptions): void;
  getMeta(): MetaState;
  setMeta(meta: MetaState): void;
  bus: Bus;
  input: Input;
  /** Merge into the saved settings and apply them (main.ts). */
  changeSettings(patch: Partial<Settings>): void;
  pause(): boolean;
  resume(): void;
  endTicket(): void;
  resumeTicket(): boolean;
  openTunnel(): boolean;
  returnFromTunnel(): boolean;
  startBase(seed?: number): RunState;
  station(name: 'biurko' | 'kiosk' | 'tablica' | 'paczkomat' | 'urzednik' | 'przystanek'): boolean;
  /** Travel from the base to a registered stop, as a tap on the stop board does (main.ts `travelToStop`). */
  travelToStop(planet: number, index: number): boolean;
  acceptTicket(): boolean;
  /** Zgłoszenie dnia (world/daily.ts): the calling poster, a start, the end of an attempt, the book. */
  daily: {
    call(key: string): void;
    start(key: string): boolean;
    file(won: boolean): boolean;
    book(): DailyBook;
    ticket(key: string): DailyTicket;
  };
  /** Show the ticket form and the cards as for another campaign state (null: the real one). */
  setCampaignView(v: CampaignView | null): void;
  showCard(kind: 'opening' | 'chapter' | 'rewritten' | 'finale' | 'reopened'): void;
  /** The priority chosen on the ticket accepted last. */
  priority(): PriorityId;
  /** The footnotes as printed (ui/footnotes.ts `recent`). */
  notes(): { n: number; text: string }[];
  /** Replace the save as the desk's confirmed import does (main.ts `importSave`). */
  importSave(meta: MetaState): void;
}

const NEAR = 90;

let skHandle: SklepHandle | null = null;

export function installTestHook(deps: HookDeps): void {
  const { game } = deps;

  /** Nearest enemy, pulled into view if needed so screenshots are deterministic. */
  function nearest(): Enemy | null {
    const s = game.state;
    if (!s) return null;
    let best: Enemy | null = null;
    for (const e of s.enemies) if (!best || dist(e, s.player) < dist(best, s.player)) best = e;
    if (best && dist(best, s.player) > 150) {
      best.x = s.player.x + NEAR;
      best.y = s.player.y - 20;
      best.home = { x: best.x, y: best.y };
    }
    return best;
  }

  window.__game = {
    start: (seed = 1, opts) => deps.go('run', seed, opts),
    easel: deps.easel,
    advance(seconds) {
      const steps = Math.round(seconds * 60);
      for (let i = 0; i < steps; i++) game.update(1 / 60);
    },
    state: () => game.state,
    hero: createHeroHook(game, deps.bus),
    aimCast(slot, aim) {
      const st = game.state;
      return st ? castSkill(st, deps.bus, (slot - 1) as 0 | 1 | 2, false, aim) : false;
    },
    holdPad,
    releasePad,
    tapUltimate: tapUltimatePad,
    ultimatePad: ultimatePadInfo,
    keepOut: screenLayout,
    setLevel: (level) => {
      if (game.state) game.state.player.level = Math.max(1, Math.floor(level));
    },
    setMeterUi: (v) => {
      if (game.state) setMeterForUi(game.state, v);
    },
    fillMeter: (v = 1) => {
      if (game.state) game.state.player.meter = Math.min(1, Math.max(0, v));
    },
    castUltimate: () => (game.state ? castUltimate(game.state, deps.bus) : false),
    ultimateInfo() {
      const st = game.state;
      if (!st) return null;
      return { meter: meterOf(st.player), ready: ultimateReady(st.player), active: (st.hero.ult?.active ?? []).map((u) => u.id), paragraph: st.hero.ult?.para ?? 1 };
    },
    setSpecialization(id) {
      const st = game.state;
      if (!st) return false;
      if (id === null) {
        delete st.hero.spec;
        return true;
      }
      if (!specializationOf(st.player.heroId, id)) return false;
      st.hero.spec = id;
      return true;
    },
    loadoutInfo() {
      const st = game.state;
      if (!st) return null;
      const skills = heroDef(st.player.heroId).skills;
      const cap = runCapstone(st);
      return {
        pads: st.hero.pads.map((i) => skillAt({ skills }, i).id),
        categories: st.hero.pads.map((i) => categoryOf(skillAt({ skills }, i))),
        specialization: st.hero.spec ?? null,
        capstone: cap ? cap.capstone.skill : null,
        advice: loadoutAdvice({ heroId: st.player.heroId, pads: st.hero.pads }),
      };
    },
    enemies: createEnemyHook(() => game.state, deps.bus),
    spor: createSporHook(() => game.state, deps.bus),
    finale: createFinaleHook({ getState: () => game.state, bus: deps.bus, start: (seed, opts) => deps.go('run', seed, opts), step: () => game.update(1 / 60) }),
    audio: createAudioHook(),
    content: createContentHook(() => game.state, deps.bus),
    office: createOfficeHook(() => game.state, deps.bus),
    quests: createQuestHook(() => game.state, deps.bus),
    stops: createStopsHook(() => game.state, deps.bus, deps.travelToStop),
    gate: {
      set(kind, opts = {}) {
        const s = game.state;
        const page = s?.pages[opts.page ?? s.pageIndex];
        if (!s || !page) return false;
        const ok = installGate(page, { kind, ...(opts.id ? { id: opts.id } : {}), ...(opts.need ? { need: opts.need } : {}) });
        if (ok && page === s.page) redrawGate(page);
        return ok;
      },
      info() {
        const s = game.state;
        const g = s?.page.gate;
        if (!s || !g) return null;
        const o = s.page.obstacles.find((p) => p.kind === 'gate');
        return { kind: g.kind, holds: gateHolds(s, g), obstacle: o !== undefined, colliders: o?.colliders.length ?? 0, dist: s.page.exit ? dist(s.player, s.page.exit) : -1, look: g.look ?? null, figure: g.figure !== undefined, keyTeczka: g.keyTeczka === true, elite: g.eliteId ?? null };
      },
      approach() {
        const s = game.state;
        const e = s?.page.exit;
        if (!s || !e || s.phase !== 'run') return false;
        const k = 260 / Math.SQRT2;
        s.player.x = e.x + (e.corner[1] === 'l' ? k : -k);
        s.player.y = e.y + (e.corner[0] === 't' ? k : -k);
        s.player.target = null;
        s.enemies.length = 0;
        game.update(1 / 60);
        return true;
      },
      push(seconds) {
        const s = game.state;
        const e = s?.page.exit;
        if (!s || !e) return { dist: -1, turned: false, page: -1 };
        const from = s.pageIndex;
        s.enemies.length = 0;
        s.player.target = { x: e.x, y: e.y };
        for (let i = 0; i < Math.round(seconds * 60) && s.pageIndex === from; i++) {
          s.enemies.length = 0;
          if (!s.player.target) s.player.target = { x: e.x, y: e.y };
          game.update(1 / 60);
        }
        return { dist: dist(s.player, e), turned: s.pageIndex !== from || s.turning, page: s.pageIndex };
      },
    },
    turnTo(index) {
      const s = game.state;
      if (!s || s.turning) return;
      s.turning = true;
      deps.bus.emit('page:turn', { from: s.pageIndex, to: index });
    },
    meta: () => deps.getMeta(),
    setMeta: (m) => deps.setMeta(m),
    screen: () => deps.getScreen(),
    go: (screen) => deps.go(screen),
    attack(who = 'player') {
      const e = nearest();
      const s = game.state;
      if (!e || !s) return false;
      if (who === 'enemy') attackWith(s, deps.bus, e, s.player);
      else if (!fireAuto(s, s.player, e, deps.bus)) attackWith(s, deps.bus, s.player, e);
      return true;
    },
    hitEnemy() {
      const e = nearest();
      const s = game.state;
      if (!e || !s) return false;
      applyDamage(s, deps.bus, e, 4, false);
      return true;
    },
    killEnemy() {
      const e = nearest();
      const s = game.state;
      if (!e || !s) return false;
      applyDamage(s, deps.bus, e, e.hp + 1, false);
      return true;
    },
    hurtPlayer(amount) {
      const s = game.state;
      if (s && s.status === 'running' && s.phase === 'run') applyDamage(s, deps.bus, s.player, amount, false);
    },
    dropPotwierdzenie(dist = 60) {
      const s = game.state;
      if (s) s.pickups.push(createPotwierdzeniePickup(nextId(s), s.player.x + dist, s.player.y));
    },
    heldPotwierdzenia: () => game.state ? heldOf(game.state.player) : 0,
    setHeldPotwierdzenia(n) {
      const s = game.state;
      if (s) s.player.potwierdzenia = Math.max(0, Math.min(HELD_CAP, Math.floor(n)));
    },
    usePotwierdzenie() {
      const s = game.state;
      return s ? useHeld(s, deps.bus) : false;
    },
    rectOf(node) {
      const box = pageBox(node);
      if (!box) return null;
      const { x, y, k } = deps.camera.view;
      const [left, right, top, bottom] = [(box.x0 - x) * k, (box.x1 - x) * k, (box.y0 - y) * k, (box.y1 - y) * k];
      return { left, right, top, bottom, width: right - left, height: bottom - top };
    },
    screenMatrix() {
      const { x, y, k } = deps.camera.view;
      return { a: k, d: k, e: -x * k, f: -y * k };
    },
    placePlayer(x, y) {
      const s = game.state;
      if (!s) return;
      s.player.x = x;
      s.player.y = y;
      s.player.target = null;
    },
    setTheme,
    theme: currentTheme,
    footnote: addFootnote,
    notes: () => deps.notes(),
    giveItem(tier = 'zwykly', slot) {
      const st = game.state;
      if (!st) return null;
      return giveRandomItem(st.player, st.nextItemNumber++, tier, Math.max(1, st.player.level + st.pageIndex), slot);
    },
    recomputeStats() {
      if (game.state) recomputeStats(game.state.player);
    },
    renameItem: (item) => renameItem(item),
    reclaimRefusal: (item) => reclaimRefusal(item, game.state?.plan?.planet ?? 0)?.reason ?? null,
    giveAwizo(what, page = 0) {
      const st = game.state;
      if (!st) return null;
      const level = Math.max(1, st.player.level + st.pageIndex);
      let item: Item | null = null;
      if ('set' in what) item = makeSetPiece(createRng(0x5e7 + what.piece), what.set, level, what.piece);
      else if ('unique' in what) {
        const def = UNIQUES_BY_ID.get(what.unique);
        item = def ? makeUnique(def, 0x7000 + st.nextItemNumber, level) : null;
      } else item = rollItem(createRng(0xa51 + st.nextItemNumber), { level, tier: what.tier });
      return item ? issueAwizo(st, item, page) : null;
    },
    endRun: (outcome = 'zgloszenie') => deps.bus.emit('run:ended', { outcome }),
    awizos: () => (game.state?.player.awizos ?? []).map((a) => ({ n: a.n, page: a.page, age: a.age, name: a.item.name })),
    giveNamed(what, opts) {
      const st = game.state;
      if (!st) return null;
      const level = Math.max(1, st.player.level + st.pageIndex);
      let item: Item | null = null;
      if ('set' in what) item = makeSetPiece(createRng(0x5e7 + what.piece), what.set, level, what.piece);
      else {
        const def = UNIQUES_BY_ID.get(what.unique);
        item = def ? makeUnique(def, 0x7000 + st.nextItemNumber, level) : null;
      }
      if (!item) return null;
      item.number = st.nextItemNumber++;
      if (opts?.ground) {
        st.pickups.push(createPickup(nextId(st), st.player.x + 46, st.player.y - 10, item.number, item));
        return item;
      }
      if (!addItem(st.player, item)) return null;
      if (opts?.wear) equipItem(st.player, item);
      return item;
    },
    itemGallery: mountGallery,
    demoInventory() {
      const st = game.state;
      if (st) {
        fillDemoInventory(st.player);
        st.nextItemNumber = 15;
      }
    },
    openInventory: () => deps.bus.emit('inventory'),
    openSklep() {
      const st = game.state;
      const root = document.getElementById('ui');
      if (!root) return;
      const player = st?.player ?? { gwiazdki: 40, inventory: [], level: 1 };
      if (player.gwiazdki < 40) player.gwiazdki = 40;
      skHandle?.unmount();
      skHandle = mountSklep(root, deps.getMeta(), player);
    },
    openKiosk: () => openKiosk(),
    setLeftHanded: (on) => deps.changeSettings({ leftHanded: on }),
    setSettings: (patch) => deps.changeSettings(patch),
    exportArchive: () => exportText(deps.getMeta()),
    importArchive(text) {
      const res = parseArchive(text);
      if (res.ok) deps.importSave(res.meta);
      return res.ok;
    },
    setSteering: (steering) => deps.changeSettings({ steering, steeringTouched: true }),
    controls: () => ({ orient: currentOrient(), steering: effectiveSteering(deps.getMeta().settings, currentOrient()) }),
    joystick(dx, dy) {
      deps.input.inject(dx === 0 && dy === 0 ? null : steerVector(dx, dy));
    },
    pause: () => deps.pause(),
    resume: () => deps.resume(),
    endTicket: () => deps.endTicket(),
    resumeTicket: () => deps.resumeTicket(),
    openTunnel: () => deps.openTunnel(),
    enterTunnel() {
      const s = game.state;
      if (!s?.tunnel) return false;
      s.tunnel.armed = true;
      s.player.x = s.tunnel.x;
      s.player.y = s.tunnel.y;
      s.player.target = null;
      game.update(1 / 60);
      return deps.getScreen() === 'baza';
    },
    returnFromTunnel: () => deps.returnFromTunnel(),
    character: () => deps.getMeta().character ?? null,
    startBase: (seed) => deps.startBase(seed),
    station: (name) => deps.station(name),
    acceptTicket: () => deps.acceptTicket(),
    daily: deps.daily,
    setCampaignView: (v) => deps.setCampaignView(v),
    showCard: (kind) => deps.showCard(kind),
    priority: () => deps.priority(),
    walkToExit() {
      const s = game.state;
      const exit = s?.page.exit;
      if (!s || s.phase !== 'base' || !exit) return false;
      s.player.x = exit.x + (exit.corner[1] === 'l' ? 45 : -45);
      s.player.y = exit.y + (exit.corner[0] === 't' ? 45 : -45);
      s.player.target = null;
      game.update(1 / 60);
      return s.turning;
    },
    snapshot() {
      const s = game.state;
      if (!s) return null;
      return {
        screen: deps.getScreen(),
        time: s.time,
        hp: s.player.hp,
        enemies: s.enemies.length,
        pickups: s.pickups.length,
        kills: s.kills,
        x: s.player.x,
        y: s.player.y,
      };
    },
  };
}
