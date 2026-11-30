/**
 * Q1 bug hunt: the trip through the tunnel. These replay the data flow of main.ts `returnFromTunnel`:
 *   save(withCharacter(meta, base)); carryPurse(held, meta.character); held.quests = clone(base.quests); adopt(held); autosave(held)
 * The character the next autosave writes is `serializeCharacter(held)`.
 */
import { describe, expect, it } from 'vitest';
import { applyCharacter, serializeCharacter, type Character } from '../save/character';
import { applyUpgrade } from '../progression/update';
import { cloneQuests, payReward } from './quests';
import { createRun, type RunState } from './run';
import { createBus } from '../core/events';
import { withBookmark } from '../save/autosave';
import { defaultMeta } from '../save/save';
import { carryPurse, closeFor, closesOnPage, fateOfHeldRun, repairedWithTape, stepTunnel, tickTunnel } from './tunnel';

/** The held run, the base built from its saved character, and the return trip as main.ts does it. */
function trip(change: (base: RunState) => void): { held: RunState; base: RunState; after: Character } {
  const held = createRun(11);
  const atHold = serializeCharacter(held); // game.pause() -> autosave on the way into the tunnel
  const base = createRun(12, { phase: 'base', pageCount: 5 });
  applyCharacter(base, atHold); // enterBase() builds the base from meta.character
  change(base);
  const saved = serializeCharacter(base); // save(withCharacter(meta, here))
  carryPurse(held, saved);
  if (base.quests) held.quests = cloneQuests(base.quests);
  return { held, base, after: serializeCharacter(held) }; // autosave.save() after adopt(held)
}

describe('Q1 tunnel: what the base changed comes back into the held run', () => {
  // Q1-20: a side ticket reported at the base while a run is held pays its permission card and potwierdzenia into the base
  // state only; carryPurse copies purse/bag/gear/awizos, the quest log is copied as done, so the reward is lost for good.
  it('Q1-20 a quest reward (permission, potwierdzenie) taken in the base survives the return', () => {
    const { after } = trip((base) => {
      payReward(base, { stars: 0, permission: 'powiadomienia', potwierdzenia: 1 });
    });
    expect(after.permissions).toContain('powiadomienia');
    expect(after.potwierdzenia ?? 0).toBe(1);
  });

  // Q1-21: the Konfiguracja at the desk (pads, paragraphs, ultimate, specialization) and an update form signed from the HUD
  // in the base change the base state and the save; the return adopts the held run, whose old loadout the autosave writes back.
  it('Q1-21 pads chosen at the desk while a run is held survive the return', () => {
    const { base, after } = trip((b) => {
      b.hero.pads = [b.hero.pads[1], b.hero.pads[0], b.hero.pads[2]];
    });
    expect(after.pads).toEqual(base.hero.pads);
  });

  it('Q1-21 an update signed in the base comes back; the held run keeps its racja and cooldowns', () => {
    const { after } = trip((b) => {
      b.hero.pendingLevels = 1;
      expect(applyUpgrade(b, 'pewnosc')).toBe(true);
      b.hero.pendingLevels = 0;
    });
    expect(after.upgrades.pewnosc).toBe(1);
    expect(after.pendingLevels).toBe(0);
    const again = createRun(11);
    again.player.hp = 7;
    again.hero.cd[0] = 3;
    const c = serializeCharacter(again);
    c.upgrades = { ...c.upgrades, pewnosc: 1 };
    carryPurse(again, c);
    expect(again.player.hp).toBe(7);
    expect(again.hero.cd[0]).toBe(3);
    expect(again.hero.upgrades.pewnosc).toBe(1);
  });

  it('the purse, bag and gear do come back (contract of carryPurse)', () => {
    const { after } = trip((b) => {
      b.player.gwiazdki = 123;
    });
    expect(after.gwiazdki).toBe(123);
  });
});

describe('Q1 tunnel: the boss has fallen, the run is won but not ended yet (victoryAt, 2.8 s)', () => {
  // Q1-23: in the 2.8 s between boss:died and run:ended (world/pageTurn.ts:200) the player can still walk into an armed hole
  // (tickTunnel ignores victoryAt) or press Zakończ (Game.pause ignores it) and the autosave bookmarks the boss page
  // (bookmarkAllowed = phase run). Held in the tunnel, then a new ticket / walking out settles it like Zakończ: run:ended
  // 'ukonczono' never fires, settleCampaign never runs, the planet stays open and the bookmark brings the boss back.
  it('Q1-23 an armed hole does not take the player once the boss fell', () => {
    const bus = createBus();
    const s = createRun(6);
    s.victoryAt = s.time + 2.8;
    s.tunnel = { x: s.player.x, y: s.player.y, pageIndex: s.pageIndex, armed: true };
    let entered = 0;
    bus.on('tunnel:entered', () => void entered++);
    tickTunnel(s, bus);
    expect(entered).toBe(0);
  });
  it('Q1-23 a won run is not written down as a bookmark to resume', () => {
    const s = createRun(6);
    s.victoryAt = s.time + 2.8;
    expect(withBookmark(defaultMeta(), s).bookmark).toBeUndefined();
  });
});

describe('tunnel rules (contracts)', () => {
  it('a hole only takes the player on its own page, once armed', () => {
    const tn = { x: 100, y: 100, pageIndex: 2, armed: false };
    expect(stepTunnel(tn, { x: 100, y: 100 }, 2)).toEqual({ tunnel: tn, enter: false });
    const armed = stepTunnel(tn, { x: 300, y: 300 }, 2).tunnel;
    expect(armed.armed).toBe(true);
    expect(stepTunnel(armed, { x: 100, y: 100 }, 3).enter).toBe(false);
    expect(stepTunnel(armed, { x: 100, y: 100 }, 2).enter).toBe(true);
  });
  it('the fate of a held run per action', () => {
    expect(fateOfHeldRun(false, 'return')).toBe('none');
    expect(fateOfHeldRun(true, 'return')).toBe('continue');
    expect(fateOfHeldRun(true, 'settings')).toBe('keep');
    for (const a of ['newTicket', 'resumeBookmark', 'changeHero'] as const) expect(fateOfHeldRun(true, a)).toBe('settle');
  });
  it('close reasons and tape', () => {
    expect(closeFor('abandon')).toBe('end');
    expect(closeFor('runEnd')).toBe('end');
    expect(repairedWithTape(closeFor('pageTurn'))).toBe(false);
    expect(repairedWithTape(closeFor('death'))).toBe(true);
    expect(closesOnPage({ pageIndex: 1 }, 1)).toBe(false);
    expect(closesOnPage({ pageIndex: 1 }, 2)).toBe(true);
  });
});
