/**
 * The two notes at the head of the page while a dispute runs (DESIGN 4 "Narada", 5.2c): the instance the case has reached, with the time
 * left to answer again, and the agenda of a narada. They stand beside the form and speak only while they have something to say.
 */
import { INSTANCE_AT, instanceOf } from '../combat/instance';
import { STREAK_S } from '../combat/dispute';
import type { Bus } from '../core/events';
import { t } from '../i18n';
import { MEETING } from '../world/meeting';
import type { RunState } from '../world/run';
import { h } from './dom';
import './office.css';

const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

export function createOffice(root: HTMLElement, bus: Bus): { frame(s: RunState | null): void } {
  const wrap = h('div', 'office');
  const inst = h('div', 'inst');
  const num = h('span', 'in-num');
  const name = h('span', 'in-name');
  const perk = h('span', 'in-perk');
  const bar = h('span', 'in-bar');
  const fill = h('i');
  bar.append(fill);
  const text = h('span', 'in-text');
  text.append(name, perk, bar);
  const seal = h('span', 'in-seal', t('combat.instance.appeal'));
  inst.append(num, text, seal);
  const agenda = h('ol', 'agenda');
  agenda.append(h('li', 'ag-title', t('world.meeting.agenda')));
  const points = Array.from({ length: MEETING.points }, (_, i) => {
    const li = h('li', 'ag-point');
    li.append(h('b', '', `${i + 1}.`), h('span', '', t(`world.meeting.point.${i + 1}`)));
    agenda.append(li);
    return li;
  });
  wrap.append(inst, agenda);
  root.append(wrap);

  let shown = -1;
  let point = -1;
  let left = -1;
  bus.on('instance:changed', (e) => {
    inst.classList.remove('up', 'down');
    void inst.offsetWidth; // the animation starts again
    inst.classList.add(e.up ? 'up' : 'down');
  });
  bus.on('instance:appeal', () => {
    inst.classList.remove('appealed');
    void inst.offsetWidth;
    inst.classList.add('appealed');
  });
  return {
    frame(s) {
      const n = s && s.phase === 'run' ? instanceOf(s) : 0;
      const streak = s?.dispute?.streak ?? 0;
      const key = n * 100 + streak;
      if (key !== shown) {
        shown = key;
        inst.dataset['n'] = String(n);
        inst.classList.toggle('on', n > 0); // the layout is measured again when the strip comes or goes (ui/keepOut.ts)
        if (n === 0) inst.classList.remove('appealed');
        if (n > 0) {
          num.textContent = NUMERAL[n];
          name.textContent = t(`combat.instance.${n}.name`);
          const next = INSTANCE_AT[n];
          perk.textContent = next === undefined ? t(`combat.instance.${n}.perk`) : t('combat.instance.next', { perk: t(`combat.instance.${n}.perk`), n: next - streak });
        }
      }
      const share = n > 0 && s?.dispute ? Math.round(Math.max(0, Math.min(1, (s.dispute.until - s.time) / STREAK_S)) * 50) / 50 : 0;
      if (share !== left) {
        left = share;
        fill.style.width = `${share * 100}%`;
      }
      const m = s && s.phase === 'run' ? s.page.meeting : undefined;
      const now = m?.phase === 'on' ? m.point + (m.wait > 0 ? 0.5 : 0) : -1;
      if (now !== point) {
        point = now;
        agenda.classList.toggle('on', now >= 0);
        points.forEach((li, i) => {
          li.classList.toggle('now', now === i + 1);
          li.classList.toggle('done', now > i + 1);
        });
      }
    },
  };
}
