/** resolveMove buckets the colliders of a page (hundreds on a page of zones): the result must match a scan of every collider. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import type { Vec } from '../core/vec';
import { generateRunPages, resolveMove, type Page } from './pages';

/** The plain version: every collider, in page order, two passes (as resolveMove did before the grid). */
function scan(page: Page, pos: Vec, r: number): void {
  for (let pass = 0; pass < 2; pass++)
    for (const o of page.obstacles)
      for (const c of o.colliders) {
        const dx = pos.x - c.x;
        const dy = pos.y - c.y;
        const d = Math.hypot(dx, dy);
        const min = c.r + r;
        if (d >= min) continue;
        if (d < 1e-6) pos.y = c.y + min;
        else {
          pos.x = c.x + (dx / d) * min;
          pos.y = c.y + (dy / d) * min;
        }
      }
  const lo = page.inset + r;
  pos.x = Math.min(page.w - lo, Math.max(lo, pos.x));
  pos.y = Math.min(page.h - lo, Math.max(lo, pos.y));
}

describe('resolveMove on the collider grid', () => {
  it('pushes a body exactly as a scan of every collider does (2000 points on pages of zones and the boss sheet)', () => {
    const rng = createRng(5);
    const pages = generateRunPages(createRng(77), 4);
    for (const page of pages) {
      for (let i = 0; i < 500; i++) {
        const p = { x: rng.range(page.inset + 40, page.w - page.inset - 40), y: rng.range(page.inset + 40, page.h - page.inset - 40) };
        if (page.gen >= 2 && !page.zones.some((z) => p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h)) continue; // the void beyond the rooms
        const r = rng.range(10, 40);
        const a = { ...p };
        const b = { ...p };
        resolveMove(page, a, r);
        scan(page, b, r);
        if (page.gen >= 2 && !page.zones.some((z) => b.x > z.x && b.x < z.x + z.w && b.y > z.y && b.y < z.y + z.h)) continue; // a wall threw it out of the rooms
        expect(Math.hypot(a.x - b.x, a.y - b.y), `page ${page.index} point ${i}`).toBeLessThan(1e-6);
      }
    }
  });
});
