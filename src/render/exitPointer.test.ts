import { describe, expect, it } from 'vitest';
import { pointerAt } from './exitPointer';

const view = { x0: 0, y0: 0, x1: 800, y1: 400 };
describe('exit pointer', () => {
  it('is not drawn while the corner is on the screen', () => expect(pointerAt(view, { x: 700, y: 300 })).toBeNull());
  it('stands inside the view, on the side of the corner, turned towards it', () => {
    const q = pointerAt(view, { x: 2400, y: 200 }, 40);
    expect(q).toEqual({ x: 760, y: 200, deg: 0 });
    const up = pointerAt(view, { x: 400, y: -900 }, 40);
    expect(up?.y).toBe(40);
    expect(up?.deg).toBe(-90);
  });
});
