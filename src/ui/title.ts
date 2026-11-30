import { makeEnemy } from '../enemies/make';
import { t } from '../i18n';
import { drawIn, stamp } from '../render/ink';
import { enemyBuilder } from '../render/enemyFigures';
import { el } from '../render/svg';
import { tween } from '../render/tween';
import { h } from './dom';

export interface Title {
  el: HTMLElement;
  /** `done` = tickets closed so far (MetaState.runsCompleted). */
  show(done?: number): void;
  hide(): void;
}

/** The ticket cover: agency, ticket number, a drawn device, a stamp and a typed link. */
export function createTitle(root: HTMLElement, onStart: () => void): Title {
  const screen = h('div', 'screen paper');
  const frame = h('div', 'frame');
  const art = el('svg', { class: 'cover-art', viewBox: '-40 -46 80 66', filter: 'url(#wobble-cover)', 'aria-hidden': 'true' });
  const stampSvg = el('svg', { class: 'cover-stamp', viewBox: '0 0 320 90', 'aria-hidden': 'true' });
  const stampLayer = el('g', {});
  stampSvg.append(stampLayer);
  const start = h('button', 'start', t('ui.title.start'));
  start.type = 'button';
  start.addEventListener('click', onStart);
  const done = h('p', 'cover-done');
  frame.append(
    h('div', 'agency', t('ui.title.agency')),
    h('div', 'department', t('ui.title.department')),
    h('hr', 'rule'),
    h('h1', 'cover-title', t('ui.title.ticket')),
    h('p', 'cover-sub', t('ui.title.number')),
    h('p', 'cover-subject', t('ui.title.subject')),
    art,
    stampSvg,
    start,
    done,
    h('p', 'cover-footer', t('ui.title.footer')),
  );
  screen.append(frame);
  root.append(screen);

  let cancel: () => void = () => undefined;
  return {
    el: screen,
    show(n = 0) {
      done.textContent = t('ui.title.done', { count: n });
      screen.classList.remove('hidden');
      cancel();
      art.replaceChildren();
      stampLayer.replaceChildren();
      // the cover device is drawn by the game's own enemy rig (ART-1), so it is in the same hand as the run (player, 2026-11-30)
      const device = makeEnemy(0, 0, 0, 1957, 'urzadzenia');
      device.facing = 1; // no view flips the cover, so the rig's counter-flipped label must face the reader
      const figure = enemyBuilder.create(device);
      art.append(figure);
      enemyBuilder.patch?.(device, figure, 0);
      // the rig is drawn at play scale: fit the cover's view to the figure, feet and aerial included
      const bb = figure.getBBox();
      if (bb.width > 0 && bb.height > 0) {
        const pad = Math.max(bb.width, bb.height) * 0.08;
        art.setAttribute('viewBox', `${bb.x - pad} ${bb.y - pad} ${bb.width + 2 * pad} ${bb.height + 2 * pad}`);
      }
      drawIn(figure, 1100);
      cancel = tween(1, () => undefined, {
        delay: 1250,
        done: () => stamp(t('ui.title.stamp'), 160, 45, { parent: stampLayer, ttl: Infinity, rotation: -7, fontSize: 12 }),
      });
    },
    hide() {
      cancel();
      screen.classList.add('hidden');
    },
  };
}
