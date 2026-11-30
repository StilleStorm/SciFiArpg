/** Q1 bug hunt (2026-11-30): Reklamacja's arithmetic across two reclaims of the same line. */
import { describe, expect, it } from 'vitest';
import { createRng } from '../core/rng';
import { AFFIXES_BY_ID, effectFor } from '../items/affixes';
import { BASES_BY_ID } from '../items/bases';
import { rollItem, statsFor } from '../items/generate';
import { MOD_MULTIPLIER, type ModTier } from '../items/tiers';
import { STAT_KEYS, addStats, emptyStats, mapStats, type Item, type StatBlock } from '../items/types';
import { reclaim, reclaimRefusal, rerollable } from './reklamacja';

const effectAt = (id: string, item: Item, mod: ModTier): StatBlock => {
  const a = AFFIXES_BY_ID.get(id);
  if (!a) throw new Error(id);
  return mapStats(addStats(emptyStats(), effectFor(a, item.slot)), (v) => (v === 0 ? 0 : Math.sign(v) * Math.max(1, Math.round(Math.abs(v) * MOD_MULTIPLIER[mod]))));
};

/** The claim the item should read: its base and every line at the magnitude that line was typed at. */
function expectedClaim(item: Item, original: readonly string[]): StatBlock {
  const base = BASES_BY_ID.get(item.baseId);
  if (!base) throw new Error('base');
  const mod0 = (item.modTier ?? 1) as ModTier;
  const out = statsFor(base, original.flatMap((id) => AFFIXES_BY_ID.get(id) ?? []), item.level, item.tier, mod0);
  const lineMod = original.map(() => mod0);
  // walk the record: each reclaim replaced one line; the line's magnitude is the one rolled for it
  const cur = [...original];
  for (const r of item.reklamacje ?? []) {
    const i = cur.indexOf(r.struck);
    const take = effectAt(r.struck, item, lineMod[i] ?? mod0);
    const give = effectAt(r.typed, item, r.mod as ModTier);
    for (const k of STAT_KEYS) out[k] += give[k] - take[k];
    cur[i] = r.typed;
    lineMod[i] = r.mod as ModTier;
  }
  return out;
}

/** A rzadki (no trial boost, no floor in play) where reclaims on planets 0 and 1 retype the same line at different magnitudes. */
function sameLineTwice(): { item: Item; original: string[] } | null {
  for (let seed = 1; seed < 400; seed++) {
    const item = rollItem(createRng(seed), { level: 30, tier: 'rzadki' });
    if (item.uniqueId || item.plain || item.setId || rerollable(item).length !== 1 || reclaimRefusal(item, 0)) continue;
    const original = [...item.affixes];
    const probe = JSON.parse(JSON.stringify(item)) as Item;
    if (!reclaim({ gwiazdki: 1e6 }, probe, 0).ok || !reclaim({ gwiazdki: 1e6 }, probe, 1).ok) continue;
    const [a, b] = probe.reklamacje ?? [];
    if (!a || !b || a.mod === (item.modTier ?? 1) || b.struck !== a.typed) continue;
    return { item, original };
  }
  return null;
}

describe('Q1 Reklamacja', () => {
  it('one reclaim moves the claim by exactly the swapped line (contract)', () => {
    for (let seed = 1; seed < 60; seed++) {
      const item = rollItem(createRng(seed), { level: 20, tier: 'rzadki' });
      if (item.uniqueId || item.plain || reclaimRefusal(item, 0)) continue;
      const original = [...item.affixes];
      if (!reclaim({ gwiazdki: 1e6 }, item, 0).ok) continue;
      expect(item.claimed, `seed ${seed}`).toEqual(expectedClaim(item, original));
    }
  });

  // Q1-41: a second reclaim of a line that a first reclaim typed takes that line off at the item's original `modTier`, not at
  // the magnitude it was typed at (`Item.reklamacje[].mod`, reklamacja.ts:121 `MOD_MULTIPLIER[item.modTier]`), so the item's
  // numbers drift by the difference on every later reclaim (and on a higher-level item usually upward: free stats).
  it('Q1-41 a second reclaim of the same line leaves the numbers of base + current lines at their magnitudes', () => {
    const found = sameLineTwice();
    expect(found).not.toBeNull();
    if (!found) return;
    const { item, original } = found;
    expect(reclaim({ gwiazdki: 1e6 }, item, 0).ok).toBe(true);
    expect(reclaim({ gwiazdki: 1e6 }, item, 1).ok).toBe(true);
    expect(item.claimed).toEqual(expectedClaim(item, original));
  });
});
