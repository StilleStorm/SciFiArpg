/** Q2 bug hunt (world): what a folder drops can be walked to. `it.fails` = a defect still present (fails on its own assertion). */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { reachableCells } from './base';
import { headlineOf } from './campaign';
import { openTeczka } from './content';
import { enterPage } from './pageTurn';
import { createRun } from './run';
import './planets';

const PICK = 13 + 6; // player radius + systems/pickups.ts REACH; the pickup's own radius is added
const GRID = 8; // flood grid; a cell centre may sit up to ~6 units from the true closest point, so that much is allowed on top

describe('Q2 content: folder loot lands where the player can pick it up', () => {
  // Q2-206: content.ts `around` fans a folder's item / gwiazdki / potwierdzenie 96-126 units from the folder, away from the hero,
  // and never checks the spot against the obstacles: on prop-heavy location pages a drop lies inside a prop or in a pocket the
  // hero cannot enter. A one-off sweep (real `openTeczka` from 8 sides of every folder, 9 planets x 3 seeds) lost 9 drops in
  // ~700 openings; two of those cases are replayed here (p1 seed 2931 page 2 folder 102, p4 seed 980 page 1 folder 2).
  it.fails('Q2-206 every drop of a folder opened from any side is within the pick-up reach of a walkable spot', () => {
    const lost: string[] = [];
    const cases = [
      { planet: 0, seed: 2931, index: 1, id: 102, sides: [4, 5] },
      { planet: 3, seed: 980, index: 0, id: 2, sides: [6, 7] },
    ];
    for (const { planet, seed, index, id, sides } of cases) {
      for (const k of sides) {
        const s = createRun(seed, { plan: { kind: 'campaign', planet, priority: 'normalny', lawId: headlineOf(planet) } });
        enterPage(s, createBus(), index);
        const folder = (s.page.content ?? []).find((c) => c.id === id);
        if (!folder || folder.kind !== 'teczka') throw new Error('the folder is regenerated from the seed');
        const open = { ...s.page, obstacles: s.page.obstacles.filter((o) => o.kind !== 'gate') };
        const cells = reachableCells(open, s.page.entry, GRID);
        const a = (k / 8) * Math.PI * 2;
        const stand = { x: folder.x + Math.cos(a) * 50, y: folder.y + Math.sin(a) * 50 };
        expect(cells.some((c) => Math.hypot(c.x - stand.x, c.y - stand.y) < GRID)).toBe(true); // the hero can stand there
        s.player.x = stand.x;
        s.player.y = stand.y;
        openTeczka(s, createBus(), folder);
        expect(s.pickups.length).toBeGreaterThan(0);
        for (const p of s.pickups) {
          if (!cells.some((c) => Math.hypot(c.x - p.x, c.y - p.y) <= PICK + p.r + GRID * 0.75)) lost.push(`p${planet + 1} seed ${seed} page ${index + 1} folder ${id} side ${k}: drop at ${Math.round(p.x)},${Math.round(p.y)}`);
        }
      }
    }
    expect(lost).toEqual([]); // actual: 4 drops out of reach
  });
});
