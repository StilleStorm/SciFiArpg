/**
 * The game is played held sideways (DESIGN 2). An upright window gets one notice over everything, a phone that turns, and the run
 * is put on hold; turned back, the notice goes and the pause sheet waits where it was opened.
 */
import { t } from '../i18n';
import { el } from '../render/svg';
import { h } from './dom';
import { lockOrientation, type Orient } from './layout';

export function createTurnNote(root: HTMLElement, onUpright: () => void): (orient: Orient) => void {
  const note = h('div', 'turn-note');
  const pic = el('svg', { viewBox: '-90 -90 180 180', 'aria-hidden': 'true' }, [
    el('g', { class: 'turn-phone' }, [
      el('rect', { x: -34, y: -62, width: 68, height: 124, rx: 6 }),
      el('path', { d: 'M-24 -46H24V42H-24ZM-7 52H7' }),
      el('circle', { cx: -9, cy: -10, r: 3.5, class: 'turn-eye' }),
      el('circle', { cx: 9, cy: -10, r: 3.5, class: 'turn-eye' }),
      el('path', { d: 'M-10 8H10' }),
    ]),
  ]);
  const plate = h('div', 'turn-plate');
  plate.append(h('h1', '', t('ui.turn.title')), h('p', '', t('ui.turn.body')), h('p', 'turn-foot', t('ui.turn.foot')));
  note.append(pic, plate);
  note.hidden = true;
  root.append(note);
  return (orient) => {
    const upright = orient === 'portrait';
    if (upright && note.hidden) onUpright();
    note.hidden = !upright;
  };
}

/** On a phone the game takes the whole screen and asks to stay sideways; called from a tap, refused quietly where there is no such thing. */
export function takeScreen(): void {
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
  const root = document.documentElement;
  if (typeof root.requestFullscreen !== 'function') return;
  root.requestFullscreen({ navigationUI: 'hide' }).then(
    () => void lockOrientation('landscape'),
    () => undefined,
  );
}
