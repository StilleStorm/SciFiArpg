/**
 * The reply strip of a boss argument (DESIGN 5.4): three cards along the foot of the screen, each in the colour and
 * with the sign of the argument it makes, like the pads. Built on `spor:posted`; a wrong reply is struck in red where
 * it stands; the strip stays 600 ms after an answer and is removed; it goes at once when the comment runs out or the boss falls.
 * The strip lives in `#ui`, a sibling of the stage, so a tap on a button never reaches the joystick or the walking input;
 * the strip itself lets pointers through everywhere between the buttons.
 */
import { answerSpor } from '../combat/spor';
import type { Bus } from '../core/events';
import { invalidateLayout } from '../render/keepOut';
import { ARG_CLASS, ARG_SIGN } from '../render/palette';
import { el as el2 } from '../render/svg';
import { t } from '../i18n';
import type { RunState } from '../world/run';
import { bossNameKey } from './posters';
import { h } from './dom';

export interface SporStrip {
  el: HTMLElement;
}

/** The strip steps up this many px at a time while it looks for a stand clear of the hero and the boss. */
const STEP = 12;
/** A figure's bounding box is grown by this much: the strip keeps a little air from the hero's feet and the boss's bubbles. */
const AIR = 6;

interface Rect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** How much covering it costs against the others (the hero counts for more than a boss's whole box, which reaches over its bubbles and props). */
  weight?: number;
}

/**
 * Portrait: the lowest stand (`bottom` in css px) from `lowest` up to where the strip's top would meet `ceiling`, at which the strip of
 * height `h` and the horizontal span [left, right] covers none of the `figures`; when no stand is clear, the one that covers least.
 * Pure: the caller measures. DESIGN 5.4 (the boss, its bubbles and the hero stay readable while the replies are up).
 */
export function clearStand(viewH: number, h: number, left: number, right: number, lowest: number, ceiling: number, figures: readonly Rect[]): number {
  let best = lowest;
  let bestArea = Infinity;
  for (let bottom = lowest; viewH - bottom - h >= ceiling; bottom += STEP) {
    const top = viewH - bottom - h;
    const bot = viewH - bottom;
    let area = 0;
    for (const f of figures) {
      const w = Math.min(right, f.right + AIR) - Math.max(left, f.left - AIR);
      const v = Math.min(bot, f.bottom + AIR) - Math.max(top, f.top - AIR);
      if (w > 0 && v > 0) area += w * v * (f.weight ?? 1);
    }
    if (area === 0) return bottom;
    if (area < bestArea) {
      bestArea = area;
      best = bottom;
    }
  }
  return best;
}

/**
 * Whether the strip at `bottom` (css px from the view's foot) still covers one of the `figures` (the bosses), with the same air as
 * `clearStand`. When it does, ui/spor.ts fades the strip so the boss shows through it. Pure.
 */
export function coversAny(viewH: number, h: number, left: number, right: number, bottom: number, figures: readonly Rect[]): boolean {
  const top = viewH - bottom - h;
  const bot = viewH - bottom;
  return figures.some((f) => Math.min(right, f.right + AIR) - Math.max(left, f.left - AIR) > 0 && Math.min(bot, f.bottom + AIR) - Math.max(top, f.top - AIR) > 0);
}

/** `state` is read on every use: the live RunState is replaced by every ticket and every tunnel return. */
export function createSpor(root: HTMLElement, bus: Bus, state: () => RunState | null): SporStrip {
  const el = h('div', 'spor');
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', t('combat.spor.label'));
  root.append(el);

  const clear = (): void => {
    el.classList.remove('closing', 'done', 'over-boss');
    el.style.removeProperty('bottom');
    el.replaceChildren();
  };
  /** Portrait: lift the strip off the boss and the hero (landscape has its own column and keeps it). Measured once per prompt, on the next frame. */
  const stand = (): void => {
    if (el.childElementCount === 0 || document.documentElement.dataset['orient'] === 'landscape') return;
    el.style.removeProperty('bottom');
    const box = el.getBoundingClientRect();
    if (box.height === 0) return;
    el.classList.remove('over-boss');
    const s = state();
    const figures: Rect[] = [];
    const bosses: Rect[] = [];
    const take = (sel: string, weight: number): void => {
      const n = document.querySelector(sel);
      if (!n) return;
      const r = n.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) figures.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right, weight });
    };
    if (s) {
      take(`[data-kind="player"]`, 6);
      for (const e of s.enemies) if (e.boss) take(`[data-kind="enemy"][data-id="${e.id}"]`, 1);
      for (const f of figures) if (f.weight === 1) bosses.push(f);
    }
    const hud = document.querySelector('.hud')?.getBoundingClientRect();
    const ceiling = (hud ? hud.bottom : 64) + 58; // under the margin notes that hang from the HUD
    const lowest = window.innerHeight - box.bottom;
    const at = clearStand(window.innerHeight, box.height, box.left, box.right, lowest, ceiling, figures);
    if (at !== lowest) {
      el.style.bottom = `${at}px`;
      invalidateLayout(); // the strip moved without changing size: bubbles and stamps keep off its new stand
    }
    // no stand clear of the boss: the strip is faded over it (ui/base.css .over-boss), so the boss stays readable through the replies
    if (coversAny(window.innerHeight, box.height, box.left, box.right, at, bosses)) el.classList.add('over-boss');
  };
  // the 600 ms hold is a CSS animation: no timer, and it only runs while the strip is on screen
  el.addEventListener('animationend', (ev) => {
    if (ev.target === el && el.classList.contains('closing')) clear();
  });

  const buttons = (): HTMLButtonElement[] => [...el.querySelectorAll<HTMLButtonElement>('.spor-reply')];

  const build = (keys: readonly string[], comment: string, params?: Record<string, string | number>): void => {
    clear();
    // what the boss has said stands right over the three answers: question and replies are read in one place
    const ask = h('p', 'spor-ask');
    const boss = state()?.enemies.find((e) => e.boss === true);
    if (boss) ask.append(h('span', '', t(bossNameKey(boss))));
    ask.append(h('q', '', t(comment, params)));
    el.append(ask);
    const types = state()?.spor?.prompt?.replies;
    keys.forEach((key, i) => {
      const b = h('button', 'spor-reply');
      b.type = 'button';
      b.dataset['reply'] = String(i);
      const type = types?.[i]?.type;
      if (type) {
        // the same colour and sign as the pads: which argument this is, seen before it is read
        b.classList.add(ARG_CLASS[type]);
        const badge = el2('svg', { viewBox: '-16 -16 32 32', 'aria-hidden': 'true', class: 'sp-badge' });
        badge.append(el2('circle', { r: 13, class: 'arg-disc' }), el2('path', { d: ARG_SIGN[type], class: 'arg-sign' }));
        b.append(badge);
      }
      const words = h('span', 'sp-words');
      words.append(h('span', 'sp-text', t(key)));
      if (type) words.append(h('span', 'sp-type', t(`combat.type.${type}`)));
      b.append(words);
      // stopPropagation: nothing under the strip may see the press as a steering touch
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
      b.addEventListener('click', () => {
        const s = state();
        if (s && (i === 0 || i === 1 || i === 2)) answerSpor(s, bus, i);
      });
      el.append(b);
    });
    requestAnimationFrame(stand);
  };
  bus.on('spor:posted', (ev) => build(ev.replies, ev.commentKey, ev.params));
  // a prompt held in the tunnel with its run is still up when the player comes back
  bus.on('tunnel:returned', () => {
    const prompt = state()?.spor?.prompt;
    if (prompt) build(prompt.replies.map((r) => r.textKey), prompt.commentKey, prompt.params);
  });
  bus.on('spor:answered', (ev) => {
    el.classList.add('done');
    if (ev.right) el.querySelector('.spor-ask')?.classList.add('struck');
    buttons().forEach((b, i) => {
      b.disabled = true;
      if (i === ev.index) b.classList.add(ev.right ? 'picked' : 'wrong');
    });
  });
  bus.on('spor:closed', (ev) => {
    if (ev.reason === 'answered') el.classList.add('closing');
    else clear();
  });
  for (const name of ['run:started', 'base:entered', 'screen:changed'] as const) bus.on(name, clear);

  return { el };
}
