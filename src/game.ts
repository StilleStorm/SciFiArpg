import type { Bus } from './core/events';
import type { Entity } from './entities';
import type { Input, MouseHold } from './input';
import type { Enemy } from './entities/types';
import { aimsAtMouse, cursorWorld } from './ui/keys';
import { t } from './i18n';
import type { Camera } from './render/camera';
import { bindEnemyFx, enemyBuilder } from './render/enemyFigures';
import { createViews, type Views } from './render/view';
import { groundBuilders } from './render/figures';
import { drawFinalePage } from './render/finale';
import { drawPage } from './render/obstacles';
import { drawBase, type BaseView } from './render/stations';
import { questPlanet } from './world/quests';
import { freeViewRect, headerFrame, keepOutBlocks, viewZoom } from './render/camera';
import { BASE_H, BASE_W, stationAt } from './world/base';
import { onPageEntered } from './world/laws';
import { baseHeaderFor, headerFor, tapKiosk } from './world/pageTurn';
import { tapGateFigure } from './world/gate';
import { tapStop } from './world/stops';
import { tapMark } from './render/ink';
import type { Stage } from './render/stage';
import { createSim } from './systems/step';
import { installItems } from './items/install';
import { createRun, type RunOptions, type RunState } from './world/run';
import { createHeroLayer, type HeroLayer } from './heroes/layer';
import './enemies/anomalia/register'; // the five faces of the Anomalia, after the heroes (enemies/anomalia/state.ts says why)
import { heroBuilders, wrapEnemyBuilder } from './render/heroFigures';
import { bindHeroFx, zoneBuilder } from './render/heroFx';
import { createUltFx } from './render/ultFx';
import { createExitReveal } from './render/exitReveal';
import { createHeaderYield } from './render/headerYield';
import { createPropYield } from './render/propYield';
import { createStaticCull } from './render/staticCull';
import { updateBubbleFocus } from './render/bubbleFocus';

export interface Game {
  readonly state: RunState | null;
  readonly views: Views;
  /** Hero skills, update form and death forms (heroes/layer.ts). */
  readonly hero: HeroLayer;
  start(seed: number, opts?: RunOptions): RunState;
  /**
   * Make a run that was held (the service tunnel) the live state again: its page and entities are drawn anew, nothing in the
   * state changes. The caller resumes it (`resume()`), which needs the state to be 'paused' by this game's `pause()`.
   */
  adopt(s: RunState): void;
  /** Leave the run: the views and the page are cleared and input is off. */
  stop(): void;
  /** The pause sheet holds the run: status 'paused', input off, `game:paused {paused: true}`. False when a sheet or a form already holds it. */
  pause(): boolean;
  /** Take the run back exactly as it was (the same state object). False when this game did not pause it. */
  resume(): boolean;
  readonly paused: boolean;
  update(dt: number): void;
  render(dtSec: number): void;
  /** A tap on the page. `walk` false (joystick mode): do not walk there, only the kiosk and the bot hear it. */
  onTap(clientX: number, clientY: number, walk?: boolean): void;
  /** Desktop "mysz" (input.ts): a mouse button went down. Ground = walk there, an enemy = walk to it and attack it, stand = attack in place. */
  onMouse(hold: MouseHold): void;
}

/** Ties run state to the stage: simulation step, view sync, camera. Owns no rules. */
export function createGame(stage: Stage, bus: Bus, camera: Camera, input: Input, bounds?: { w: number; h: number }): Game {
  const views = createViews(stage.world, {
    ...groundBuilders,
    ...heroBuilders,
    enemy: wrapEnemyBuilder(enemyBuilder),
    zone: zoneBuilder,
  });
  const hero = createHeroLayer({ root: stage.ui, bus, views, input, getState: () => state });
  bindHeroFx(bus, stage.fx);
  const ultFx = createUltFx(stage.fx);
  bindEnemyFx(bus, () => camera.view.x + camera.w / 2);
  const exits = createExitReveal(stage.page);
  const headerYield = createHeaderYield(stage.page);
  const propYield = createPropYield(stage.page);
  const staticCull = createStaticCull(stage.page);
  const sim = createSim(bus);
  installItems(stage.ui, bus, () => state);
  const ents: Entity[] = [];
  /** Every entity of the run, in the order the views are layered. */
  const collect = (s: RunState): Entity[] => {
    ents.length = 0;
    ents.push(s.player);
    for (const e of s.enemies) ents.push(e);
    for (const k of s.pickups) ents.push(k);
    for (const p of s.projectiles) ents.push(p);
    for (const m of s.summons) ents.push(m);
    for (const z of s.zones) ents.push(z);
    return ents;
  };
  let state: RunState | null = null;
  let pausedByGame = false;
  /** Render clock for the base page (ms): the base does not advance `RunState.time`, which drives the figures' walk cycle in the run. */
  let animMs = 0;
  /** Where the hero was seen last, and how far the view leans ahead of the walk (world units). */
  const seenAt = { x: 0, y: 0 };
  const ahead = { x: 0, y: 0 };
  /** The drawn base page, while the state is in the base (labels, the exit, the header). */
  let baseView: BaseView | null = null;
  /** The camera's page bounds follow the page that is shown (the base page is smaller than the run's pages). */
  const fitBounds = (page: { w: number; h: number }): void => {
    if (!bounds) return;
    bounds.w = page.w;
    bounds.h = page.h;
  };

  /** Draw the run page into the #page layer: the finale's one page is the base again, struck through (render/finale.ts). */
  const drawRunPage = (s: RunState): void => {
    const header = headerFor(s, headerFrame(camera));
    if (s.plan?.kind === 'final' && s.page.base) drawFinalePage(stage.page, s.page, header, s.plan.planet);
    else drawPage(stage.page, s.page, header);
  };

  const game: Game = {
    get state() {
      return state;
    },
    views,
    hero,
    get paused() {
      return pausedByGame;
    },
    pause() {
      const s = state;
      if (!s || pausedByGame || s.status !== 'running' || s.modal) return false;
      s.status = 'paused';
      pausedByGame = true;
      input.setEnabled(false);
      bus.emit('game:paused', { paused: true });
      return true;
    },
    resume() {
      const s = state;
      if (!s || !pausedByGame) return false;
      pausedByGame = false;
      if (s.status === 'paused') s.status = 'running';
      input.setEnabled(true);
      bus.emit('game:paused', { paused: false });
      return true;
    },
    adopt(s) {
      state = s;
      pausedByGame = s.status === 'paused';
      baseView = null;
      hero.onStart(s);
      views.clear();
      stage.world.replaceChildren();
      stage.fx.replaceChildren();
      fitBounds(s.page);
      camera.least = s.phase === 'base' ? BASE_H + 30 : 0;
      camera.leastW = s.phase === 'base' ? BASE_W + 20 : 0;
      camera.resize();
      camera.snap(s.player.x, s.player.y);
      camera.apply();
      drawRunPage(s);
      views.sync(collect(s), s.time * 1000, { drawIn: false }); // they were on the page all along: no drawing in again
    },
    start(seed, opts) {
      const s = createRun(seed, { office: true, ...opts });
      pausedByGame = false;
      state = s;
      hero.onStart(s);
      views.clear();
      stage.world.replaceChildren(); // a struck figure still drying from the last stage must not stay over the new page (S28c)
      stage.fx.replaceChildren();
      fitBounds(s.page);
      camera.least = s.phase === 'base' ? BASE_H + 30 : 0;
      camera.leastW = s.phase === 'base' ? BASE_W + 20 : 0; // the base shows its whole street
      camera.resize();
      if (s.phase === 'base' && s.base) {
        // The base page of the planet: stations, no enemies, an open exit. The run starts when the exit is walked through.
        camera.snap(s.player.x, s.player.y);
        camera.apply();
        baseView = drawBase(stage.page, s.page, { header: baseHeaderFor(s, headerFrame(camera)), planet: questPlanet(s) }); // the planet's own clerk
        input.setEnabled(true);
        bus.emit('base:entered', { layout: s.base.layout, seed, number: s.ticket.number }); // the Asystent writes the arrival note
        return s;
      }
      baseView = null;
      camera.snap(s.player.x, s.player.y);
      camera.apply();
      drawRunPage(s);
      input.setEnabled(true);
      bus.emit('run:started', { seed });
      bus.emit('stamp', { text: t('ui.run.stamp'), x: s.player.x, y: s.player.y - 120 });
      onPageEntered(s, bus);
      bus.emit('page:entered', { index: s.pageIndex, count: s.pageCount });
      // A resumed ticket is a new page from the seed handled by another consultant (DESIGN 4.1).
      if (opts?.resume) bus.emit('footnote', { text: t('ui.note.reassigned', { number: s.ticket.number }) });
      return s;
    },
    stop() {
      baseView = null;
      pausedByGame = false;
      input.setEnabled(false);
      hero.update.close(); // no form of a run that is gone stays on the next screen
      hero.death.hide();
      views.clear();
      stage.world.replaceChildren();
      stage.fx.replaceChildren();
      state = null;
    },
    update(dt) {
      const s = state;
      if (!s || s.status !== 'running') return;
      const held = input.held();
      if (held) s.player.target = camera.screenToWorld(held.x, held.y);
      const steer = input.steer();
      if (steer) s.player.steer = steer;
      else delete s.player.steer;
      const cur = aimsAtMouse() ? cursorWorld() : null;
      if (cur) s.player.aimAt = cur;
      else delete s.player.aimAt;
      mouseWalk(s, steer !== null);
      sim.step(s, dt);
      if (state === s && s.status !== 'running') input.setEnabled(false); // (a step that swapped the state — the tunnel, the end of a run — leaves the new one alone)
    },
    render(dtSec) {
      const s = state;
      if (!s) return;
      animMs += dtSec * 1000; // the base has no clock (s.time stays 0 there), so its figures animate on this one
      collect(s);
      hero.frame(s);
      ultFx.frame(s);
      if (s.phase === 'base') baseView?.frame(s, animMs / 1000);
      else {
        baseView = null; // the exit walked through: the base drawing went with the old sheet
        exits.frame(s);
        headerYield.frame([s.player, ...s.enemies]);
        propYield.frame(keepOutBlocks(camera));
        updateBubbleFocus(s.enemies, s.player, { view: freeViewRect(camera), blocks: keepOutBlocks(camera) });
      }
      if (s.phase === 'base') views.sync(ents, animMs);
      else {
        // LEVEL decision 4: what lies beyond the view + 200 units is out of the render tree (display:none, toggled on change)
        const v = camera.viewRect();
        if (!s.turning) staticCull.frame(v, s.page);
        views.sync(ents, s.time * 1000, { cull: v });
      }
      // the view leans the way the hero walks (and a little up, from under the form): what is ahead is seen before it speaks
      const hop = s.phase === 'run' && !s.turning && dtSec > 0;
      const [px, py] = [s.player.x - seenAt.x, s.player.y - seenAt.y];
      const far = Math.hypot(px, py);
      const lean = 1 - Math.exp(-2.2 * dtSec);
      const walks = hop && far > 0.2 && far < 60;
      ahead.x += ((walks ? (px / far) * camera.w * 0.1 : 0) - ahead.x) * lean * (walks || !hop ? 1 : 0.35);
      ahead.y += ((walks ? (py / far) * camera.h * 0.15 : 0) - ahead.y) * lean * (walks || !hop ? 1 : 0.35);
      seenAt.x = s.player.x;
      seenAt.y = s.player.y;
      const lift = !hop ? 0 : s.spor?.prompt ? -0.1 : 0.04; // the replies to a boss lie along the foot: the fight moves up from under them
      camera.rest = { x: s.player.x, y: s.player.y - camera.h * lift };
      camera.follow(s.player.x + ahead.x, s.player.y + ahead.y - camera.h * lift, dtSec);
      camera.apply();
    },
    onMouse(hold) {
      const s = state;
      if (!s || s.status !== 'running' || s.modal || s.turning) return;
      const w = camera.screenToWorld(hold.x, hold.y);
      const p = s.player;
      delete p.focus;
      if (s.phase === 'base') {
        const hit = stationAt(s.page, w.x, w.y, viewZoom());
        if (hit) {
          bus.emit('station:opened', { station: hit.id });
          return;
        }
      } else {
        if (tapStop(s, bus, w.x, w.y, viewZoom())) return;
        tapKiosk(s, w.x, w.y);
        tapGateFigure(s, bus, w.x, w.y);
        const e = hold.force ? null : enemyAt(s.enemies, w.x, w.y);
        if (e && !hold.stand) {
          p.focus = e.id;
          return;
        }
      }
      if (hold.stand) {
        p.target = null;
        return;
      }
      p.target = w;
      tapMark(w.x, w.y);
      bus.emit('player:tap', { x: w.x, y: w.y });
    },
    onTap(clientX, clientY, walk = true) {
      const s = state;
      if (!s || s.status !== 'running' || s.modal || s.turning) return;
      const w = camera.screenToWorld(clientX, clientY);
      if (s.phase === 'base') {
        // A tap on a station (its drawn object or its label, at least 44 px) opens it at once, wherever the player stands, in
        // both steering modes. Walking into a station is harmless. A tap elsewhere walks there (tap mode only).
        const hit = stationAt(s.page, w.x, w.y, viewZoom());
        if (hit) {
          bus.emit('station:opened', { station: hit.id });
          return;
        }
        if (!walk) return;
        s.player.target = w;
        tapMark(w.x, w.y);
        bus.emit('player:tap', { x: w.x, y: w.y });
        return;
      }
      if (tapStop(s, bus, w.x, w.y, viewZoom())) return; // a registered stop: back to the base (main.ts hears stop:tapped)
      if (!walk) {
        // Joystick mode: a quick tap only matters on the kiosk (the player steers there himself).
        if (tapKiosk(s, w.x, w.y)) bus.emit('player:tap', { x: w.x, y: w.y });
        tapGateFigure(s, bus, w.x, w.y);
        return;
      }
      s.player.target = w;
      tapMark(w.x, w.y);
      tapKiosk(s, w.x, w.y);
      tapGateFigure(s, bus, w.x, w.y);
      bus.emit('player:tap', { x: w.x, y: w.y });
    },
  };
  /**
   * Each step in "mysz": a held button keeps walking toward the cursor (stand holds still); an enemy clicked on is walked to until
   * it is in reach, then the hero stops and the auto-attack takes it (systems/combat.ts). Steering (arrows, a stick) lets it go.
   */
  function mouseWalk(s: RunState, steering: boolean): void {
    const p = s.player;
    const focus = p.focus === undefined ? undefined : s.enemies.find((e) => e.id === p.focus);
    if (!focus || steering) delete p.focus;
    if (steering) return;
    const m = input.mouse();
    if (m?.stand) {
      p.target = null;
      return;
    }
    if (focus && p.focus !== undefined) {
      p.target = Math.hypot(focus.x - p.x, focus.y - p.y) > Math.max(62, p.attackRange * 0.85) ? { x: focus.x, y: focus.y } : null;
      return;
    }
    if (m) p.target = camera.screenToWorld(m.x, m.y);
  }
  return game;
}

/** The enemy under a click: the nearest whose drawing (its radius plus a margin for a hand on a mouse) holds the point. */
const PICK_MARGIN = 18;
function enemyAt(enemies: readonly Enemy[], x: number, y: number): Enemy | null {
  let best: Enemy | null = null;
  let bestD = Infinity;
  for (const e of enemies) {
    const d = Math.hypot(e.x - x, e.y - y);
    if (d <= e.r + PICK_MARGIN && d < bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}
