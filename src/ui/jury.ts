/**
 * The jury (DESIGN 5.2): a row of answers to the point is judged by a commission of three that rises from the lower corner and holds up
 * its marks: a head of section, a recording clerk and, for a member on leave, a cactus. The cactus always gives full marks. It
 * stands away from the fight, so a good row is praised without a stamp across the figures.
 */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import { el } from '../render/svg';
import { tween } from '../render/tween';
import { h } from './dom';
import './jury.css';

const HOLD_MS = 2300;

/** The three members, each drawn about its own middle, the desk's edge at y = 0. */
const HEAD_OF_SECTION: readonly (readonly [string, string])[] = [
  ['M-30 4V-14Q-28-30-10-32H12Q30-30 32-12V4Z', '#7e95ad'],
  ['M-6-32L2-14L10-32Z', '#fbf4e1'],
  ['M-17-52Q-19-78 2-79Q23-78 21-52Q20-31 2-31Q-16-31-17-52Z', '#f0c3a2'],
  ['M-14-46Q-6-53 2-47Q10-53 18-46Q10-39 2-43Q-6-39-14-46Z', '#6b4a34'],
];
const CLERK: readonly (readonly [string, string])[] = [
  ['M-28 4V-12Q-26-28-10-30H12Q28-28 29-12V4Z', '#b98fc4'],
  ['M-14-74Q-10-90 2-90Q14-90 18-74Z', '#a8553f'],
  ['M-18-52Q-20-78 2-79Q24-78 22-52Q21-30 2-30Q-17-30-18-52Z', '#e3ad87'],
  ['M-19-55Q-22-80 2-81Q26-80 23-55Q17-69 2-69Q-13-69-19-55Z', '#a8553f'],
];
const CACTUS: readonly (readonly [string, string])[] = [
  ['M-14-20V-62Q-13-78 1-78Q15-78 16-62V-20Z', '#5f9f6a'],
  ['M16-40H26V-56Q31-62 36-56V-36Q35-29 27-29H16Z', '#5f9f6a'],
  ['M-24-22H26L20 4H-18Z', '#c98a68'],
];
const FACE: readonly string[] = ['M-9-60h.01M12-60h.01M-14-67L-4-65M8-65L18-67', 'M-8-56a6 6 0 1 0 .01 0M12-56a6 6 0 1 0 .01 0M-2-51H6M-8-50h.01M12-50h.01M-3-38H7', 'M-6-70V-28M4-73V-28M-1-52h.01M9-58h.01M-9-42h.01M24-50h4M31-44h4'];
const HAIR: readonly string[] = ['M-3-79Q0-88 6-83', '', 'M-5-78Q-6-88 1-84Q8-88 7-78'];

interface Member {
  g: SVGGElement;
  mark: SVGTextElement;
}

function member(i: number, x: number): Member {
  const shapes = [HEAD_OF_SECTION, CLERK, CACTUS][i] ?? CACTUS;
  const g = el('g', { class: `jr-member jr-${i}` });
  const body = el('g', { transform: `translate(${x} 128)` });
  // the card is held over the head, on a stick
  const mark = el('text', { x: 0, y: -103, 'text-anchor': 'middle', class: 'jr-mark' });
  const card = el('g', { class: 'jr-card' }, [el('path', { d: 'M34-10L30-96' }), el('path', { d: 'M-29-127L30-125L29-94L-30-96Z', class: 'jr-paper' }), mark]);
  body.append(...shapes.map(([d, c]) => el('path', { d, fill: c })), el('path', { d: FACE[i] ?? '' }));
  if (HAIR[i]) body.append(el('path', { d: HAIR[i] ?? '', ...(i === 2 ? { fill: '#d8679f' } : {}) }));
  body.append(card);
  g.append(body);
  return { g, mark };
}

export function createJury(root: HTMLElement, bus: Bus): void {
  const box = h('div', 'jury');
  box.setAttribute('aria-live', 'polite');
  const art = el('svg', { viewBox: '0 -4 300 136', 'aria-hidden': 'true' });
  const members = [52, 148, 244].map((x, i) => member(i, x));
  art.append(...members.map((m) => m.g));
  const title = h('strong', 'jr-title');
  const row = h('span', 'jr-row');
  const desk = h('p', 'jr-desk');
  desk.append(title, row);
  box.append(art, desk);
  root.append(box);
  let stop: (() => void) | null = null;
  const clear = (): void => {
    stop?.();
    stop = null;
    box.classList.remove('on');
  };
  const sit = (key: string, head: string, note: string): void => {
    stop?.();
    members.forEach((m, i) => (m.mark.textContent = t(`combat.jury.${key}.${i}`)));
    title.textContent = head;
    row.textContent = note;
    box.classList.add('on');
    stop = tween(1, () => undefined, { delay: HOLD_MS, done: clear });
  };
  bus.on('dispute:streak', (e) => sit(String(e.n), t(`combat.dispute.streak.${e.n}`), t('combat.dispute.row', { n: e.n })));
  bus.on('boss:died', () => sit('boss', t('combat.jury.boss.title'), t('combat.jury.boss.row')));
  bus.on('screen:changed', clear);
  bus.on('player:died', clear);
}
