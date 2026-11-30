/** Q2 (world generation): every page a campaign ticket can print is walkable from its entry to its exit and to everything on it. */
import { describe, expect, it } from 'vitest';
import { dist } from '../core/vec';
import { reachableCells, walkableAt } from './base';
import { headlineOf, PLANET_COUNT } from './campaign';
import { CONTENT } from './contentKinds';
import { atExit, type Page } from './pages';
import { createRun } from './run';
import { STOP_WALK_R } from './stops';
import './planets';

const STEP = 10;
const R = 13; // the player's radius (entities/factory.ts)

/** Cells a player of radius R can reach from `from`: world/base.ts reachableCells (rasterised since the 2400x3000 pages of zones; the per-cell scan was too slow for them). */
function reach(page: Page, from: { x: number; y: number }): { x: number; y: number }[] {
  return reachableCells(page, from, STEP, R);
}

/** What is wrong with one page: entry inside a collider, exit or an object out of reach. The gate is taken as lifted for the exit. */
function pageDefects(page: Page): string[] {
  const bad: string[] = [];
  const open = { ...page, obstacles: page.obstacles.filter((o) => o.kind !== 'gate') };
  if (!walkableAt(page, page.entry, R)) bad.push('entry blocked');
  const cells = reach(open, page.entry);
  const near = (p: { x: number; y: number }, d: number): boolean => cells.some((c) => dist(c, p) <= d);
  if (page.exit && !cells.some((c) => atExit(page, c))) bad.push('exit unreachable');
  const gated = page.gate ? reach(page, page.entry) : cells;
  for (const c of page.content ?? []) {
    const d = c.kind === 'teczka' ? CONTENT.teczkaReach : c.kind === 'pieczec' ? CONTENT.pieczecReach + R : c.kind === 'zdarzenie' && c.event === 'formularz' ? CONTENT.formR : CONTENT.parcelPick;
    if (!(c.kind === 'teczka' && c.key ? gated : cells).some((q) => dist(q, c) <= d)) bad.push(`${c.kind}${c.kind === 'zdarzenie' ? `:${c.event}` : ''} unreachable`);
    if (c.kind === 'zdarzenie' && c.to && !near(c.to, CONTENT.addresseeR)) bad.push('addressee unreachable');
  }
  if (page.stop && !near(page.stop, STOP_WALK_R)) bad.push('stop unreachable');
  const kiosk = page.obstacles.find((o) => o.kind === 'kiosk');
  if (kiosk && !near(kiosk, 130)) bad.push('kiosk unreachable');
  return bad;
}

/** Seeds per planet. A one-off sweep of 40 seeds x 9 planets (the 2026-11-30 Q2 hunt) found no defect; kept small for the suite. */
const SEEDS = 2;

describe('Q2 generation: campaign pages are walkable (contract)', () => {
  it('entry free; exit, content, stop, kiosk and key folder reachable on every page (9 planets + plan-less tickets)', () => {
    const found: string[] = [];
    for (let planet = 0; planet < PLANET_COUNT; planet++) {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const s = createRun(seed * 7919 + planet, { plan: { kind: 'campaign', planet, priority: 'normalny', lawId: headlineOf(planet) } });
        for (const page of s.pages) for (const d of pageDefects(page)) found.push(`p${planet + 1} seed ${seed * 7919 + planet} page ${page.index}/${s.pageCount} ${page.location ?? '-'}: ${d}`);
      }
    }
    for (let seed = 1; seed <= SEEDS * 2; seed++) {
      const s = createRun(seed * 104729);
      for (const page of s.pages) for (const d of pageDefects(page)) found.push(`plan-less seed ${seed * 104729} page ${page.index}: ${d}`);
    }
    expect(found).toEqual([]);
  }, 60_000);
});
