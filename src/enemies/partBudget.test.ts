/** ART-direction 2.6: every common enemy drawing stays under the path budget (part side: the rig adds wash and ground tick). */
import { describe, expect, it } from 'vitest';
import { assemble, layoutAssembly } from './assemble';
import type { FamilyId } from './ids';

/** The rig's own share of the common budget of 16 elements and 130 commands: one wash blob, one ground tick. */
const RIG_ELEMENTS = 2;
const RIG_COMMANDS = 16;
const cmds = (d: string): number => (d.match(/[a-zA-Z]/g) ?? []).length;

export function measure(family: FamilyId, tier: number, seed: number): { kind: string; elements: number; commands: number; hatch: number; decos: number } {
  const a = assemble(seed, family, tier);
  const l = layoutAssembly(a);
  let elements = 0;
  let commands = 0;
  let hatch = 0;
  for (const L of l.layers) {
    for (const k of ['paper', 'hatch', 'line', 'thin', 'ink'] as const) {
      const d = L.art[k];
      if (!d) continue;
      elements++;
      commands += cmds(d);
      if (k === 'hatch') hatch++;
    }
  }
  for (const d of l.legs(0)) {
    elements++;
    commands += cmds(d);
  }
  return { kind: `${a.body}${a.legs ? '' : ''}`, elements, commands, hatch, decos: a.decos.length };
}

describe('common enemy path budget (ART 2.6)', () => {
  const rows = new Map<string, { n: number; maxE: number; maxC: number; sumE: number; sumC: number; maxH: number; maxD: number }>();
  const fams: [FamilyId, number[]][] = [
    ['urzadzenia', [1, 2]],
    ['powiadomienia', [1, 2, 3, 4]],
    ['wygenerowane', [1]],
  ];
  for (const [fam, tiers] of fams) {
    for (const tier of tiers) {
      for (let seed = 1; seed <= 400; seed++) {
        const m = measure(fam, tier, seed * 7919);
        const r = rows.get(m.kind) ?? { n: 0, maxE: 0, maxC: 0, sumE: 0, sumC: 0, maxH: 0, maxD: 0 };
        r.n++;
        r.maxE = Math.max(r.maxE, m.elements);
        r.maxC = Math.max(r.maxC, m.commands);
        r.sumE += m.elements;
        r.sumC += m.commands;
        r.maxH = Math.max(r.maxH, m.hatch);
        r.maxD = Math.max(r.maxD, m.decos);
        rows.set(m.kind, r);
      }
    }
  }
  if (import.meta.env.VITE_PART_BUDGET_LOG) {
    for (const [k, r] of rows) console.log(`${k}: elements max ${r.maxE + RIG_ELEMENTS} mean ${(r.sumE / r.n + RIG_ELEMENTS).toFixed(1)}; commands max ${r.maxC + RIG_COMMANDS} mean ${(r.sumC / r.n + RIG_COMMANDS).toFixed(0)}; hatch ${r.maxH}; decos ${r.maxD}`);
  }
  for (const [k, r] of rows) {
    it(`${k} stays under 16 elements and 130 commands, one decoration`, () => {
      expect(r.maxE + RIG_ELEMENTS).toBeLessThanOrEqual(16);
      expect(r.maxC + RIG_COMMANDS).toBeLessThanOrEqual(130);
      expect(r.maxD).toBeLessThanOrEqual(1);
    });
  }
});
