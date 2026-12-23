/**
 * Pouczenie (DESIGN 2.1): the two rules of a fight are taught once, when they are first needed, with the world held. A dark sheet falls
 * over the page with windows cut in it: who speaks, who answers, and the pad that carries the same sign, joined by a line. The pad is
 * the only way on (or "Znam procedurę"), so the first riposte of a new player always lands. Walking is taught by a hand on the ground
 * while nobody has walked yet; that one holds nothing. The second and the third argument of a new file (world/opening.ts) are handed
 * over the same way: the sheet, the new pad in its window, its name and what it does.
 */
import { ripostable } from '../combat/dispute';
import { createRng } from '../core/rng';
import type { Vec } from '../core/vec';
import type { Enemy } from '../entities/types';
import { heroDef, skillAt } from '../heroes/defs';
import { padType } from '../heroes/skills';
import { t } from '../i18n';
import { pageBox } from '../render/boxes';
import { bubbleShown, replyBox } from '../render/bubbleFocus';
import { type Box, inflate, overlaps } from '../render/keepOut';
import { ARG_CLASS } from '../render/palette';
import { el, n2, wobblyCircle } from '../render/svg';
import { dodgeLeft } from '../systems/dodge';
import { alongRoute, routeTo } from '../world/route';
import type { RunState } from '../world/run';
import { h } from './dom';
import './lesson.css';

export type LessonStep = 'walk' | 'claim' | 'dodge';
export const LESSON_STEPS: readonly LessonStep[] = ['walk', 'claim', 'dodge'];

/** Seconds a new player may stand before the hand is drawn, and how far from the start they are taken to have found out, units. */
export const WALK_AFTER_S = 1.4;
export const WALK_DIST = 60;
/** The claim has been on the page this long before the world is held, seconds: it is seen first, then explained. */
export const CLAIM_AFTER_S = 0.45;
/** A blow is explained when the one who raises it stands this near, units. */
export const DODGE_NEAR = 150;
/** ... and the blow is on its way: this much of the windup or less is left, seconds, so the red patch lies there to be seen. */
export const DODGE_WINDUP = 0.3;

export interface LessonDeps {
  getState(): RunState | null;
  /** The run is on the screen. */
  live(): boolean;
  /** Whether this step is still to be taught. */
  due(step: LessonStep): boolean;
  learnt(step: LessonStep): void;
  steering(): 'joystick' | 'tap';
  desk(): boolean;
  /** Page units to css px at the view now (render/camera.ts). */
  toScreen(x: number, y: number): Vec;
}

export interface Lessons {
  /** The world waits for an answer: the loop does not step it. */
  readonly holding: boolean;
  frame(dt: number): void;
  /** The argument on pad `slot` was just granted: it is introduced as soon as the page allows. */
  grant(slot: 1 | 2): void;
}

/** Where a slip of w x h covers the least of `busy` inside the screen: the corners and the middles of the edges, in the order they are liked. Pure. */
export function slipSpot(w: number, h: number, view: { w: number; h: number }, busy: readonly Box[]): Vec {
  const m = 14;
  const spots: Vec[] = [
    { x: m, y: view.h - h - m },
    { x: (view.w - w) / 2, y: view.h - h - m },
    { x: m, y: 70 },
    { x: (view.w - w) / 2, y: 70 },
    { x: view.w - w - m, y: 70 },
    { x: m, y: 8 },
    { x: view.w - w - m, y: 8 },
  ];
  let best = spots[0] ?? { x: m, y: m };
  let least = Infinity;
  for (const s of spots) {
    const b = { x0: s.x, y0: s.y, x1: s.x + w, y1: s.y + h };
    let cost = 0;
    for (const k of busy) if (overlaps(b, k)) cost += (Math.min(b.x1, k.x1) - Math.max(b.x0, k.x0)) * (Math.min(b.y1, k.y1) - Math.max(b.y0, k.y0));
    if (cost < least - 1) [best, least] = [s, cost];
  }
  return best;
}

const pen = createRng(0x1e55);
/** The red patch lies at the feet of whoever raises the blow: hidden when they stand right behind the hero, who is drawn over them. */
export const patchShows = (foe: Vec, hero: Vec): boolean => Math.abs(foe.x - hero.x) > 34 || foe.y > hero.y - 6;
/** When only hidden ones were raised for this long, s (about three blows), the lesson takes any. */
const HIDDEN_S = 3 * DODGE_WINDUP;

/** Windows that touch become one: the sheet is a single shape with holes, and two holes over each other would close again. Pure. */
export function joinWindows(boxes: readonly Box[]): Box[] {
  const out: Box[] = [];
  for (const b of boxes) {
    let cur = { ...b };
    for (let i = 0; i < out.length; i++) {
      const o = out[i];
      if (!o || !overlaps(cur, o)) continue;
      cur = { x0: Math.min(cur.x0, o.x0), y0: Math.min(cur.y0, o.y0), x1: Math.max(cur.x1, o.x1), y1: Math.max(cur.y1, o.y1) };
      out.splice(i, 1);
      i = -1; // the bigger one may touch what the smaller did not
    }
    out.push(cur);
  }
  return out;
}

/** A window cut with scissors: a box with its corners taken off, none of the cuts quite straight. */
function cut(b: Box): string {
  const c = Math.min(16, (b.x1 - b.x0) / 4, (b.y1 - b.y0) / 4);
  const j = (): number => pen.range(-2.5, 2.5);
  const p: [number, number][] = [
    [b.x0 + c, b.y0], [b.x1 - c, b.y0], [b.x1, b.y0 + c], [b.x1, b.y1 - c], [b.x1 - c, b.y1], [b.x0 + c, b.y1], [b.x0, b.y1 - c], [b.x0, b.y0 + c],
  ];
  return `M${p.map(([x, y]) => `${n2(x + j())} ${n2(y + j())}`).join('L')}Z`;
}

const HAND = 'M0 0C-3 -1 -5 2 -4 5L3 24L-3 21C-7 19 -10 23 -7 26L6 39C9 42 13 43 17 42L27 38C31 36 32 33 31 29L26 14C25 10 20 10 19 14C18 10 13 10 13 14C12 11 8 11 8 14L4 3C3 1 2 0 0 0Z';

export function createLessons(root: HTMLElement, fx: () => SVGGElement, deps: LessonDeps): Lessons {
  const wrap = h('div', 'lesson hidden');
  const svg = el('svg', { 'aria-hidden': 'true' });
  // one set of nodes, moved while the view settles: what is being drawn in is not started again
  // (one shape with holes, not a mask: a full-screen mask laid anew at every breath of a bubble flashed on phones)
  const veil = el('path', { class: 'ls-veil', 'fill-rule': 'evenodd' });
  const rim = el('path', { class: 'ls-rim' });
  const block = el('path', { class: 'ls-block', 'fill-rule': 'evenodd' });
  const under = el('path', { class: 'ls-link under', pathLength: 1 });
  const over = el('path', { class: 'ls-link over', pathLength: 1 });
  const ring = el('path', { class: 'ls-ring' });
  const slip = h('div', 'ls-slip');
  const text = h('p', 'ls-text');
  const todo = h('span', 'ls-do');
  const skip = h('button', 'ls-skip', t('lesson.skip'));
  skip.type = 'button';
  const foot = h('div', 'ls-foot');
  foot.append(todo, skip);
  const title = h('div', 'ls-head', t('lesson.head'));
  slip.append(title, text, foot);
  wrap.append(svg, slip);
  root.append(wrap);

  let granted: 1 | 2 | null = null;
  let now: { step: 'claim' | 'dodge' | 'grant'; foe: number; pad: HTMLElement; key: string; drawn: number[] } | null = null;
  let origin: Vec | null = null;
  let stood = 0;
  let heard = 0;
  let hand: SVGGElement | null = null;
  let tapping = 0;
  let page: object | null = null;
  let hidden = 0;

  const boxOf = (n: Element, by = 0): Box => {
    const r = n.getBoundingClientRect();
    return inflate({ x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }, by);
  };
  /** A box of the page as it lies on the screen, grown by `by` css px. */
  const onScreen = (b: Box, by = 0): Box => {
    const [p, q] = [deps.toScreen(b.x0, b.y0), deps.toScreen(b.x1, b.y1)];
    return inflate({ x0: p.x, y0: p.y, x1: q.x, y1: q.y }, by);
  };
  const figure = (e: { x: number; y: number; r: number }): Box => onScreen({ x0: e.x - e.r * 2 - 6, y0: e.y - e.r * 3.1 - 8, x1: e.x + e.r * 2 + 6, y1: e.y + e.r * 1.9 + 8 });

  const show = (free: boolean): void => {
    wrap.classList.remove('hidden', 'grant', ...Object.values(ARG_CLASS));
    wrap.classList.toggle('free', free);
    document.documentElement.dataset['lesson'] = free ? 'free' : 'held'; // the slip of footnotes makes room (lesson.css)
  };
  const hide = (): void => {
    delete document.documentElement.dataset['lesson'];
    wrap.classList.add('hidden');
    svg.replaceChildren();
  };
  const dropHand = (): void => {
    hand?.remove();
    hand = null;
    if (!now) hide();
  };
  const close = (): void => {
    now = null;
    hide();
  };

  const bubbleOf = (e: Enemy): SVGGElement | null => document.querySelector<SVGGElement>(`#world [data-id="${e.id}"] .bubble:not(.bubble-off)`);
  /** Whether a figure (and what it says) stands in the open: whole on the screen and out from under the form, so its window shows it. */
  const inSight = (e: Enemy, says = false): boolean => {
    const bubble = says ? bubbleOf(e) : null;
    const said = bubble ? pageBox(bubble) : null;
    if (says && !said) return false;
    const hud = document.querySelector('.hud');
    const form = hud ? boxOf(hud) : null;
    return [figure(e), ...(said ? [onScreen(said)] : [])].every((b) => b.x0 > 0 && b.x1 < window.innerWidth && b.y0 > 0 && b.y1 < window.innerHeight && !(form && overlaps(b, form)));
  };

  /** The sheet, its windows, the line between the two signs and the slip: laid again only when something moved. */
  function lay(s: RunState): void {
    const foe = now ? s.enemies.find((e) => e.id === now?.foe) : undefined;
    if (!now || (!foe && now.step !== 'grant')) return;
    const bubble = foe ? bubbleOf(foe) : null;
    const badge = bubble?.querySelector<SVGGraphicsElement>('.arg-disc');
    const signs = badge ? pageBox(badge) : null;
    const says = bubble ? pageBox(bubble) : null;
    // the pad beats while it can answer: its middle stays, so the box is taken from there and from the size it is laid out at
    const pr = now.pad.getBoundingClientRect();
    const [mx, my] = [(pr.left + pr.right) / 2, (pr.top + pr.bottom) / 2];
    const [hw, hh] = [now.pad.offsetWidth / 2, now.pad.offsetHeight / 2];
    const pad: Box = { x0: mx - hw, y0: my - hh, x1: mx + hw, y1: my + hh };
    const p0b = figure(s.player);
    const a0 = foe ? figure(foe) : p0b;
    // a blow is one picture: the two of them and the red patch between
    const holes = now.step === 'grant' ? [p0b] : now.step === 'dodge' ? [inflate({ x0: Math.min(a0.x0, p0b.x0), y0: Math.min(a0.y0, p0b.y0), x1: Math.max(a0.x1, p0b.x1), y1: Math.max(a0.y1, p0b.y1) }, 24)] : [a0, p0b, ...(says ? [onScreen(says, 8)] : [])];
    const edges = [...holes, pad].flatMap((b) => [b.x0, b.y0, b.x1, b.y1]);
    const was = now.drawn;
    if (was.length === edges.length && edges.every((v, i) => Math.abs(v - (was[i] ?? 0)) < 9)) return; // a bubble breathes: the windows do not follow it
    now.drawn = edges;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const cx = (pad.x0 + pad.x1) / 2;
    const cy = (pad.y0 + pad.y1) / 2;
    const r = Math.max(pad.x1 - pad.x0, pad.y1 - pad.y0) / 2 + 14;
    const disc: Box = { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r };
    const windows = joinWindows(holes);
    const alone = !windows.some((b) => overlaps(b, disc)); // a figure under the pad: the two share a window
    const cuts = (alone ? [...windows.map(cut), wobblyCircle(pen, cx, cy, r, 12, 0.03)] : joinWindows([...holes, disc]).map(cut)).join('');
    const a = signs ? onScreen(signs) : holes[0];
    const from = a ? { x: (a.x0 + a.x1) / 2, y: (a.y0 + a.y1) / 2 } : { x: cx, y: cy };
    const sign = now.step === 'claim' ? now.pad.querySelector('.pad-sign') : null;
    const b = sign ? boxOf(sign) : pad;
    const to = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 };
    // the line goes up from the sign, over what is said, and down on the pad from above, as a hand would draw it
    const top = Math.max(6, Math.min(...holes.map((k) => k.y0), from.y) - 34);
    const line = `M${n2(from.x)} ${n2(from.y - 15)}C${n2(from.x + 12)} ${n2(top)} ${n2(to.x - 6)} ${n2(Math.min(top, to.y - 120))} ${n2(to.x)} ${n2(to.y - 17)}`;
    veil.setAttribute('d', `M0 0H${W}V${H}H0Z${cuts}`);
    rim.setAttribute('d', cuts);
    // everything but the pad is out of reach while the world waits
    block.setAttribute('d', `M0 0H${W}V${H}H0ZM${n2(cx - r)} ${n2(cy)}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0Z`);
    for (const n of [under, over]) n.setAttribute('d', now.step === 'claim' ? line : '');
    ring.setAttribute('d', wobblyCircle(pen, cx, cy, r + 9, 12, 0.03));
    const size = { w: slip.offsetWidth, h: slip.offsetHeight };
    const at = slipSpot(size.w, size.h, { w: W, h: H }, [...holes, { x0: cx - r, y0: cy - r, x1: cx + r, y1: cy + r }]);
    slip.style.left = `${n2(at.x)}px`;
    slip.style.top = `${n2(at.y)}px`;
  }

  /** The new pad is shown to its owner. The press on it, or the word on the slip, lets the world go. */
  function present(s: RunState, slot: 1 | 2): void {
    const pad = document.querySelector<HTMLElement>(`.pad.s${slot + 1}`);
    if (!pad || pad.offsetWidth === 0) return; // not on the desk yet: the next frame
    granted = null;
    dropHand();
    svg.replaceChildren(veil, rim, block, ring);
    now = { step: 'grant', foe: -1, pad, key: slot === 1 ? 'KeyW' : 'KeyE', drawn: [] };
    const def = skillAt(heroDef(s.player.heroId), s.hero.pads[slot]);
    title.textContent = t('lesson.grantHead');
    text.textContent = t(`lesson.grant${slot}`, { name: t(def.nameKey), desc: t(def.descKey) });
    todo.textContent = t('lesson.grantDo');
    skip.textContent = t('lesson.grantOk');
    show(false);
    wrap.classList.add('grant', ARG_CLASS[padType(s, slot)]);
    lay(s);
  }

  function open(s: RunState, step: 'claim' | 'dodge', foe: Enemy, pad: HTMLElement, key: string, label: string): void {
    dropHand();
    const desk = deps.desk();
    svg.replaceChildren(veil, rim, block, under, over, ring);
    now = { step, foe: foe.id, pad, key, drawn: [] };
    title.textContent = t('lesson.head');
    skip.textContent = t('lesson.skip');
    text.textContent = t(`lesson.${step}`);
    todo.textContent = t(`lesson.${step}Do${desk ? 'Desk' : ''}`, { key: label });
    show(false);
    if (foe.claim && step === 'claim') wrap.classList.add(ARG_CLASS[foe.claim.type]);
    lay(s);
  }

  const learn = (): void => {
    if (!now) return;
    const { step } = now;
    close();
    if (step !== 'grant') deps.learnt(step);
  };
  skip.addEventListener('click', () => {
    if (now?.step === 'grant') return close(); // what was handed over is not a lesson to be refused
    close();
    for (const step of LESSON_STEPS) if (deps.due(step)) deps.learnt(step);
  });
  // the press on the pad itself lets the world go; the pad then answers as it always does
  window.addEventListener('pointerdown', (e) => {
    if (now && e.target instanceof Node && now.pad.contains(e.target)) learn();
  }, true);
  window.addEventListener('keydown', (e) => {
    if (!now) return;
    if (e.code === now.key) {
      learn();
      return;
    }
    if (e.code === 'Escape' || (now.step === 'grant' && e.code === 'Enter')) skip.click();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  /** The hand on the ground, a step ahead on the way out. */
  function point(s: RunState): void {
    const exit = s.page.exit;
    const p = s.player;
    const at = exit ? alongRoute(p, routeTo(s.page, p, exit, p.r), 135) : { x: p.x, y: p.y - 135 };
    hand = el('g', { class: 'ls-ground', transform: `translate(${n2(at.x)} ${n2(at.y)})` }, [
      el('ellipse', { rx: 34, ry: 15, fill: 'none', stroke: 'var(--sheet)', 'stroke-width': 9 }),
      el('ellipse', { rx: 34, ry: 15, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 3.5, 'stroke-dasharray': '9 6' }),
      el('g', { class: 'ls-hand' }, [
        el('path', { d: HAND, fill: 'var(--sheet)', stroke: 'var(--sheet)', 'stroke-width': 9, 'stroke-linejoin': 'round' }),
        el('path', { d: HAND, fill: 'var(--sheet)', stroke: 'var(--ink)', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
      ]),
    ]);
    fx().append(hand);
    text.textContent = t(deps.desk() ? 'lesson.walkDesk' : deps.steering() === 'joystick' ? 'lesson.walkStick' : 'lesson.walk');
    show(true);
    slip.style.left = '14px';
    slip.style.top = `${window.innerHeight - slip.offsetHeight - 14}px`;
  }

  return {
    grant(slot) {
      granted = slot;
    },
    get holding() {
      return now !== null;
    },
    frame(dt) {
      const s = deps.getState();
      if (!s || !deps.live() || s.phase !== 'run' || s.status !== 'running' || s.modal || s.turning) {
        if (now?.step === 'grant') granted = now.pad.classList.contains('s2') ? 1 : 2;
        if (now) close(); // a sheet came over it (the phone was put away): it is taught again later
        if (hand) dropHand();
        heard = 0;
        return;
      }
      if (now) {
        lay(s);
        return;
      }
      if (granted !== null) {
        present(s, granted);
        return;
      }
      if (page !== s) {
        page = s;
        origin = { x: s.player.x, y: s.player.y };
        stood = 0;
      }
      if (deps.due('walk') && origin) {
        stood += dt;
        if (Math.hypot(s.player.x - origin.x, s.player.y - origin.y) >= WALK_DIST) {
          deps.learnt('walk');
          dropHand();
        } else if (stood >= WALK_AFTER_S && !hand) point(s);
        if (hand) {
          // the hand taps; moved here and not by a style sheet, whose animation would lift it onto a layer of its own
          tapping = (tapping + dt) % 1.2;
          const up = Math.max(0, Math.sin((tapping / 0.72) * Math.PI)) * (tapping < 0.72 ? 1 : 0);
          hand.querySelector('.ls-hand')?.setAttribute('transform', `translate(${n2(-3 * up)} ${n2(-9 * up)})`);
        }
      }
      if (deps.due('claim')) {
        for (const slot of [0, 1, 2] as const) {
          const foe = ripostable(s, slot, padType(s, slot));
          const pad = document.querySelector<HTMLElement>(`.pad.s${slot + 1}`);
          if (!foe || !pad || pad.classList.contains('cooling') || !pad.classList.contains('can') || !bubbleShown(foe) || !inSight(foe, true)) continue;
          heard += dt;
          if (heard >= CLAIM_AFTER_S) open(s, 'claim', foe, pad, ['KeyQ', 'KeyW', 'KeyE'][slot] ?? '', ['Q', 'W', 'E'][slot] ?? '');
          return;
        }
        heard = 0;
        return;
      }
      if (deps.due('dodge') && s.player.dodge) {
        deps.learnt('dodge'); // found unprompted
        return;
      }
      if (deps.due('dodge') && dodgeLeft(s) === 0 && replyBox() === null) {
        const raised = s.enemies.filter((e) => e.windup !== undefined && e.windup < DODGE_WINDUP && Math.hypot(e.x - s.player.x, e.y - s.player.y) < DODGE_NEAR && inSight(e));
        if (raised.length > 0) hidden += dt;
        const foe = raised.find((e) => patchShows(e, s.player)) ?? (hidden > HIDDEN_S ? raised[0] : undefined);
        const pad = document.querySelector<HTMLElement>('.pad.dodge');
        if (foe && pad) open(s, 'dodge', foe, pad, 'Space', '');
      }
    },
  };
}
