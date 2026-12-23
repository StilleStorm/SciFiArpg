/**
 * The people of the base (DESIGN 4.1): cut-paper applicants who queue for a sign that says there is a queue, and two who walk the road.
 * Scenery only: they own no state of the run, block nobody and stand still while no base is on the page.
 */
import { createRng, type Rng } from '../core/rng';
import { t } from '../i18n';
import { ROAD } from '../world/base';
import { readableUnits } from './camera';
import { el, n2, wobblyLine } from './svg';

const COATS = ['#7fa39a', '#b58a9c', '#c7a26a', '#8c94b8', '#a7a27c', '#b98468'] as const;
const SKINS = ['#f0c9a8', '#d9a47c', '#a97a58', '#c9d3c2'] as const;
const LINES = { front: 6, near: 5, stroll: 5 } as const;
/** The queue: where its sign stands, how far apart people stand, how fast they walk (units/s). */
const SIGN = { x: 604, y: 536 };
const GAP = 38;
const PACE = 34;
const WAIT_S = [5.5, 9] as const;
const SAY_S = 3.6;
const NEAR_R = 64;

interface Person {
  g: SVGGElement;
  body: SVGGElement;
  legs: [SVGPathElement, SVGPathElement];
  x: number;
  y: number;
  to: { x: number; y: number }[];
  face: number;
  step: number;
  tall: number;
}

/** One of the people, feet at (0, 0), facing right. */
function drawPerson(rng: Rng): Pick<Person, 'g' | 'body' | 'legs' | 'tall'> {
  const w = rng.range(9, 14);
  const h = rng.range(20, 29);
  const hip = -11;
  const top = hip - h;
  const r = rng.range(6.5, 8.5);
  const hy = top - r + 1;
  const ink = 'stroke: var(--ink)';
  const coat = `M${n2(-w * 0.62)} ${top}H${n2(w * 0.62)}L${n2(w)} ${hip + 3}H${n2(-w)}Z`;
  const hats = [
    `M${n2(-r - 4)} ${n2(hy - r * 0.45)}H${n2(r + 4)}M${n2(-r * 0.8)} ${n2(hy - r * 0.5)}V${n2(hy - r - 6)}H${n2(r * 0.8)}V${n2(hy - r * 0.5)}Z`,
    `M${n2(-r - 1)} ${n2(hy - 1)}A${n2(r + 1)} ${n2(r + 1)} 0 0 1 ${n2(r + 1)} ${n2(hy - 1)}Z`,
    `M${n2(-r)} ${n2(hy - r * 0.4)}L0 ${n2(hy - r - 9)}L${n2(r)} ${n2(hy - r * 0.4)}Z`,
  ];
  const hat = rng.int(0, hats.length);
  const shapes = hat < hats.length ? [coat, hats[hat] ?? ''] : [coat];
  const rim = el('g', { style: 'fill: var(--sheet); stroke: var(--sheet)', 'stroke-width': 8 }, [...shapes.map((d) => el('path', { d })), el('circle', { cx: 0, cy: n2(hy), r: n2(r) })]);
  const legs: [SVGPathElement, SVGPathElement] = [el('path', { d: `M-4 ${hip}V0H1`, style: ink, 'stroke-width': 3 }), el('path', { d: `M4 ${hip}V0H9`, style: ink, 'stroke-width': 3 })];
  const body = el('g', {}, [
    rim,
    el('path', { d: coat, style: `${ink}; fill: ${rng.pick(COATS)}`, 'stroke-width': 2.4 }),
    el('path', { d: `M${n2(w * 0.1)} ${n2(top + 6)}L${n2(w * 0.7)} ${n2(top + h * 0.55)}L${n2(w + 4)} ${n2(top + h * 0.42)}`, style: `${ink}; fill: none`, 'stroke-width': 2.4 }),
    el('path', { d: `M${n2(w + 1)} ${n2(top + h * 0.5)}V${n2(top + h * 0.5 - 13)}H${n2(w + 10)}V${n2(top + h * 0.5)}Z`, style: `${ink}; fill: var(--sheet)`, 'stroke-width': 1.6 }),
    el('circle', { cx: 0, cy: n2(hy), r: n2(r), style: `${ink}; fill: ${rng.pick(SKINS)}`, 'stroke-width': 2.4 }),
    el('circle', { cx: n2(r * 0.45), cy: n2(hy - 0.5), r: 1.3, style: 'fill: var(--ink); stroke: none' }),
    el('path', { d: `M${n2(r * 0.95)} ${n2(hy + 0.5)}l3 2l-3 1.4`, style: `${ink}; fill: none`, 'stroke-width': 1.8 }),
  ]);
  if (hat < hats.length) body.append(el('path', { d: hats[hat] ?? '', style: `${ink}; fill: ${rng.pick(COATS)}`, 'stroke-width': 2.4 }));
  const shade = el('ellipse', { cx: 1, cy: 1, rx: n2(w + 5), ry: 4.5, style: 'fill: var(--shade); stroke: none' });
  return { g: el('g', { class: 'person' }, [shade, ...legs, body]), body, legs, tall: -hy + r + 8 };
}

/** The sign the queue leads to. */
function drawSign(): SVGGElement {
  const word = t('screens.base.queue.sign');
  const w = word.length * 8 + 18;
  return el('g', { transform: `translate(${SIGN.x} ${SIGN.y}) rotate(-2)` }, [
    el('path', { d: 'M0 0V-36', style: 'stroke: var(--ink)', 'stroke-width': 4 }),
    el('rect', { x: n2(-w / 2), y: -58, width: n2(w), height: 24, style: 'fill: var(--sheet); stroke: var(--ink)', 'stroke-width': 2.6 }),
    el('text', { x: 0, y: -41, 'text-anchor': 'middle', 'font-size': 13, style: 'fill: var(--ink); stroke: none; font-family: var(--mono); font-weight: 700' }, [word]),
  ]);
}

export interface Townsfolk {
  readonly g: SVGGElement;
  /** What they say, for a layer above the figures. */
  readonly words: SVGGElement;
  /** Every rendered frame, with where the hero stands. */
  frame(now: number, hero: { x: number; y: number }): void;
}

export function createTownsfolk(seed: number): Townsfolk {
  const rng = createRng(seed).fork('townsfolk');
  const g = el('g', { class: 'townsfolk' });
  const people = el('g', {});
  g.append(drawSign(), people);
  const words = el('g', {});
  const place = (i: number): { x: number; y: number } => ({ x: SIGN.x + 44 + i * GAP, y: SIGN.y });
  const make = (x: number, y: number): Person => {
    const p: Person = { ...drawPerson(rng), x, y, to: [], face: -1, step: rng.range(0, 6) };
    people.append(p.g);
    return p;
  };
  const queue = [0, 1, 2, 3].map((i) => make(place(i).x, place(i).y));
  const road = [make(330, ROAD.y0 + 50), make(900, ROAD.y1 + 8)];
  let last = -1;
  let next = 3;
  let bubble: { g: SVGGElement; who: Person; until: number } | null = null;
  let quiet = 0;
  let near: Person | null = null;

  const say = (who: Person, pool: keyof typeof LINES, now: number): void => {
    bubble?.g.remove();
    const text = t(`screens.base.queue.${pool}.${rng.int(0, LINES[pool] - 1)}`);
    const size = readableUnits(16, 14);
    const w = text.length * size * 0.42 + 20;
    const h = size * 1.5;
    const b = el('g', { class: 'person-says' }, [
      el('path', { d: `${wobblyLine(rng, -w / 2, -h, w / 2, -h, 3, 0.8)}L${n2(w / 2)} 0H6L0 9L-5 0H${n2(-w / 2)}Z`, style: 'fill: var(--sheet); stroke: var(--ink)', 'stroke-width': 2.2 }),
      el('text', { x: 0, y: n2(-h * 0.32), 'text-anchor': 'middle', 'font-size': n2(size), style: 'fill: var(--ink); stroke: none; font-family: var(--serif); font-style: italic' }, [text]),
    ]);
    words.append(b);
    bubble = { g: b, who, until: now + SAY_S };
    quiet = now + SAY_S + 3;
  };

  const walk = (p: Person, dt: number): void => {
    const goal = p.to[0];
    if (goal) {
      const dx = goal.x - p.x;
      const dy = goal.y - p.y;
      const d = Math.hypot(dx, dy);
      const go = PACE * dt;
      if (d <= go) {
        p.x = goal.x;
        p.y = goal.y;
        p.to.shift();
      } else {
        p.x += (dx / d) * go;
        p.y += (dy / d) * go;
      }
      if (Math.abs(dx) > 1) p.face = dx > 0 ? 1 : -1;
      p.step += dt * 9;
    }
    const s = goal ? Math.sin(p.step) : 0;
    p.legs[0].setAttribute('transform', `rotate(${n2(s * 24)} -4 -11)`);
    p.legs[1].setAttribute('transform', `rotate(${n2(-s * 24)} 4 -11)`);
    p.body.setAttribute('transform', `translate(0 ${n2(-Math.abs(s) * 2.4)}) rotate(${n2(s * 3)})`);
    p.g.setAttribute('transform', `translate(${n2(p.x)} ${n2(p.y)}) scale(${p.face} 1)`);
  };

  return {
    g,
    words,
    frame(now, hero) {
      const dt = last < 0 ? 0 : Math.min(0.1, now - last);
      last = now;
      if (now > next && queue.every((p) => p.to.length === 0)) {
        // the first has read the sign: round the others and to the end, everyone a place on
        next = now + rng.range(WAIT_S[0], WAIT_S[1]);
        const first = queue.shift();
        if (first) {
          const end = place(queue.length);
          first.to = [{ x: first.x, y: SIGN.y + 24 }, { x: end.x + GAP, y: SIGN.y + 24 }, end];
          queue.forEach((p, i) => (p.to = [place(i)]));
          queue.push(first);
          if (now > quiet) say(first, 'front', now);
        }
      }
      for (const [i, p] of road.entries()) {
        if (p.to.length === 0) p.to = [{ x: p.x > 600 ? 210 : 1000, y: i === 0 ? ROAD.y0 + 50 : ROAD.y1 + 8 }];
      }
      for (const p of [...queue, ...road]) walk(p, dt);
      const beside = [...queue, ...road].find((p) => Math.hypot(p.x - hero.x, p.y - hero.y) < NEAR_R) ?? null;
      if (beside && beside !== near && (!bubble || now > bubble.until - 1.5)) say(beside, road.includes(beside) ? 'stroll' : 'near', now);
      near = beside;
      if (bubble) {
        if (now > bubble.until) {
          bubble.g.remove();
          bubble = null;
        } else {
          // over the speaker, the sign and the hero, whoever stands highest
          const who = bubble.who;
          const foot = queue.includes(who) ? SIGN.y : who.y;
          const y = Math.min(foot - 70, Math.abs(hero.x - who.x) < 130 && Math.abs(hero.y - who.y) < 110 ? hero.y - 72 : foot);
          bubble.g.setAttribute('transform', `translate(${n2(who.x)} ${n2(y)})`);
        }
      }
    },
  };
}
