import { t } from '../i18n';
import { stamp } from '../render/ink';
import { el } from '../render/svg';
import { tween } from '../render/tween';
import { createCoverScene } from './coverScene';
import { h } from './dom';

export interface Title {
  el: HTMLElement;
  /** `done` = tickets closed so far (MetaState.runsCompleted). */
  show(done?: number, daily?: HTMLElement): void;
  hide(): void;
}

/** The cover: a poster of an argument in progress (ui/coverScene.ts), the ticket's title over it and one red button. */
export function createTitle(root: HTMLElement, onStart: () => void): Title {
  const screen = h('div', 'screen cover');
  const scene = createCoverScene();
  const stampSvg = el('svg', { class: 'cover-stamp', viewBox: '0 0 320 90', 'aria-hidden': 'true' });
  const stampLayer = el('g', {});
  stampSvg.append(stampLayer);
  const start = h('button', 'start', t('ui.title.start'));
  start.type = 'button';
  start.addEventListener('click', onStart);
  const done = h('p', 'cover-done');
  const plate = h('div', 'cover-plate');
  plate.append(
    h('div', 'agency', t('ui.title.agency')),
    h('div', 'department', t('ui.title.department')),
    h('h1', 'cover-title', t('ui.title.ticket')),
    h('p', 'cover-sub', t('ui.title.number')),
    h('p', 'cover-subject', t('ui.title.subject')),
    stampSvg,
  );
  const foot = h('div', 'cover-foot');
  foot.append(start, done, h('p', 'cover-footer', t('ui.title.footer')));
  screen.append(scene.el, plate, foot);
  root.append(screen);

  let cancel: () => void = () => undefined;
  return {
    el: screen,
    show(n = 0, daily) {
      foot.querySelector('.daily-call')?.remove();
      if (daily) foot.append(daily);
      done.textContent = t('ui.title.done', { count: n });
      screen.classList.remove('hidden');
      cancel();
      stampLayer.replaceChildren();
      scene.start();
      cancel = tween(1, () => undefined, {
        delay: 900,
        done: () => stamp(t('ui.title.stamp'), 160, 45, { parent: stampLayer, ttl: Infinity, rotation: -7, fontSize: 12 }),
      });
    },
    hide() {
      cancel();
      scene.stop();
      screen.classList.add('hidden');
    },
  };
}
