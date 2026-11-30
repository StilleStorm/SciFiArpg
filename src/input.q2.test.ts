/**
 * Q2 bug hunt (input): "mysz" Shift. DESIGN 2: "Shift held = stand still and attack". input.ts reads shiftKey only from
 * pointerdown / pointermove on the stage (input.ts:97, :122), so Shift pressed (or let go) while the button is held and the
 * mouse is still changes nothing: the hero keeps walking to the cursor until the mouse moves by a pixel.
 * Node has no DOM: the stage and the window are stubs that record their listeners.
 */
import { describe, expect, it } from 'vitest';
import { createInput } from './input';

type Listener = (ev: unknown) => void;

function stage(): { svg: SVGSVGElement; fire(type: string, ev: Record<string, unknown>): void } {
  const ls = new Map<string, Listener[]>();
  const svg = {
    addEventListener: (type: string, fn: Listener): void => void ls.set(type, [...(ls.get(type) ?? []), fn]),
    setPointerCapture: (): void => undefined,
  };
  return {
    svg: svg as unknown as SVGSVGElement,
    fire: (type, ev) => {
      for (const fn of ls.get(type) ?? []) fn({ preventDefault: () => undefined, isPrimary: true, timeStamp: 0, ...ev });
    },
  };
}

describe('Q2 mysz: Shift while the button is held', () => {
  it.fails('Q2-402 Shift pressed during a held click without moving the mouse makes the hero stand', () => {
    // window (and document) stubs that keep the key listeners a fix may add, so the keydown below reaches them
    const g = globalThis as unknown as Record<string, unknown>;
    const saved = { window: g['window'], document: g['document'] };
    const keyLs = new Map<string, Listener[]>();
    const keyTarget = {
      innerWidth: 1280,
      innerHeight: 720,
      addEventListener: (type: string, fn: Listener): void => void keyLs.set(type, [...(keyLs.get(type) ?? []), fn]),
      removeEventListener: (): void => undefined,
    };
    g['window'] = keyTarget;
    g['document'] = keyTarget;
    try {
      const { svg, fire } = stage();
      const input = createInput(svg, () => undefined, undefined, () => undefined);
      input.setMouseAims(() => true);
      input.setEnabled(true);
      fire('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0, clientX: 300, clientY: 200, shiftKey: false, ctrlKey: false });
      expect(input.mouse()?.stand).toBe(false); // setup: walking
      // The player presses Shift and holds the mouse still: a keydown on the window, no pointer event.
      for (const fn of keyLs.get('keydown') ?? []) fn({ type: 'keydown', key: 'Shift', code: 'ShiftLeft', shiftKey: true, ctrlKey: false, repeat: false });
      expect(input.mouse()?.stand).toBe(true); // actual: false, the hero keeps walking (game.ts mouseWalk)
    } finally {
      g['window'] = saved.window;
      g['document'] = saved.document;
    }
  });

  it('contract: Shift held when the button goes down stands; a move with Shift let go walks again', () => {
    const { svg, fire } = stage();
    const input = createInput(svg, () => undefined, undefined, () => undefined);
    input.setMouseAims(() => true);
    input.setEnabled(true);
    fire('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0, clientX: 300, clientY: 200, shiftKey: true, ctrlKey: false });
    expect(input.mouse()?.stand).toBe(true);
    fire('pointermove', { pointerType: 'mouse', pointerId: 1, clientX: 301, clientY: 200, shiftKey: false, ctrlKey: false });
    expect(input.mouse()?.stand).toBe(false);
    fire('pointerup', { pointerType: 'mouse', pointerId: 1, clientX: 301, clientY: 200, type: 'pointerup' });
    expect(input.mouse()).toBeNull();
  });
});

describe('Q2 Celowanie: Auto with a mouse on a landscape desk', () => {
  // Q2-405: DESIGN 2 "In *auto* ... mouse clicks keep the tap-mode meaning". A landscape window defaults to joystick steering
  // (layout.ts defaultSteering), and input.ts sends a non-mysz mouse press down the joystick path: a click on the right half
  // walks nowhere (onTap walk=false), a click on the left half draws a stick under the cursor. Reading of the design: a click walks.
  it.fails('Q2-405 in Auto a mouse click on the page walks there although steering is joystick', () => {
    const g = globalThis as unknown as Record<string, unknown>;
    const savedWindow = g['window'];
    g['window'] = { innerWidth: 1280, innerHeight: 720 };
    try {
      const { svg, fire } = stage();
      const taps: boolean[] = [];
      const input = createInput(svg, (_x, _y, walk) => void taps.push(walk), undefined, () => undefined);
      input.setMouseAims(() => false); // Celowanie: Auto
      input.setMode('joystick'); // landscape default
      input.setEnabled(true);
      fire('pointerdown', { pointerType: 'mouse', pointerId: 1, button: 0, clientX: 1000, clientY: 300, timeStamp: 0 });
      fire('pointerup', { pointerType: 'mouse', pointerId: 1, button: 0, clientX: 1000, clientY: 300, timeStamp: 80, type: 'pointerup' });
      expect(taps).toEqual([true]); // actual: [false], the hero does not move
    } finally {
      g['window'] = savedWindow;
    }
  });
});
