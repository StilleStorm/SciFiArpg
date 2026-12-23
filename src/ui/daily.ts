/**
 * Zgłoszenie dnia on screen (DESIGN 4 "Zgłoszenie dnia"): the poster that calls it, the poster that sums it up, and the small count of
 * points under the form while it runs. Dumb: it shows a ticket, a score and a book, and calls back.
 */
import { instanceFor } from '../combat/instance';
import type { Bus } from '../core/events';
import { heroDef } from '../heroes';
import { t } from '../i18n';
import { SLOTS } from '../items/types';
import { buildHeroFigure } from '../render/heroFigures';
import { stamp } from '../render/ink';
import { el } from '../render/svg';
import { easeOut, tween } from '../render/tween';
import { copyText } from '../save/export';
import type { HeroId } from '../heroes';
import { planetDef } from '../world/campaign';
import { dailyCharacter, dayOf, gradeOf, scoreOf, shiftDay, streakOf, type DailyBook, type DailyScore, type DailyTicket } from '../world/daily';
import type { RunState } from '../world/run';
import { h } from './dom';
import { displayName, figure } from './itemView';
import './daily.css';

const date = (key: string, opts: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat('pl-PL', { timeZone: 'UTC', ...opts }).format(new Date(dayOf(key)));
export const longDate = (key: string): string => date(key, { day: 'numeric', month: 'long', year: 'numeric' });
/** 12 345: thin groups, as on a form. */
export const grouped = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
const ROMAN = ['\u2013', 'I', 'II', 'III', 'IV', 'V'] as const;

export interface DailyUi {
  /** The poster that calls the ticket. */
  call(d: DailyTicket, book: DailyBook, on: { start(): void; back(): void }): void;
  /** The poster after an attempt. */
  result(d: DailyTicket, score: DailyScore, won: boolean, filed: { record: boolean; before: number }, on: { again(): void; back(): void }): void;
  close(): void;
  readonly open: boolean;
}

export function createDailyUi(root: HTMLElement): DailyUi {
  let box: HTMLElement | null = null;
  let onEnter: (() => void) | null = null;
  let onBack: (() => void) | null = null;
  const onKey = (e: KeyboardEvent): void => {
    if (!box) return;
    e.stopPropagation();
    const go = e.key === 'Enter' || e.key === ' ' ? onEnter : e.key === 'Escape' ? onBack : null;
    if (!go) return;
    if (e.target instanceof HTMLButtonElement && e.key !== 'Escape') return; // the focused button hears its own key
    e.preventDefault();
    go();
  };
  const close = (): void => {
    box?.remove();
    box = null;
    window.removeEventListener('keydown', onKey, true);
  };
  const frame = (kind: string, heroId: HeroId): { right: HTMLElement; ink: SVGGElement } => {
    close();
    const node = h('div', `daily dl-${kind}`);
    box = node;
    node.setAttribute('role', 'dialog');
    const art = el('svg', { class: 'cl-art', viewBox: '-46 -62 92 112', preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true' });
    const holder = el('g', {}, [el('ellipse', { cx: 0, cy: 27, rx: 40, ry: 7, class: 'ground-shade' }), buildHeroFigure(heroId, {})]);
    const ink = el('g', { transform: 'translate(0 36) scale(0.3)' });
    art.append(holder, ink);
    const left = h('div', 'dl-left');
    left.append(art);
    const right = h('div', 'dl-right');
    node.append(left, right);
    root.append(node);
    window.addEventListener('keydown', onKey, true);
    tween(420, (p) => holder.setAttribute('transform', `translate(0 ${(1 - p) * 90})`), { ease: easeOut });
    return { right, ink };
  };
  const button = (cls: string, text: string, fn: () => void): HTMLButtonElement => {
    const b = h('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };

  return {
    get open() {
      return box !== null;
    },
    close,
    call(d, book, on) {
      const { right } = frame('call', d.heroId);
      const go = (): void => {
        close();
        on.start();
      };
      const back = (): void => {
        close();
        on.back();
      };
      onEnter = go;
      onBack = back;
      const rows = h('dl', 'dl-facts');
      const row = (key: string, value: string, more?: string): void => {
        const dd = h('dd', '', value);
        if (more) dd.append(h('em', '', more));
        rows.append(h('dt', '', t(`daily.${key}`)), dd);
      };
      row('hero', t(heroDef(d.heroId).nameKey));
      row('planet', t(planetDef(d.plan.planet).nameKey));
      row('law', t(`laws.${d.plan.lawId}.name`), t(`laws.${d.plan.lawId}.short`));
      row('kit', t('daily.kitValue', { level: d.level }));
      const kit = h('div', 'dl-kit');
      const worn = dailyCharacter(d).equipment;
      for (const slot of SLOTS) {
        const it = worn[slot];
        if (!it) continue;
        const cell = h('span', 'dl-thing');
        cell.title = displayName(it);
        cell.append(figure(it, 40));
        kit.append(cell);
      }
      const mine = book[d.key];
      const best = h('p', 'dl-best');
      best.append(h('span', '', t('daily.best')), h('b', '', mine ? t('daily.points', { n: grouped(mine.score) }) : t('daily.none')));
      if (mine) best.append(h('span', 'dl-tries', t('daily.tries', { count: mine.tries })));
      const week = h('ol', 'dl-week');
      week.setAttribute('aria-label', t('daily.week'));
      for (let i = 6; i >= 0; i--) {
        const key = shiftDay(d.key, -i);
        const got = book[key];
        const li = h('li', got ? (got.won ? 'won' : 'tried') : '');
        if (i === 0) li.classList.add('today');
        li.append(h('span', '', date(key, { weekday: 'short' }).replace('.', '')), h('b', '', got ? String(gradeOf(got.score)) : '\u2013'));
        week.append(li);
      }
      const run = streakOf(book, d.key);
      const log = h('div', 'dl-log');
      log.append(week);
      if (run > 0) log.append(h('span', 'dl-streak', t('daily.streak', { count: run })));
      const foot = h('div', 'dl-foot');
      const start = button('cl-go', t('daily.start'), go);
      foot.append(start, button('dl-quiet', t('daily.back'), back));
      box?.querySelector('.dl-left')?.append(kit);
      right.append(h('p', 'cl-no', t('daily.number', { number: d.number, date: longDate(d.key) })), h('h1', 'cl-title', t('daily.title')), h('p', 'cl-lead', t('daily.lead')), rows, best, log, foot, h('p', 'dl-apart', t('daily.apart')));
      start.focus({ preventScroll: true });
    },
    result(d, score, won, filed, on) {
      const { right, ink } = frame('result', d.heroId);
      const grade = gradeOf(score.total);
      box?.setAttribute('data-grade', String(grade));
      const again = (): void => {
        close();
        on.again();
      };
      const back = (): void => {
        close();
        on.back();
      };
      onEnter = again;
      onBack = back;
      const sum = h('p', 'dl-sum');
      const big = h('b', '', '0');
      sum.append(big, h('span', '', filed.record ? t('daily.record') : t('daily.toRecord', { n: grouped(filed.before - score.total) })));
      if (filed.record) sum.classList.add('record');
      tween(900, (p) => (big.textContent = grouped(score.total * p)), { ease: easeOut, delay: 250, done: () => (big.textContent = grouped(score.total)) });
      const rows = h('dl', 'dl-lines');
      for (const l of score.lines) {
        if (l.id === 'deaths' && l.n === 0) continue;
        const n = l.id === 'instance' ? (ROMAN[l.n] ?? '') : l.id === 'won' ? t(l.n ? 'daily.yes' : 'daily.no') : grouped(l.n);
        const cell = h('div', '');
        cell.append(h('dt', '', t(`daily.part.${l.id}`)), h('dd', 'n', n), h('dd', 'p', `${l.points < 0 ? '\u2212' : ''}${grouped(Math.abs(l.points))}`));
        rows.append(cell);
      }
      const foot = h('div', 'dl-foot');
      const more = button('cl-go', t('daily.again'), again);
      const copy = button('dl-quiet', t('daily.copy'), () => {
        const text = t('daily.share', {
          date: longDate(d.key),
          hero: t(heroDef(d.heroId).nameKey),
          planet: t(planetDef(d.plan.planet).nameKey),
          n: grouped(score.total),
          grade: t(`daily.grade.${grade}.title`),
          row: score.lines.find((l) => l.id === 'row')?.n ?? 0,
          instance: ROMAN[score.lines.find((l) => l.id === 'instance')?.n ?? 0] ?? '',
        });
        void copyText(`${text}\n${location.origin}${location.pathname}`).then((ok) => (copy.textContent = t(ok ? 'daily.copied' : 'daily.copyFailed')));
      });
      foot.append(more, copy, button('dl-quiet', t('daily.back'), back));
      right.append(h('p', 'cl-no', t('daily.number', { number: d.number, date: longDate(d.key) })), h('h1', 'cl-title', t(`daily.grade.${grade}.title`)), h('p', 'cl-lead', t(`daily.grade.${grade}.lead`)), sum, rows, foot);
      tween(1, () => undefined, { delay: 1200, done: () => box && stamp(t(won ? 'daily.stampWon' : 'daily.stampLost'), 0, 0, { parent: ink, ttl: Infinity, rotation: -8, fontSize: 20 }) });
      more.focus({ preventScroll: true });
    },
  };
}

/** The slip that leads to the daily ticket: the day of the month, the name, how it stands. */
export function dailyCall(key: string, book: DailyBook, onOpen: () => void): HTMLButtonElement {
  const b = h('button', 'daily-call');
  b.type = 'button';
  const day = h('span', 'dc-day', date(key, { day: 'numeric' }));
  day.append(h('i', '', date(key, { month: 'short' })));
  const text = h('span');
  const mine = book[key];
  text.append(h('strong', '', t('daily.title')), h('em', '', mine ? t('daily.entryDone', { n: grouped(mine.score) }) : t('daily.entryNew')));
  b.append(day, text);
  b.addEventListener('click', onOpen);
  return b;
}

/** The count of points that hangs under the form during the attempt. */
export function createDailyCount(root: HTMLElement, bus: Bus): { frame(s: RunState | null, best: number): void } {
  const node = h('div', 'daily-count hidden');
  const now = h('b');
  const mark = h('span');
  node.append(now, mark);
  root.append(node);
  let shown = '';
  bus.on('instance:changed', () => (shown = ''));
  return {
    frame(s, best) {
      const on = s?.daily !== undefined && s.phase === 'run';
      node.classList.toggle('hidden', !on);
      if (!on || !s) return;
      const total = scoreOf(s, false).total;
      const text = `${total}/${best}`;
      if (text === shown) return;
      shown = text;
      now.textContent = t('daily.live', { n: grouped(total) });
      mark.textContent = best > 0 ? t('daily.liveBest', { n: grouped(best) }) : '';
      node.classList.toggle('over', best > 0 && total > best);
    },
  };
}

/** What the best attempt put into the book. */
export const rowOf = (score: DailyScore): number => score.lines.find((l) => l.id === 'row')?.n ?? 0;
export const topOf = (score: DailyScore): number => score.lines.find((l) => l.id === 'instance')?.n ?? instanceFor(rowOf(score));
