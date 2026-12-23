import { tickSpor } from '../combat/spor';
import { tickStatuses } from '../combat/status';
import type { Bus } from '../core/events';
import { createGrid, type Enemy } from '../entities';
import { tickBase } from '../world/base';
import { contentPre, tickContent } from '../world/content';
import { tickDevices } from '../world/devices';
import { tickMeeting } from '../world/meeting';
import { instancePre, tickInstance } from '../combat/instance';
import { trackEnemies } from '../world/enemyInfo';
import { lawPre, tickLaw } from '../world/laws';
import { tickOpening } from '../world/opening';
import { tickPageTurn } from '../world/pageTurn';
import { tickStops } from '../world/stops';
import { tickTunnel } from '../world/tunnel';
import type { RunState } from '../world/run';
import { enemiesAttack, playerAttacks } from './combat';
import { trickleSpawn, updateEnemies } from './enemies';
import { tickDodge } from './dodge';
import { movePlayer } from './movement';
import { tickDormancy, withAwake } from './dormancy';
import { collectPickups } from './pickups';
import { updateLoot } from './loot';
import { padType } from '../heroes/skills';
import { heroBaseStep, heroStep } from '../heroes/system';
import { flushFinaleNotes } from '../enemies/anomalia/core';

/** The fixed update. Order matters: move, ai, combat, loot. One grid is rebuilt each step. */
export function createSim(bus: Bus) {
  const grid = createGrid<Enemy>(64);
  return {
    step(s: RunState, dt: number): void {
      if (s.status !== 'running') return;
      if (s.modal || s.turning) return; // a sheet waits for an answer, or the page is turning
      if (s.phase === 'base') {
        // The base page: the player walks, the stations and the exit are watched, the pads cool down and a queued update
        // opens from the HUD line. No clock, no laws, no spawns, no fights.
        if (!tickDodge(s, dt)) movePlayer(s, bus, dt);
        heroBaseStep(s, bus, dt);
        tickBase(s, bus, dt);
        tickTunnel(s, bus);
        return;
      }
      s.time += dt;
      trackEnemies(s.enemies);
      tickOpening(s, bus, (slot) => padType(s, slot));
      const undoContent = contentPre(s); // seals lay their numbers on the step, outside the clause's
      const undoLaw = lawPre(s);
      const undoInstance = instancePre(s);
      tickStatuses(s.player, dt);
      for (const e of s.enemies) tickStatuses(e, dt);
      tickSpor(s, bus, dt);
      if (!tickDodge(s, dt)) movePlayer(s, bus, dt);
      grid.clear();
      for (const e of s.enemies) grid.insert(e);
      tickDormancy(s); // far enemies sleep: no AI step, no claims, no bubbles (LEVEL decision 4)
      withAwake(s, () => updateEnemies(s, grid, bus, dt));
      grid.clear();
      for (const e of s.enemies) grid.insert(e);
      if (!s.law.botTime) {
        // Godziny konsultanta: during bot hours nobody deals damage.
        playerAttacks(s, grid, bus, dt);
        enemiesAttack(s, bus, dt);
      }
      heroStep(s, bus, dt);
      collectPickups(s, bus);
      updateLoot(s, bus, dt);
      flushFinaleNotes(s, bus); // the finale's notes, also after its last body fell
      tickContent(s, bus, dt);
      tickDevices(s, bus, dt);
      tickMeeting(s, bus, dt);
      tickInstance(s, bus, dt);
      tickStops(s, bus);
      trickleSpawn(s, dt);
      undoInstance();
      undoLaw();
      undoContent();
      // a form, a sheet or a death slip opened inside this step (update form, death): no clause opens a second sheet over it,
      // the page does not turn under it (Q2-202)
      if (s.status !== 'running' || s.modal) return;
      tickLaw(s, bus, dt);
      tickPageTurn(s, bus);
      tickTunnel(s, bus);
    },
  };
}
