/**
 * Two posters that cut into a run (DESIGN 5.2b). The parties: when a boss is first met, both sides are presented face to face, torn apart
 * by the page itself, while the simulation stands still. The final argument: an ultimate opens with a strip across the page, the
 * hero large on it and the argument by its name. Neither shows in a run younger than MIN_TIME_S.
 */
import type { Bus } from '../core/events';
import { captionKeyOf } from '../enemies/anomalia/state';
import type { Enemy } from '../entities/types';
import { heroDef, HERO_IDS, type HeroId } from '../heroes';
import { createRng } from '../core/rng';
import { t } from '../i18n';
import { buildHeroFigure } from '../render/heroFigures';
import { bossBodyOf } from '../enemies/bossBody';
import { el, n2 } from '../render/svg';
import { ripLine } from '../render/tear';
import { easeOut, tween } from '../render/tween';
import type { Views } from '../render/view';
import type { RunState } from '../world/run';
import { h } from './dom';
import { heroHue } from './profile';
import './posters.css';

export const MIN_TIME_S = 45;
/** How near the boss must be to be presented, units. */
export const MEET_R = 430;
const PARTIES_MS = 2600;
const STRIP_MS = 1050;
const REMARKS = 6;

/** The key of the name a boss goes by. */
export const bossNameKey = (e: Enemy): string => captionKeyOf(e) ?? `enemies.boss.${bossBodyOf(e, e.family)}.name`;

export interface Posters {
  frame(s: RunState | null): void;
  /** Take whatever stands over the run away and let it go on. */
  clear(): void;
}

export interface PosterDeps {
  views: Views;
  /** Hold the simulation for this long, ms; 0 lets it go. */
  still(ms: number): void;
}

export function createPosters(root: HTMLElement, bus: Bus, deps: PosterDeps): Posters {
  let box: HTMLElement | null = null;
  let stops: (() => void)[] = [];
  /** Pages whose boss has been presented: a boss of several bodies is introduced once. */
  const met = new WeakSet<RunState['page']>();
  let now: RunState | null = null;

  const clear = (): void => {
    for (const s of stops) s();
    stops = [];
    if (!box) return;
    box.remove();
    box = null;
    window.removeEventListener('keydown', onKey, true);
    deps.still(0);
  };
  const onKey = (e: KeyboardEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    clear();
  };

  /** The boss as it stands on the page, without its bubbles and plates, framed. */
  const portrait = (e: Enemy): SVGSVGElement | null => {
    const g = deps.views.get(e.id)?.cloneNode(true) as SVGGElement | undefined;
    if (!g) return null;
    for (const n of g.querySelectorAll('[data-part="over"], [data-part="under"], .bubble, .ground-shade')) n.remove();
    for (const k of ['data-id', 'data-kind', 'style']) g.removeAttribute(k);
    g.setAttribute('transform', 'scale(-1 1)');
    return el('svg', { class: 'po-boss', 'aria-hidden': 'true' }, [g]);
  };

  const parties = (s: RunState, e: Enemy): void => {
    clear();
    const foe = portrait(e);
    if (!foe) return;
    const b = h('div', 'parties');
    box = b;
    const rng = createRng(e.id + s.seed);
    b.style.setProperty('--hero-hue', heroHue(s.player.heroId));
    // two grounds with a rip between them, in a box of 1600 x 900 stretched over the screen
    const line = ripLine(rng, 800, 450, -0.16, 500);
    const d = line.map((p) => `L${n2(p.x + (p.x - 800) * 0.2)} ${n2(p.y)}`).join('');
    const ground = el('svg', { class: 'po-ground', viewBox: '0 0 1600 900', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [
      el('path', { d: `M0 0${d}L0 900Z`, class: 'po-ours' }),
      el('path', { d: `M1600 0${d}L1600 900Z`, class: 'po-theirs' }),
      el('path', { d: d.replace('L', 'M'), class: 'po-rip' }),
    ]);
    const hero = el('svg', { class: 'po-hero', viewBox: '-46 -64 92 108', 'aria-hidden': 'true' }, [buildHeroFigure(s.player.heroId)]);
    const side = (cls: string, over: string, name: string): HTMLElement => {
      const p = h('div', `po-name ${cls}`);
      p.append(h('span', '', over), h('strong', '', name));
      return p;
    };
    b.append(
      ground,
      hero,
      foe,
      side('po-left', t('combat.parties.applicant'), t(heroDef(s.player.heroId).nameKey)),
      side('po-right', t('combat.parties.phenomenon'), t(bossNameKey(e))),
      h('p', 'po-vs', t('combat.parties.versus')),
      h('p', 'po-remark', t(`combat.parties.remark.${rng.int(0, REMARKS - 1)}`)),
    );
    root.append(b);
    const g = foe.firstElementChild as SVGGElement | null;
    const bb = g?.getBBox();
    if (bb && bb.width > 0) foe.setAttribute('viewBox', `${n2(-bb.x - bb.width - 6)} ${n2(bb.y - 6)} ${n2(bb.width + 12)} ${n2(bb.height + 12)}`);
    deps.still(PARTIES_MS);
    b.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      clear();
    });
    window.addEventListener('keydown', onKey, true);
    stops.push(
      tween(260, (p) => {
        hero.style.transform = `translateX(${n2(-60 * (1 - p))}%)`;
        foe.style.transform = `translateX(${n2(60 * (1 - p))}%)`;
      }, { ease: easeOut }),
      tween(1, () => undefined, { delay: PARTIES_MS, done: clear }),
    );
  };

  bus.on('ultimate:cast', (e) => {
    if (!now || now.time < MIN_TIME_S || !HERO_IDS.includes(e.heroId as HeroId)) return;
    clear();
    const id = e.heroId as HeroId;
    const strip = h('div', 'ult-strip');
    strip.style.setProperty('--hero-hue', heroHue(id));
    const art = el('svg', { viewBox: '-46 -64 92 74', 'aria-hidden': 'true' }, [buildHeroFigure(id)]);
    const words = h('div', 'us-words');
    words.append(h('span', '', t('combat.parties.final')), h('strong', '', t(`heroes.${id}.ult.${e.ultimateId}.name`)));
    strip.append(art, words);
    root.append(strip);
    deps.still(620);
    tween(STRIP_MS, (p) => {
      const inn = Math.min(1, p / 0.16);
      const out = Math.max(0, (p - 0.8) / 0.2);
      strip.style.transform = `translateX(${n2(-104 * (1 - inn) ** 2 + 104 * out * out)}%) skewY(-3deg)`;
      art.style.transform = `translateX(${n2(p * 26)}px)`;
    }, { done: () => strip.remove() });
  });
  bus.on('screen:changed', clear);
  bus.on('player:died', clear);

  return {
    frame(s) {
      now = s;
      if (!s || box || s.modal || s.turning || met.has(s.page) || s.status !== 'running' || s.time < MIN_TIME_S) return;
      for (const e of s.enemies) {
        if (e.boss !== true) continue;
        if (Math.hypot(e.x - s.player.x, e.y - s.player.y) > MEET_R) continue;
        met.add(s.page);
        parties(s, e);
        return;
      }
    },
    clear,
  };
}
