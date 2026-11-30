/**
 * Q1 bug hunt: ticket numbers. world/ticket.ts: "the nth filed ticket is TICKET_BASE + n". main.ts numbers the next ticket
 * `TICKET_BASE + meta.history.length` (main.ts:332, :417, :1138), but the Historia is capped at HISTORY_MAX (recordRun slices it).
 */
import { describe, expect, it } from 'vitest';
import { TICKET_BASE } from '../world/ticket';
import { nextTicketNumber, recordRun } from './history';
import { HISTORY_MAX, defaultMeta, migrate, syncActive, toStored, type MetaState } from './save';

/** The number main.ts prints on the next ticket. */
const nextNumber = (m: MetaState): number => nextTicketNumber(m);

function file(m: MetaState): MetaState {
  return recordRun(m, { number: nextNumber(m), planet: 'P', clause: 'parzystosc', outcome: 'ukonczono', kills: 0, pages: 1, total: 4 });
}

describe('Q1 ticket numbers', () => {
  // Q1-1: after HISTORY_MAX (40) filed tickets the Historia stops growing, so every later ticket is printed as nr 48253: the
  // header, the pause sheet, the desk, the Historia rows and the "corrected" outcome variant (rewriteIndex by number) repeat.
  it('Q1-1 ticket numbers keep rising past HISTORY_MAX filed tickets', () => {
    let m: MetaState = defaultMeta();
    const seen: number[] = [];
    for (let i = 0; i < HISTORY_MAX + 3; i++) {
      seen.push(nextNumber(m));
      m = file(m);
    }
    expect(new Set(seen).size).toBe(seen.length); // actual: 48253 three times
  });

  it('contract: below the cap the nth ticket is TICKET_BASE + n and the Historia survives a save round trip', () => {
    let m: MetaState = migrate({ characters: [{ id: 'c1', name: '0001', character: { heroId: 'pralka' } }], activeCharacterId: 'c1' });
    for (let i = 0; i < 5; i++) {
      expect(nextNumber(m)).toBe(TICKET_BASE + i);
      m = file(m);
    }
    const back = migrate(JSON.parse(JSON.stringify(toStored(m))));
    expect(back.history.map((e) => e.number)).toEqual([0, 1, 2, 3, 4].map((i) => TICKET_BASE + i));
    expect(back.runsCompleted).toBe(5);
  });
});

describe('a ticket given up from the desk uses its number up (player, 2026-11-30)', () => {
  it('the next ticket takes the floor when it is above the history count, and the floor survives a save of the record', () => {
    const meta = { ...file(defaultMeta()), heroId: 'pralka' as const };
    expect(nextNumber(meta)).toBe(TICKET_BASE + 1);
    const gaveUp: MetaState = { ...meta, ticketFloor: TICKET_BASE + 2 };
    expect(nextNumber(gaveUp)).toBe(TICKET_BASE + 2);
    const back = migrate(toStored(syncActive(gaveUp)));
    expect(back.ticketFloor).toBe(TICKET_BASE + 2);
    expect(nextNumber(back)).toBe(TICKET_BASE + 2);
  });
  it('a floor below the history changes nothing', () => {
    let m: MetaState = defaultMeta();
    for (let i = 0; i < 3; i++) m = file(m);
    expect(nextNumber({ ...m, ticketFloor: TICKET_BASE })).toBe(TICKET_BASE + 3);
  });
});
