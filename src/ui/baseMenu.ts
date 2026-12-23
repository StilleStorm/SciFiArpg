/**
 * The base's menu (DESIGN 4.1): one bar at the foot of the street with every station in the order it stands in, each with the line
 * that says what one does there, and at its end the red button that starts the run. The same sheets a tap on a station opens; the
 * bar spares the walk and the guessing. Keys 1..6 and Enter do the same (main.ts).
 */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import { STATIONS_IN_ORDER, type TappableStation } from '../world/base';
import { h } from './dom';
import './baseMenu.css';

export interface BaseMenu {
  el: HTMLElement;
  show(on: boolean): void;
  /** The destination under the red button and the number of tickets waiting on the board. */
  update(to: string, badges: Partial<Record<TappableStation, number>>): void;
}

export function createBaseMenu(root: HTMLElement, bus: Bus, onGo: () => void): BaseMenu {
  const el = h('nav', 'base-menu hidden');
  el.setAttribute('aria-label', t('screens.base.menu.title'));
  const badge = new Map<TappableStation, HTMLElement>();
  const list = h('div', 'bm-list');
  STATIONS_IN_ORDER.forEach((id, i) => {
    const btn = h('button', 'bm-item');
    btn.type = 'button';
    btn.dataset['menu'] = id;
    const mark = h('span', 'bm-badge');
    mark.hidden = true;
    badge.set(id, mark);
    btn.append(h('span', 'bm-key', String(i + 1)), h('span', 'bm-name', t(`screens.base.station.${id}`)), h('span', 'bm-what', t(`screens.base.what.${id}`)), mark);
    btn.addEventListener('click', () => bus.emit('station:opened', { station: id }));
    list.append(btn);
  });
  const go = h('button', 'bm-go');
  go.type = 'button';
  const to = h('span', 'bm-to');
  go.append(h('span', 'bm-go-word', t('screens.base.menu.go')), to);
  go.addEventListener('click', onGo);
  el.append(list, go);
  root.append(el);
  let last = '';
  return {
    el,
    show: (on) => void el.classList.toggle('hidden', !on),
    update(dest, counts) {
      const sig = dest + JSON.stringify(counts);
      if (sig === last) return;
      last = sig;
      to.textContent = dest;
      for (const [id, node] of badge) {
        const n = counts[id] ?? 0;
        node.hidden = n <= 0;
        node.textContent = String(n);
      }
    },
  };
}
