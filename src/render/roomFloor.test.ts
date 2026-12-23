import { describe, expect, it } from 'vitest';
import world from '../i18n/pl/world.json';
import { ROOM_NAMES, roomName, setLines } from './roomFloor';

describe('room names', () => {
  it('every location has its eight, each set in at most three lines', () => {
    for (const names of Object.values(world.room)) {
      const list = Object.values(names);
      expect(list).toHaveLength(ROOM_NAMES);
      expect(new Set(list).size).toBe(ROOM_NAMES);
      for (const n of list) {
        const lines = setLines(n);
        expect(lines.length).toBeLessThanOrEqual(3);
        for (const l of lines) expect(l.length).toBeLessThanOrEqual(16);
      }
    }
  });
  it('rooms of one page do not share a name', () => {
    const names = [0, 1, 2, 3, 4, 5, 6, 7].map((id) => roomName({ index: 2, obstacles: [] }, { id }));
    expect(new Set(names).size).toBe(8);
  });
});
