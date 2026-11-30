/** Q2 bug hunt, combat area (2026-11-30): rules read against the docs; each `it.fails` is a defect still present (reports/S2-Q2-combat.md). */
import { describe, expect, it } from 'vitest';
import { createBus } from '../core/events';
import { createRng } from '../core/rng';
import { createEnemy } from '../entities/factory';
import { equipItem } from '../items/inventory';
import { bindSetEffects } from '../items/setFx';
import { makeSetPiece } from '../items/setPieces';
import { hasEffect } from '../items/sets';
import { applyDamage } from '../systems/combat';
import { enterPage, tickPageTurn } from '../world/pageTurn';
import { createRun, nextId, type RunState } from '../world/run';

function obiegRun(pieces: number, seed = 7): RunState {
  const s = createRun(seed, { heroId: 'konsultant' });
  s.enemies.length = 0;
  for (let i = 0; i < pieces; i++) {
    const item = makeSetPiece(createRng(seed + i), 'obieg', 5, i as 0 | 1 | 2);
    if (!item) throw new Error('piece');
    item.number = i + 1;
    s.player.inventory.push(item);
    equipItem(s.player, item);
  }
  return s;
}

/** The racja one regulaminowy rebuttal of `amount` takes off a fresh enemy with a regulaminowy claim. */
function rebuttalLoss(s: RunState, amount: number): number {
  const bus = createBus();
  bindSetEffects(bus, () => s);
  const e = createEnemy(nextId(s), s.player.x + 40, s.player.y, 1);
  e.hp = e.hpMax = 10_000;
  e.claim = { textKey: 'enemies.claim.x', type: 'regulaminowy' };
  s.enemies.push(e);
  applyDamage(s, bus, e, amount, false, 'regulaminowy');
  return 10_000 - e.hp;
}

describe('Q2 combat: «Obieg» and the rebutting blow', () => {
  it('contract: a plain rebuttal doubles the blow (no set)', () => {
    expect(rebuttalLoss(obiegRun(0), 10)).toBe(20);
  });

  // Q2-305: «Obieg» (ITEMS 4.1: "every rebuttal of a regulaminowy claim also stamps zgłoszony 2 s"). enemies/hooks.ts:64 emits
  // `enemy:rebutted` inside modifyDamage; items/setFx.ts:68-73 applies zgłoszony synchronously; hooks.ts:78 then multiplies the same
  // blow by statusDamageTakenMul (1.3). The rebuttal itself is amplified: 26 instead of 20.
  // Decided (player, 2026-11-30): kept as the set working, documented in ITEMS §4.1.
  it('Q2-305 the rebutting blow itself is amplified by the zgłoszony it lays (×1.3: 26, not 20)', () => {
    const s = obiegRun(3);
    expect(hasEffect(s.player, 'zgloszony-na-odparcie')).toBe(true);
    expect(rebuttalLoss(s, 10)).toBe(26);
  });
});

describe('Q2 combat: a last page whose boss cannot be placed', () => {
  // Q2-302: world/pageTurn.ts:111-113 prints "screens.noBoss" ("Strona zostaje zamknięta bez niego") when spawnBoss returns null,
  // but nothing closes the page: the last page has no exit (world/pages.ts generatePage: `exit` only when !last) and no boss can
  // fall, so `victoryAt` stays null forever. The ticket can only be left by Zakończ (a bookmark that replays the same page) or death.
  it('Q2-302 a last page with no free spot still gets its boss (forced to the centre)', () => {
    const s = createRun(11, { heroId: 'pralka' });
    const bus = createBus();
    const last = s.pageCount - 1;
    const page = s.pages[last];
    if (!page) throw new Error('page');
    // one obstacle over the whole sheet: no spot for the boss on any of the three passes
    page.obstacles.push({ kind: 'blot', x: 600, y: 800, size: 2000, rot: 0, seed: 1, colliders: [{ x: 600, y: 800, r: 2000 }] });
    enterPage(s, bus, last);
    tickPageTurn(s, bus);
    // decided (player, 2026-11-30): the boss is forced onto the page instead of the page closing without it
    expect(s.enemies.some((e) => e.boss)).toBe(true);
    expect(s.victoryAt).toBe(null);
  });
});
