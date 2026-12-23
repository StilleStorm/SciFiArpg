/**
 * The closing protocol (DESIGN 9.0): a won ticket ends on a poster, not on a corridor. The applicant large, the finding, what was
 * struck and answered, and one exchange from this very run entered into the record. Shown over the base; a key or the button files it.
 */
import type { DamageType } from '../combat/damage';
import type { Bus } from '../core/events';
import type { HeroId } from '../heroes';
import { t } from '../i18n';
import { ARG_CLASS } from '../render/palette';
import { replyTo } from '../render/dispute';
import { buildHeroFigure } from '../render/heroFigures';
import { stamp } from '../render/ink';
import { el } from '../render/svg';
import { easeOut, tween } from '../render/tween';
import type { RunState } from '../world/run';
import { h } from './dom';
import './closing.css';

/** A shorter run has nothing to put on record. */
export const MIN_TIME_S = 60;

export type Finding = 'bezsporna' | 'uzasadniona' | 'wiekszosciowa' | 'rozped';

/** The finding: how much of the case was won by answers to the point, and how long the longest row was. Pure. */
export function findingOf(kills: number, answers: number, best: number): Finding {
  const share = kills > 0 ? answers / kills : 0;
  if (share >= 0.9 && best >= 12) return 'bezsporna';
  if (share >= 0.6) return 'uzasadniona';
  if (share >= 0.3) return 'wiekszosciowa';
  return 'rozped';
}

interface Exchange {
  claim: string;
  reply: string;
  type: DamageType;
}

export interface Closing {
  /** Take down what the poster needs, before the run is dropped. Null when the run was too short to report. */
  record(s: RunState): (() => void) | null;
  readonly open: boolean;
}

export function createClosing(root: HTMLElement, bus: Bus): Closing {
  let said: Exchange[] = [];
  let dodged = 0;
  let fresh = 0;
  let box: HTMLElement | null = null;
  const forget = (): void => {
    said = [];
    dodged = 0;
    fresh = 0;
  };
  bus.on('dispute:answer', (e) => {
    if (e.ruling === 1) fresh++;
    const reply = replyTo(e.textKey);
    if (reply && !said.some((x) => x.reply === reply)) said.push({ claim: t(e.textKey), reply, type: e.type });
  });
  bus.on('player:dodged', () => dodged++);
  bus.on('page:entered', (e) => {
    if (e.index === 0) forget();
  });

  const close = (): void => {
    if (!box) return;
    box.remove();
    box = null;
    window.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return;
    e.preventDefault();
    close();
  };

  const show = (d: { number: number; heroId: HeroId; kills: number; answers: number; best: number; dodged: number; fresh: number; time: number; quote: Exchange | undefined }): void => {
    close();
    const finding = findingOf(d.kills, d.answers, d.best);
    box = h('div', 'closing');
    box.dataset['finding'] = finding;
    box.setAttribute('role', 'dialog');
    const art = el('svg', { class: 'cl-art', viewBox: '-46 -62 92 112', preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true' });
    const holder = el('g', {}, [el('ellipse', { cx: 0, cy: 27, rx: 40, ry: 7, class: 'ground-shade' }), buildHeroFigure(d.heroId, {})]);
    const ink = el('g', { transform: 'translate(0 36) scale(0.35)' });
    art.append(holder, ink);
    const left = h('div', 'cl-left');
    left.append(art);
    const right = h('div', 'cl-right');
    const rows = h('dl', 'cl-rows');
    const row = (key: string, value: string): void => {
      rows.append(h('dt', '', t(`screens.closing.${key}`)), h('dd', '', value));
    };
    row('struck', String(d.kills));
    row('answers', String(d.answers));
    row('best', String(d.best));
    row('dodged', String(d.dodged));
    if (d.fresh > 0) row('fresh', String(d.fresh));
    row('time', t('screens.closing.timeValue', { min: Math.floor(d.time / 60), sec: String(Math.floor(d.time % 60)).padStart(2, '0') }));
    right.append(h('p', 'cl-no', t('screens.closing.head', { number: d.number })), h('h1', 'cl-title', t(`screens.closing.finding.${finding}.title`)), h('p', 'cl-lead', t(`screens.closing.finding.${finding}.lead`)), rows);
    if (d.quote) {
      const q = h('div', `cl-quote ${ARG_CLASS[d.quote.type]}`);
      q.append(h('p', 'cl-quote-head', t('screens.closing.quote')), h('p', 'cl-claim', d.quote.claim), h('p', 'cl-reply', d.quote.reply));
      right.append(q);
    }
    const go = h('button', 'cl-go', t('screens.closing.go'));
    go.type = 'button';
    go.addEventListener('click', close);
    right.append(go);
    box.append(left, right);
    root.append(box);
    window.addEventListener('keydown', onKey, true);
    tween(420, (p) => holder.setAttribute('transform', `translate(0 ${(1 - p) * 90})`), { ease: easeOut });
    tween(1, () => undefined, { delay: 620, done: () => box && stamp(t('screens.closing.stamp'), 0, 0, { parent: ink, ttl: Infinity, rotation: -8, fontSize: 20 }) });
    go.focus({ preventScroll: true });
  };

  return {
    get open() {
      return box !== null;
    },
    record(s) {
      if (s.time < MIN_TIME_S || s.kills < 5) return null;
      // the longest exchange heard is the one worth keeping
      const quote = [...said].sort((a, b) => b.reply.length - a.reply.length)[0];
      const d = { number: s.ticket.number, heroId: s.player.heroId, kills: s.kills, answers: s.dispute?.total ?? 0, best: s.dispute?.best ?? 0, dodged, fresh, time: s.time, quote };
      forget();
      return () => show(d);
    },
  };
}
