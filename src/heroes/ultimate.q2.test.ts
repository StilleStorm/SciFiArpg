/** Q2 bug hunt (2026-11-30): hero state that outlives what made it (reports/S2-Q2-combat.md). */
import { describe, expect, it } from 'vitest';
import { createBus, type Bus } from '../core/events';
import { enterPage } from '../world/pageTurn';
import { atExit } from '../world/pages';
import { createRun, type RunState } from '../world/run';
import { castSkill } from './skills';
import { placeBoss } from '../enemies/bosses';
import { heroStep } from './system';
import { castUltimate, setUltimateParagraph } from './ultimate';
import type { PadSlot } from './defs';

const DT = 1 / 60;

function run(s: RunState, bus: Bus, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    s.time += DT;
    heroStep(s, bus, DT);
  }
}

describe('Q2 ultimates: a record switched away from while it runs', () => {
  it('contract: Pełnia gives its upór back when it ends normally', () => {
    const bus = createBus();
    const s = createRun(5, { heroId: 'nalesnik' });
    s.enemies.length = 0;
    s.player.level = 36;
    s.hero.ultimateId = 'pelnia';
    const before = s.player.baseStats.stats.upor;
    setUltimateParagraph(s, 1);
    s.player.meter = 1;
    expect(castUltimate(s, bus)).toBe(true);
    expect(s.player.baseStats.stats.upor).toBeGreaterThan(before);
    run(s, bus, 10);
    expect(s.player.baseStats.stats.upor).toBe(before);
  });

  // Q2-310: heroes/ultimate.ts:192-195 `stepUltimates` drops a running record whose id is no longer the chosen ultimate without
  // calling its `end`. Konfiguracja opens from the pause sheet mid-run (ui/konfiguracja.ts header, ui/konfLoadout.ts:38 writes
  // `s.hero.ultimateId`), so: cast Pełnia, pause, choose another ultimate, resume -> `endPelnia` never runs and the +20 upór stays
  // for the rest of the run (Pralka's Uznanie has a janitor in pralka/running.ts:249; Naleśnik's Pełnia has none).
  it.fails('Q2-310 Pełnia\'s upór is given back when the ultimate is switched while it runs', () => {
    const bus = createBus();
    const s = createRun(5, { heroId: 'nalesnik' });
    s.enemies.length = 0;
    s.player.level = 36;
    s.hero.ultimateId = 'pelnia';
    const before = s.player.baseStats.stats.upor;
    s.player.meter = 1;
    expect(castUltimate(s, bus)).toBe(true);
    run(s, bus, 1);
    s.hero.ultimateId = 'decyzjaKomisji'; // Konfiguracja from the pause sheet
    run(s, bus, 20); // the moons are long gone too
    expect(s.player.baseStats.stats.upor).toBe(before); // fails: before + 20
  });
});

describe('Q2 skills: Pętla across a page turn', () => {
  // Q2-301: Pętlowiec's Pętla (petlowiec/skills.ts:110-120) teleports to `ringBack(s.hero.ring, now, 3 s)`; the ring is never
  // cleared on a page turn (world/pageTurn.ts:133-151 enterPage moves the player to the entry, not `hero.ring`), and the teleport has
  // no `resolve`. Page i+1 is entered through the corner opposite page i's exit (world/pages.ts:525-535) and its exit is that far
  // corner 3 times in 5 (pickExitCorner: [far, far, far, other, other]), i.e. the same corner of the sheet the player just left by.
  // Pętla cast in the first ~3 s of a page puts him back inside EXIT_RADIUS of the new page's exit: the page turns at once.
  // His ultimate Cofnięcie filters its snapshots by page (petlowiec/ultimates.ts:88); the skill does not.
  it('Q2-301 Pętla right after a page turn does not put him at the new page\'s exit', () => {
    let seed = 1;
    // a clause with no banner on page entry (Ciasteczka's would hold the pad: no skill is cast under a modal)
    for (; seed < 200; seed++) {
      const probe = createRun(seed, { heroId: 'petlowiec', lawId: 'parzystosc' });
      if (probe.pages[0]?.exit && probe.pages[0].exit.corner === probe.pages[1]?.exit?.corner) break;
    }
    const bus = createBus();
    const s = createRun(seed, { heroId: 'petlowiec', lawId: 'parzystosc' });
    s.enemies.length = 0;
    const slot = s.hero.pads.indexOf(2) as PadSlot;
    expect(slot).toBeGreaterThanOrEqual(0); // setup: Pętla is on a pad
    const exit = s.page.exit;
    if (!exit) throw new Error('exit');
    s.player.x = exit.x + (exit.x < 600 ? 40 : -40); // inside EXIT_RADIUS of the old exit, where the turn happens
    s.player.y = exit.y + (exit.y < 800 ? 40 : -40);
    run(s, bus, 2);
    enterPage(s, bus, 1);
    expect(atExit(s.page, s.player)).toBe(false); // setup: he arrives at the entry, far from the new exit
    run(s, bus, 0.5);
    expect(castSkill(s, bus, slot)).toBe(true);
    expect(atExit(s.page, s.player)).toBe(false); // fails: he stands in the new page's exit corner
  });
});

describe('Q2 skills: when a pad may fire', () => {
  // Q2-307: a page turning holds the clock (systems/step.ts:26) and every tap (game.ts:228, 258 check `s.turning`), but the pads
  // and the keys go to heroes/skills.ts castSkill (:34-50) and heroes/ultimate.ts castUltimate (:70-75), which do not look at
  // `s.turning`: a skill or a full meter is spent on the sheet that is going away (its enemies, zones and drops are cleared by
  // enterPage), and the cooldown is started.
  it.fails('Q2-307 no skill and no ultimate is cast while the page turns', () => {
    const bus = createBus();
    const s = createRun(5, { heroId: 'pralka' });
    s.player.level = 12;
    s.turning = true;
    s.player.meter = 1;
    const slot = 0 as PadSlot;
    expect(castSkill(s, bus, slot) || castUltimate(s, bus)).toBe(false); // fails: true
  });
});

describe('Q2 skills: Odwirowanie and a boss', () => {
  // Q2-308: Odwirowanie's dash (heroes/system.ts:96-122 stepDash) drags the nearest enemy, boss or not; only the release push
  // spares a boss (:120). Every other move in the kits leaves bosses where they stand (Koniec kolejki, Pełny cykl, Cofnięcie,
  // Zamiana miejsc, Grawitacja, knockbacks). Dragged, the Weryfikacja (speed 0) never walks back to its captcha grid
  // (enemies/bosses.ts:226 grid fixed at the spawn spot), so the grid stands on the floor away from the boss for the rest of the fight.
  it.fails('Q2-308 Odwirowanie does not drag a boss', () => {
    const bus = createBus();
    const s = createRun(5, { heroId: 'pralka' });
    s.enemies.length = 0;
    s.page.obstacles.length = 0;
    s.player.x = 400;
    s.player.y = 800;
    const boss = placeBoss(s, 'powiadomienia', s.player.x + s.player.r + 30, s.player.y);
    boss.hp = boss.hpMax = 1e6;
    const from = { x: boss.x, y: boss.y };
    const slot = s.hero.pads.indexOf(2) as PadSlot;
    expect(slot).toBeGreaterThanOrEqual(0); // setup: Odwirowanie on a pad
    expect(castSkill(s, bus, slot, false, { kind: 'kierunek', dx: 1, dy: 0 })).toBe(true);
    run(s, bus, 1);
    expect(Math.hypot(boss.x - from.x, boss.y - from.y)).toBeLessThan(1); // fails: dragged along the dash
  });
});
