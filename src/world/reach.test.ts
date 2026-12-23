import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { spawnGateElite } from '../enemies/spawn';
import { movePlayer } from '../systems/movement';
import { reachableCells } from './base';
import { CAMPAIGN_LAST, lawForPlanet } from './campaign';
import { gateHolds, wayOn } from './gate';
import { inRoom } from './route';
import { createRun, type RunState } from './run';

const run = (planet: number, seed: number): RunState => createRun(seed, { plan: { kind: 'campaign', planet, priority: 'normalny', lawId: lawForPlanet(planet, seed) }, office: true });

/** Walk as a tap would, from the entry of the open page; true when the hero comes within `reach`. */
function walks(s: RunState, to: { x: number; y: number }, reach: number): boolean {
  const p = s.player;
  const bus = createBus();
  Object.assign(p, { x: s.page.entry.x, y: s.page.entry.y, stuck: 0, target: { x: to.x, y: to.y } });
  let again = 0;
  for (let i = 0; i < 30 * 45; i++) {
    movePlayer(s, bus, 1 / 30);
    if (Math.hypot(p.x - to.x, p.y - to.y) < reach) return true;
    if (!p.target) {
      if (++again > 3) return false;
      p.target = { x: to.x, y: to.y };
    }
  }
  return false;
}

describe('everything a ticket needs can be walked to', () => {
  for (let planet = 0; planet < CAMPAIGN_LAST; planet++) {
    it(`planet ${planet}: what opens a gate, on twelve seeds`, () => {
      for (let seed = 977; seed <= 977 * 12; seed += 977) {
        const s = run(planet, seed);
        for (const page of s.pages) {
          if (!page.gate || !page.exit) continue;
          s.page = page;
          s.pageIndex = page.index;
          if (page.gate.kind === 'elite') expect(spawnGateElite(s), `seed ${seed}`).not.toBeNull();
          expect(gateHolds(s, page.gate)).toBe(true);
          const way = wayOn(s);
          expect(way?.kind, `seed ${seed}`).toBe(page.gate.kind === 'boss' || page.gate.kind === 'quest' ? 'exit' : page.gate.kind);
          if (way && way.kind !== 'exit') expect(walks(s, way, 60), `seed ${seed} page ${page.index} ${way.kind} ${Math.round(way.x)},${Math.round(way.y)}`).toBe(true);
        }
      }
    });
  }

  it('every folder, seal and exit of a whole ticket, on each planet', () => {
    for (let planet = 0; planet < CAMPAIGN_LAST; planet++) {
      const s = run(planet, 1954);
      for (const page of s.pages) {
        s.page = page;
        for (const c of page.content ?? []) expect(walks(s, c, 60), `planet ${planet} page ${page.index} ${c.kind}`).toBe(true);
        if (page.exit) expect(walks(s, page.exit, page.gate ? 230 : 100), `planet ${planet} page ${page.index} exit`).toBe(true);
      }
    }
  });

  it('the cells an enemy may be put on are floor, on a coarse grid too', () => {
    const s = run(3, 1954);
    for (const page of s.pages) {
      for (const step of [20, 40]) {
        const cells = reachableCells(page, page.entry, step);
        expect(cells.length, `page ${page.index} step ${step}`).toBeGreaterThan(100);
        for (const c of cells) expect(inRoom(page, c.x, c.y)).toBe(true);
      }
    }
  });
});
