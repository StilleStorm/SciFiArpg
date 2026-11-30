/**
 * Q2 bug hunt (input): the desktop key map with Ctrl held. DESIGN 2: in "mysz" Ctrl held = walk to the point even over an
 * enemy, and Q W E R / 1 are the skills and the potwierdzenie. keys.ts onKeyDown returns on ctrlKey before preventDefault,
 * so while the player holds Ctrl to force a walk every game key goes to the browser instead: Ctrl+W closes the tab,
 * Ctrl+R reloads, Ctrl+1 switches to tab 1, Ctrl+E / Ctrl+F open the address bar / find, Ctrl+T opens a tab.
 * Node has no DOM: window / document are stubbed with just what installKeys touches.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installKeys } from './keys';

type Listener = (ev: unknown) => void;
const listeners = new Map<string, Listener[]>();
const target = {
  addEventListener: (type: string, fn: Listener): void => void listeners.set(type, [...(listeners.get(type) ?? []), fn]),
  removeEventListener: (type: string, fn: Listener): void => void listeners.set(type, (listeners.get(type) ?? []).filter((f) => f !== fn)),
};
const g = globalThis as unknown as Record<string, unknown>;
const saved = { window: g['window'], document: g['document'], HTMLElement: g['HTMLElement'] };

function key(type: 'keydown' | 'keyup', code: string, mods: { ctrlKey?: boolean } = {}): { prevented: boolean } {
  const out = { prevented: false };
  const ev = { type, code, repeat: false, ctrlKey: mods.ctrlKey ?? false, metaKey: false, altKey: false, target: null, preventDefault: (): void => void (out.prevented = true) };
  for (const fn of listeners.get(type) ?? []) fn(ev);
  return out;
}

describe('Q2 keys with Ctrl held (mysz: Ctrl forces the walk)', () => {
  let remove: () => void = () => undefined;
  const calls: string[] = [];
  beforeEach(() => {
    listeners.clear();
    calls.length = 0;
    g['window'] = target;
    g['document'] = { ...target, visibilityState: 'visible', documentElement: { setAttribute: () => undefined } };
    g['HTMLElement'] = class {};
    remove = installKeys({
      input: { setKeys: () => undefined, enabled: () => true },
      toWorld: (x, y) => ({ x, y }),
      padDown: (slot) => void calls.push(`down${slot}`),
      padUp: (slot, commit) => void calls.push(`up${slot}${commit ? '' : '-cancel'}`),
      escape: () => void calls.push('esc'),
      inventory: () => void calls.push('inv'),
      tunnel: () => void calls.push('tunnel'),
      potw: () => void calls.push('potw'),
    });
  });
  afterEach(() => {
    remove();
    g['window'] = saved.window;
    g['document'] = saved.document;
    g['HTMLElement'] = saved.HTMLElement;
  });

  // Q2-401: holding Ctrl (forced walk) and pressing R (ultimate) reloads the page; W closes the tab; 1 switches tabs.
  it.fails('Q2-401 a game key pressed while Ctrl is held for a forced walk still acts and is kept from the browser', () => {
    const r = key('keydown', 'KeyR', { ctrlKey: true });
    key('keyup', 'KeyR', { ctrlKey: true });
    const one = key('keydown', 'Digit1', { ctrlKey: true });
    expect(r.prevented).toBe(true); // actual: false -> Ctrl+R reloads the game
    expect(one.prevented).toBe(true); // actual: false -> Ctrl+1 leaves for tab 1
    expect(calls).toEqual(['down4', 'up4', 'potw']); // actual: []
  });

  it('contract: without Ctrl, R holds the ultimate pad and 1 uses the potwierdzenie, both kept from the browser', () => {
    const r = key('keydown', 'KeyR');
    key('keyup', 'KeyR');
    const one = key('keydown', 'Digit1');
    expect(r.prevented && one.prevented).toBe(true);
    expect(calls).toEqual(['down4', 'up4', 'potw']);
  });
});
