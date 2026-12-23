/**
 * The base's menu (DESIGN 4.1): one bar at the foot of the street with every open stand in the order it stands in, each with the line
 * that says what one does there, and at its end the red button that starts the run. The same sheets a tap on a station opens; the
 * bar spares the walk and the guessing. On its edge hangs a slip, "Teraz": the one thing worth doing here now (world/errand.ts), and
 * the button it speaks of is framed in red. Keys 1..6 and Enter do the same (main.ts).
 */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import { STATIONS_IN_ORDER, type TappableStation } from '../world/base';
import type { Errand } from '../world/errand';
import { h } from './dom';
import './baseMenu.css';

export interface BaseNow {
  /** The stands open to this file, in order. */
  stands: readonly TappableStation[];
  /** Those not looked at yet. */
  fresh: readonly TappableStation[];
  errand: Errand;
  /** What waits at a stand. */
  counts: Partial<Record<TappableStation, number>>;
}

export interface BaseMenu {
  el: HTMLElement;
  show(on: boolean): void;
  /** The destination under the red button, and what the stands have for the player now. */
  update(to: string, now: BaseNow): void;
}

interface Item {
  btn: HTMLButtonElement;
  key: HTMLElement;
  badge: HTMLElement;
}

export function createBaseMenu(root: HTMLElement, bus: Bus, onGo: () => void): BaseMenu {
  const el = h('nav', 'base-menu hidden');
  el.setAttribute('aria-label', t('screens.base.menu.title'));
  const say = h('p', 'bm-now');
  const what = h('span', 'bm-now-text');
  say.append(h('b', 'bm-now-tag', t('screens.base.errand.tag')), what);
  const items = new Map<TappableStation, Item>();
  const list = h('div', 'bm-list');
  for (const id of STATIONS_IN_ORDER) {
    const btn = h('button', 'bm-item');
    btn.type = 'button';
    btn.dataset['menu'] = id;
    const badge = h('span', 'bm-badge');
    badge.hidden = true;
    const key = h('span', 'bm-key');
    btn.append(key, h('span', 'bm-name', t(`screens.base.station.${id}`)), h('span', 'bm-what', t(`screens.base.what.${id}`)), badge);
    btn.addEventListener('click', () => bus.emit('station:opened', { station: id }));
    items.set(id, { btn, key, badge });
    list.append(btn);
  }
  const go = h('button', 'bm-go');
  go.type = 'button';
  const to = h('span', 'bm-to');
  go.append(h('span', 'bm-go-word', t('screens.base.menu.go')), to);
  go.addEventListener('click', onGo);
  el.append(say, list, go);
  root.append(el);
  let last = '';
  return {
    el,
    show: (on) => void el.classList.toggle('hidden', !on),
    update(dest, now) {
      const sig = dest + JSON.stringify(now);
      if (sig === last) return;
      last = sig;
      to.textContent = dest;
      what.textContent = t(now.errand.key, now.errand.vars);
      go.classList.toggle('now', now.errand.to === 'go');
      for (const [id, item] of items) {
        const at = now.stands.indexOf(id);
        const n = now.counts[id] ?? 0;
        const fresh = now.fresh.includes(id);
        item.btn.hidden = at < 0;
        item.key.textContent = String(at + 1);
        item.btn.classList.toggle('now', now.errand.to === id);
        item.badge.classList.toggle('word', fresh);
        item.badge.hidden = !fresh && n <= 0;
        item.badge.textContent = fresh ? t('screens.base.fresh') : String(n);
      }
    },
  };
}
