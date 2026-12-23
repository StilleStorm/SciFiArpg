/**
 * Zbiór orzeczeń on screen (DESIGN 9.0b): every claim of the game in three columns, one for each kind of argument. Answered ones stand
 * struck out over their riposte, with how often it was cited; the rest are blacked out, as documents are. Opened from the desk.
 */
import { DAMAGE_TYPES, type DamageType } from '../combat/damage';
import { createRng } from '../core/rng';
import { makeEnemy } from '../enemies/make';
import { t } from '../i18n';
import { replyTo } from '../render/dispute';
import { enemyBuilder } from '../render/enemyFigures';
import { ARG_CLASS, ARG_SIGN } from '../render/palette';
import { el } from '../render/svg';
import { answered, type Chapter, chapterDone, type ChapterId, CHAPTERS, rankOf, type Rulings, RULINGS_ALL } from '../world/rulings';
import { h } from './dom';
import './rulings.css';

/** The specimen that stands for a family. */
const SPECIMEN: Record<Exclude<ChapterId, 'sklad'>, number> = { urzadzenia: 1957, powiadomienia: 5, wygenerowane: 12 };
/** The scales of the full bench. */
const SCALES = 'M0 -34V22M-16 22H16M-26 -26H26M-26 -26L-38 0H-14ZM26 -26L14 0H38Z';

export interface RulingsUi {
  open(book: Rulings): void;
  close(): void;
  isOpen(): boolean;
}

export function createRulings(root: HTMLElement, onClose: () => void = () => undefined): RulingsUi {
  let box: HTMLElement | null = null;
  let at: ChapterId = 'urzadzenia';

  const close = (): void => {
    if (!box) return;
    box.remove();
    box = null;
    window.removeEventListener('keydown', onKey, true);
    onClose();
  };
  const onKey = (e: KeyboardEvent): void => {
    e.stopPropagation();
    if (e.key !== 'Escape') return;
    e.preventDefault();
    close();
  };

  const picture = (id: ChapterId): SVGSVGElement => {
    const svg = el('svg', { class: 'ru-fig', viewBox: '-46 -66 92 100', 'aria-hidden': 'true' });
    if (id === 'sklad') svg.append(el('path', { d: SCALES, class: 'ru-scales' }));
    else {
      const e = makeEnemy(0, 0, 0, SPECIMEN[id], id);
      delete e.claim; // no colour of an argument: it stands here for all three
      const g = enemyBuilder.create(e);
      enemyBuilder.patch?.(e, g, 0);
      g.querySelectorAll('.claim, .bubble').forEach((n) => n.remove());
      svg.append(g);
    }
    return svg;
  };

  const entry = (key: string, n: number): HTMLElement => {
    const li = h('li', n > 0 ? `ru-entry rank-${rankOf(n)}` : 'ru-entry ru-blank');
    const claim = t(key);
    if (n <= 0) {
      // as long as the words under the ink
      const r = createRng(claim.length * 7919 + (claim.codePointAt(0) ?? 0));
      const ink = h('p', 'ru-ink');
      for (const word of claim.split(' ')) {
        const bar = h('i');
        bar.style.width = `${Math.max(2, word.length) * 0.46 + r.range(0, 0.3)}em`;
        ink.append(bar);
      }
      li.append(ink, h('p', 'ru-mark', t('rulings.none')));
      return li;
    }
    li.append(h('p', 'ru-claim', claim), h('p', 'ru-reply', replyTo(key)), h('p', 'ru-mark', `${t(`rulings.rank.${rankOf(n)}`)} · ${t('rulings.cited', { count: n })}`));
    return li;
  };

  const column = (c: Chapter, type: DamageType, book: Rulings): HTMLElement => {
    const col = h('section', `ru-col ${ARG_CLASS[type]}`);
    const head = h('header', 'ru-head');
    const sign = el('svg', { viewBox: '-14 -14 28 28', 'aria-hidden': 'true' });
    sign.append(el('circle', { r: 12, class: 'arg-disc' }), el('path', { d: ARG_SIGN[type], class: 'arg-sign' }));
    head.append(sign, h('h3', '', t(`rulings.type.${type}`)));
    const list = h('ul', 'ru-list');
    for (const x of c.claims.filter((k) => k.type === type)) list.append(entry(x.key, book[x.key] ?? 0));
    col.append(head, list);
    return col;
  };

  return {
    open(book) {
      close();
      const node = h('div', 'rulings');
      node.setAttribute('role', 'dialog');
      const left = h('div', 'ru-left');
      const right = h('div', 'ru-right');
      const nav = h('nav', 'ru-nav');
      const show = (id: ChapterId): void => {
        at = id;
        const c = CHAPTERS.find((x) => x.id === id);
        if (!c) return;
        for (const b of nav.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['chapter'] === id));
        const cols = h('div', 'ru-cols');
        cols.append(...DAMAGE_TYPES.map((type) => column(c, type, book)));
        const top = h('div', 'ru-top');
        top.append(h('p', 'ru-about', t(`rulings.about.${id}`)));
        if (chapterDone(book, c)) top.append(h('span', 'ru-done', t('rulings.complete')));
        right.replaceChildren(top, cols);
        right.scrollTop = 0;
      };
      for (const c of CHAPTERS) {
        const b = h('button', 'ru-tab');
        b.type = 'button';
        b.dataset['chapter'] = c.id;
        const words = h('span', 'ru-words');
        words.append(h('strong', '', t(`rulings.chapter.${c.id}`)), h('em', '', t('rulings.count', { n: answered(book, c), all: c.claims.length })));
        b.append(picture(c.id), words);
        b.addEventListener('click', () => show(c.id));
        nav.append(b);
      }
      const back = h('button', 'ru-back', t('rulings.back'));
      back.type = 'button';
      back.addEventListener('click', close);
      const total = h('p', 'ru-total');
      total.append(h('b', '', String(answered(book))), h('span', '', t('rulings.count', { n: '', all: RULINGS_ALL }).trim()));
      left.append(h('h2', 'ru-title', t('rulings.title')), h('p', 'ru-lead', t('rulings.lead')), total, nav, back);
      node.append(left, right);
      root.append(node);
      box = node;
      window.addEventListener('keydown', onKey, true);
      show(at);
    },
    close,
    isOpen: () => box !== null,
  };
}
