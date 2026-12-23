/**
 * Three cards on the desk, one of which is taken (DESIGN 4 "Skierowania", "Narada"): the corner of a page asks where the case goes, the
 * minutes of a narada offer a thing. A card is one big target: a finger, a click, or 1, 2, 3. Dumb: it shows what it is given and calls back once.
 */
import type { Bus } from '../core/events';
import { t } from '../i18n';
import type { Item } from '../items/types';
import { stamp } from '../render/ink';
import { el } from '../render/svg';
import { tween } from '../render/tween';
import { takePrize } from '../world/meeting';
import { pickReferral, REFERRALS, type ReferralId } from '../world/referrals';
import type { RunState } from '../world/run';
import { h } from './dom';
import { displayName, figure, shownStats, summary, tierWord } from './itemView';
import { referralArt } from './referralArt';
import './choice.css';

interface Card {
  id: string;
  art: Element;
  title: string;
  /** Lines under the title: a plus, a minus, or a plain line. */
  lines: { sign: '+' | '-' | ''; text: string }[];
  tag?: string;
}

interface Ask {
  kind: string;
  title: string;
  lead: string;
  stamp: string;
  cards: Card[];
  onPick(i: number): void;
}

/** A press right after the cards came up is the tail of the fight: it chooses nothing. */
const GUARD_MS = 420;
const STAMP_MS = 520;

export function createChoice(root: HTMLElement): { open(a: Ask): void; close(): void; readonly isOpen: boolean } {
  let box: HTMLElement | null = null;
  let onKey: ((e: KeyboardEvent) => void) | null = null;
  const close = (): void => {
    box?.remove();
    box = null;
    if (onKey) window.removeEventListener('keydown', onKey, true);
    onKey = null;
  };
  return {
    get isOpen() {
      return box !== null;
    },
    close,
    open(a) {
      close();
      const since = performance.now();
      let taken = false;
      const wrap = h('div', `choice ch-${a.kind}`);
      box = wrap;
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-label', a.title);
      const head = h('div', 'ch-head');
      head.append(h('h2', '', a.title), h('p', '', a.lead));
      const row = h('div', 'ch-cards');
      const take = (i: number, b: HTMLElement): void => {
        if (taken || performance.now() - since < GUARD_MS) return;
        taken = true;
        b.classList.add('taken');
        const spot = el('svg', { class: 'ch-stamp', viewBox: '-90 -40 180 80', 'aria-hidden': 'true' });
        const g = el('g', {});
        spot.append(g);
        b.append(spot);
        stamp(a.stamp, 0, 0, { parent: g, ttl: Infinity, rotation: -8, fontSize: 17 });
        tween(STAMP_MS, () => undefined, {
          done: () => {
            if (box !== wrap) return;
            close();
            a.onPick(i);
          },
        });
      };
      a.cards.forEach((c, i) => {
        const b = h('button', 'ch-card');
        b.type = 'button';
        b.dataset['id'] = c.id;
        const pic = h('span', 'ch-art');
        pic.append(c.art);
        const text = h('span', 'ch-text');
        text.append(h('strong', '', c.title));
        if (c.tag) text.append(h('span', 'ch-tag', c.tag));
        for (const l of c.lines) {
          const line = h('span', `ch-line${l.sign === '+' ? ' plus' : l.sign === '-' ? ' minus' : ''}`);
          if (l.sign) line.append(h('i', '', l.sign === '+' ? '+' : '\u2212'));
          line.append(h('span', '', l.text));
          text.append(line);
        }
        b.append(pic, text, h('span', 'ch-key', String(i + 1)));
        b.addEventListener('click', () => take(i, b));
        row.append(b);
      });
      wrap.append(head, row);
      root.append(wrap);
      onKey = (e) => {
        const n = ['1', '2', '3'].indexOf(e.key);
        if (e.key === 'Escape') e.stopPropagation();
        if (n < 0) return;
        e.preventDefault();
        e.stopPropagation();
        const b = row.children[n];
        if (b instanceof HTMLElement) take(n, b);
      };
      window.addEventListener('keydown', onKey, true);
    },
  };
}

const prizeCard = (s: RunState, it: Item): Card => {
  const worn = s.player.equipment[it.slot];
  return {
    id: it.slot,
    art: figure(it, 96),
    title: displayName(it),
    tag: `${t(`items.slot.${it.slot}`)}, ${tierWord(it)}`,
    lines: [
      { sign: '', text: summary(shownStats(it)) },
      { sign: '', text: worn ? t('world.meeting.worn', { name: displayName(worn), stats: summary(shownStats(worn)) }) : t('world.meeting.bare') },
    ],
  };
};

/** The two askers of the run, on the bus. */
export function bindChoices(root: HTMLElement, bus: Bus, getState: () => RunState | null): { readonly isOpen: boolean } {
  const choice = createChoice(root);
  bus.on('referral:ask', () => {
    const s = getState();
    const o = s?.offer;
    if (!s || !o) return;
    const boss = o.to >= s.pageCount - 1;
    choice.open({
      kind: 'referral',
      title: t(boss ? 'world.referral.titleBoss' : 'world.referral.title'),
      lead: t(boss ? 'world.referral.leadBoss' : 'world.referral.lead'),
      stamp: t('world.referral.stamp'),
      cards: o.ids.map((id: ReferralId) => ({
        id,
        art: referralArt(id),
        title: t(`world.referral.${id}.name`),
        tag: t(`world.referral.risk.${REFERRALS[id].risk}`),
        lines: [{ sign: '+', text: t(`world.referral.${id}.plus`) }, { sign: '-', text: t(`world.referral.${id}.minus`) }],
      })),
      onPick(i) {
        const id = o.ids[i];
        if (id && getState() === s) pickReferral(s, bus, id);
      },
    });
  });
  bus.on('prize:offered', () => {
    const s = getState();
    if (!s?.prize) return;
    choice.open({
      kind: 'prize',
      title: t('world.meeting.prizeTitle'),
      lead: t('world.meeting.prizeLead'),
      stamp: t('world.meeting.prizeStamp'),
      cards: s.prize.map((it) => prizeCard(s, it)),
      onPick(i) {
        if (getState() === s) takePrize(s, bus, i);
      },
    });
  });
  bus.on('screen:changed', () => choice.close());
  return choice;
}
