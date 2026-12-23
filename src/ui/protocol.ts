/**
 * The protocol (DESIGN 5.2): the last exchange of the dispute, written large at the foot of the page, so the line that was missed in
 * the scuffle can still be read. It stands over the footnotes' slip while it is fresh and gives the place back.
 */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import { replyTo } from '../render/dispute';
import { ARG_CLASS, ARG_SIGN } from '../render/palette';
import { el } from '../render/svg';
import { tween } from '../render/tween';
import { h } from './dom';
import './protocol.css';

const HOLD_MS = 4200;

export interface Protocol {
  el: HTMLElement;
  clear(): void;
}

export function createProtocol(root: HTMLElement, bus: Bus): Protocol {
  const box = h('div', 'protocol');
  box.setAttribute('aria-live', 'polite');
  const mark = el('svg', { viewBox: '-14 -14 28 28', 'aria-hidden': 'true' });
  const sign = el('path', { class: 'arg-sign' });
  mark.append(el('circle', { r: 12.5, class: 'arg-disc' }), sign);
  const said = h('p', 'pr-claim');
  const answer = h('p', 'pr-reply');
  const words = h('div', 'pr-words');
  words.append(said, answer);
  const row = h('span', 'pr-row');
  box.append(mark, words, row);
  root.append(box);
  let stop: (() => void) | null = null;
  const clear = (): void => {
    stop?.();
    stop = null;
    root.classList.remove('has-protocol');
    box.classList.remove('on');
  };
  bus.on('dispute:answer', (e) => {
    const reply = replyTo(e.textKey);
    if (!reply) return;
    stop?.();
    box.classList.remove(...Object.values(ARG_CLASS));
    box.classList.add(ARG_CLASS[e.type], 'on');
    root.classList.add('has-protocol');
    sign.setAttribute('d', ARG_SIGN[e.type]);
    said.textContent = t(e.textKey);
    answer.textContent = reply;
    row.textContent = e.streak > 1 ? t('combat.dispute.row', { n: e.streak }) : '';
    stop = tween(1, () => undefined, { delay: HOLD_MS, done: clear });
  });
  bus.on('screen:changed', clear);
  bus.on('player:died', clear);
  return { el: box, clear };
}
