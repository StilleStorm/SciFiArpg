/**
 * The skills on the page: `skill:fx`, `skill:cast`, `ultimate:cast` and the blows they deal become cut paper played in held poses
 * (render/castFx.ts draws, render/cutPaper.ts plays). Also the things a skill leaves lying: the zone builder and the moon.
 */
import type { DamageType } from '../combat/damage';
import { createRng } from '../core/rng';
import type { Bus, GameEvents } from '../core/events';
import type { Summon, Zone } from '../entities/types';
import { trackedRun } from '../heroes/aim';
import { castSource } from '../heroes/castSource';
import { heroDef, skillAt, type SkillIndex } from '../heroes/defs';
import { padOf } from '../heroes/loadout';
import { HEROES, heroById, HERO_IDS } from '../heroes/registry';
import { padType } from '../heroes/skills';
import { ultimateType } from '../heroes/ultimate';
import { t } from '../i18n';
import type { RunState } from '../world/run';
import { ANY_ULT, burst, burstBehind, CAPSULE, drops, KIND_DRAW, sealRing, SKILL_DRAW, ULT_DRAW, type CastArgs, type FxKind, type SkillDraw } from './castFx';
import { arcs, cut, disc, hostOf, layPaper, moveSign, pen, playPoses, put, type Host, type Piece, type Pose, type Pt, type Spot } from './cutPaper';
import { ARG_CLASS, ARG_SIGN } from './palette';
import { blobPoints, el, n2, smoothClosed } from './svg';
import { tween } from './tween';
import type { Builder } from './view';

/** Cast drawings on the page at once, at most: when every skill fires together the page is not buried (the newest are drawn, the oldest erased early). */
export const MAX_CASTS = 6;
/** Pure: how many of the drawings alive must go for one more to fit under `max`. */
export function castOverflow(alive: number, max: number = MAX_CASTS): number {
  return Math.max(0, alive + 1 - max);
}
/** Blows drawn as one burst, at most. */
const BURST_MAX = 8;

type Struck = { x: number; y: number; r: number };
type FxEvent = GameEvents['skill:fx'];

/** The argument each skill was last cast in, by `SkillDef.id`: what it leaves lying keeps that colour. */
const lastTone = new Map<string, DamageType>();
/** The skill whose cast a later `skill:fx` of this kind belongs to (the reading that goes on, the capsule that lands). */
const KIND_SKILL: Partial<Record<FxKind, string>> = { section: 'osobowosc', capsule: 'start', steam: 'program90', puddle: 'odpompowanie' };
function toneOf(skill: string): DamageType {
  const known = lastTone.get(skill);
  if (known) return known;
  for (const h of HEROES) for (const sk of h.skills) if (sk.id === skill) return sk.type;
  return 'mechaniczny';
}
/** The type skill `i` argues in from the pad it sits on now. */
function typeOfSkill(s: RunState, i: SkillIndex): DamageType {
  const slot = padOf(s, i);
  return slot === null ? skillAt(heroDef(s.player.heroId), i).type : padType(s, slot);
}

/** Where a cast without a `skill:fx` of its own put something down: the thing is found in the run, newer than `since`. */
const PLACES: Readonly<Record<string, (s: RunState, since: number) => Struck[]>> = {
  prosze: (s, since) =>
    s.zones
      .filter((z) => z.variant === 'hourglass' && z.id > since)
      .map((z) => {
        const e = s.enemies.find((x) => x.id === z.follow);
        return e ? { x: e.x, y: e.y - 4, r: e.r } : { x: z.x, y: z.y + 36, r: 18 };
      }),
  numer: (s) => (s.hero.numer ? [{ x: s.hero.numer.x, y: s.hero.numer.y - 4, r: 18 }] : []),
  przybycie: (s, since) => s.summons.filter((m) => m.variant === 'copy' && m.id > since).map((m) => ({ x: m.x, y: m.y, r: m.r })),
  teren: (s, since) => s.zones.filter((z) => z.variant === 'teren' && z.id > since),
  legenda: (s, since) => s.zones.filter((z) => z.variant === 'legenda' && z.id > since),
};

/** Rozlaczenie: the word on a slip of paper beside the one cut off, struck out a moment later by the editor's pen (the red one). */
function struckWord(layer: SVGGElement, word: string, x: number, y: number): void {
  const w = word.length * 3.6 + 9;
  const g = el('g', { transform: `translate(${n2(x)} ${n2(y)}) rotate(-5)` }, [
    layPaper([['sheet', cut([[-w, -11], [w - 3, -12], [w, 9], [-w + 3, 10]])]], ''),
    el('text', { class: 't-note', x: 0, y: 4, 'font-size': 14, 'text-anchor': 'middle' }, [word]),
  ]);
  layer.prepend(g);
  tween(1, () => undefined, {
    delay: 140,
    done: () => {
      const line = el('path', { d: `M${n2(-w + 4)} 2L${n2(w - 5)} -3`, 'stroke-width': 2.6 });
      line.style.stroke = 'var(--accent)';
      g.append(line);
    },
  });
  tween(1, () => undefined, { delay: 950, done: () => g.remove() });
}

/** Listen for the casts and the blows and draw them. */
export function bindHeroFx(bus: Bus, layer: SVGGElement): void {
  const live: (() => void)[] = [];
  let host: Host | null = null;
  const play = (poses: readonly Pose[], at: Spot | (() => Spot), type: DamageType, delay = 0): void => {
    host ??= hostOf(layer);
    for (let n = castOverflow(live.length); n > 0; n--) live.shift()?.();
    const stop = playPoses(host, poses, at, ARG_CLASS[type], {
      delay,
      done: () => {
        const i = live.indexOf(stop);
        if (i >= 0) live.splice(i, 1);
      },
    });
    live.push(stop);
  };
  const sweep = (): void => {
    for (const stop of live.splice(0)) stop();
    struck.length = 0;
    wet.length = 0;
  };

  /** Draw a skill's own idea at a spot; one that keeps to the hero asks for him at every pose. */
  const own = (d: SkillDraw, a: CastArgs, at: Spot): void => {
    const s = d.follow ? trackedRun() : null;
    const from = s ? { x: s.player.x, y: s.player.y } : null;
    play(d.draw(a), s && from ? () => ({ ...at, x: at.x + s.player.x - from.x, y: at.y + s.player.y - from.y }) : at, a.type);
  };
  const span = (e: FxEvent): { a: number; len: number } => ({ a: Math.atan2(e.y2 - e.y, e.x2 - e.x), len: Math.hypot(e.x2 - e.x, e.y2 - e.y) });

  /** Casts drawn by their `skill:fx` already; the `skill:cast` that follows adds nothing. */
  const drawn = new Set<string>();
  /** The newest id seen at the last cast: what is newer was put down by this one. */
  let seen = 0;
  const newest = (s: RunState): number => Math.max(seen, ...s.zones.map((z) => z.id), ...s.summons.map((m) => m.id));

  bus.on('skill:fx', (e) => {
    const src = castSource();
    const id = src?.id || (KIND_SKILL[e.kind] ?? '');
    const type = src?.type ?? toneOf(id);
    if (e.kind === 'wet') {
      wet.push({ x: e.x, y: e.y, r: e.r });
      flushSoon(type);
      return;
    }
    const { a, len } = span(e);
    if (e.kind === 'cut') struckWord(layer, t('heroes.konsultant.cut'), e.x2 - Math.cos(a) * 24, e.y2 - 44);
    const mine = src ? (SKILL_DRAW[src.id] ?? ULT_DRAW[src.id]) : undefined;
    const args: CastArgs = { r: e.r, len, type };
    if (mine && (mine.on === undefined || mine.on === e.kind)) {
      drawn.add(src?.id ?? '');
      own(mine, args, mine.lie === 'aim' ? { x: e.x, y: e.y, a } : { x: e.x, y: e.y });
      return;
    }
    play(KIND_DRAW[e.kind](args), len > 1 ? { x: e.x, y: e.y, a } : { x: e.x, y: e.y }, type);
  });

  bus.on('skill:cast', (e) => {
    const s = trackedRun();
    if (!s) return;
    const def = skillAt(heroDef(s.player.heroId), e.skill);
    const type = e.free ? def.type : padType(s, e.slot);
    lastTone.set(def.id, type);
    const d = SKILL_DRAW[def.id];
    const since = seen;
    seen = newest(s);
    if (drawn.delete(def.id) || !d) return;
    const p = s.player;
    if (d.lie === 'aim' && e.aim) own(d, { r: 0, len: Math.hypot(e.aim.x - p.x, e.aim.y - p.y), type }, { x: p.x, y: p.y, a: Math.atan2(e.aim.dy, e.aim.dx) });
    else if (d.lie === 'hero') own(d, { r: p.r * 3, len: 0, type }, { x: p.x, y: p.y });
    else for (const at of PLACES[def.id]?.(s, since) ?? []) own(d, { r: at.r, len: 0, type }, { x: at.x, y: at.y });
  });

  bus.on('ultimate:cast', (e) => {
    const s = trackedRun();
    const u = s?.hero.ult?.active.find((x) => x.id === e.ultimateId);
    const type = (s && u && ultimateType(s, u)) || 'mechaniczny';
    if (drawn.delete(e.ultimateId)) return;
    const d = ULT_DRAW[e.ultimateId] ?? ANY_ULT;
    own(d, { r: u?.r ?? 200, len: 0, type }, { x: u?.x ?? e.x, y: u?.y ?? e.y });
  });

  // the blows of one moment are one drawing: every struck enemy adds its star to the same three pieces of paper
  const struck: Struck[] = [];
  const wet: Struck[] = [];
  /** Enemies an answer has just refuted: the answer draws the bigger burst itself (render/dispute.ts). */
  const answered = new Set<number>();
  let blowType: DamageType = 'mechaniczny';
  let waiting = false;
  /** The blows come from an ultimate that has been running for a while. */
  let lasting = false;
  const flushSoon = (type: DamageType): void => {
    blowType = type;
    if (waiting) return;
    waiting = true;
    // on the next rendered frame, when every blow of this cast has been counted
    tween(1, () => undefined, {
      done: () => {
        waiting = false;
        answered.clear();
        const [first] = struck;
        if (first) {
          const at = struck.map((h) => ({ x: h.x - first.x, y: h.y - first.y, r: h.r }));
          play(lasting ? burstBehind(at) : burst(at, blowType, false), { x: first.x, y: first.y }, blowType, 30);
        }
        const [damp] = wet;
        if (damp && !first) play(drops(wet.map((h) => ({ x: h.x - damp.x, y: h.y - damp.y, r: h.r }))), { x: damp.x, y: damp.y }, blowType, 30);
        struck.length = 0;
        wet.length = 0;
      },
    });
  };
  bus.on('dispute:answer', (e) => void answered.add(e.id));
  bus.on('enemy:hit', (e) => {
    const src = castSource();
    if (e.skill === undefined && !src) return;
    if (answered.has(e.id)) {
      flushSoon(blowType);
      return;
    }
    if (struck.length >= BURST_MAX) return;
    const s = trackedRun();
    const r = s?.enemies.find((x) => x.id === e.id)?.r ?? 18;
    struck.push({ x: e.x, y: e.y - 6, r });
    lasting = src?.id === '';
    flushSoon(src?.type ?? (s && e.skill !== undefined ? typeOfSkill(s, e.skill as SkillIndex) : blowType));
  });

  bus.on('page:turn', sweep);
  bus.on('run:started', () => {
    sweep();
    seen = 0;
  });
}

// ---------- zones ----------

/** Strokes of a hero-drawn thing (heroes/figureKit.ts `zoneParts`, `summonParts`): "~" in front draws a stroke dotted. */
export function appendParts(g: SVGGElement, parts: readonly string[]): void {
  for (const d of parts) {
    const dotted = d.startsWith('~');
    const path = el('path', { d: dotted ? d.slice(1) : d });
    if (dotted) path.setAttribute('stroke-dasharray', '2 4');
    g.append(path);
  }
}

/** An hourglass about (0, 0), 34 tall. */
const GLASS: readonly Pt[] = [[-12, -17], [12, -17], [12, -13], [3, 0], [12, 13], [12, 17], [-12, 17], [-12, 13], [-3, 0], [-12, -13]];

/** Zones whose own cast plants or unfolds them: they lie there only from the moment it has, seconds after they were made. */
const SHOWN_AFTER_S: Readonly<Record<string, number>> = { wniosek: 0.22, legenda: 0.3, teren: 0.28 };

/** What a zone is cut from; null for the ones that are drawn another way. `t` is the argument it was cast in. */
function zonePaper(z: Zone, type: DamageType): readonly Piece[] | null {
  const r = z.r;
  switch (z.variant) {
    case 'hourglass':
      // beside the head of the one who waits, not behind it
      return [['arg', cut(put(GLASS, 27, 20, 0.12, 1.15))], ['sheet', cut(put([[-8, -13], [8, -13], [0, -3]], 27, 20, 0.12, 1.15)) + cut(put([[-9, 13], [9, 13], [0, 5]], 27, 20, 0.12, 1.15))]];
    case 'wniosek':
      return [
        ['arg', sealRing(r - 11, r, 18)],
        ['ink', cut([[-3, 4], [-3, -74], [3, -74], [3, 4]]) + cut([[-16, 3], [16, 3], [11, 11], [-11, 11]])],
        ['arg', cut([[3, -72], [32, -66], [64, -73], [52, -53], [64, -34], [32, -29], [3, -35]])],
        ['mark', moveSign(ARG_SIGN[type], 29, -51, 1.5)],
      ];
    case 'teren':
      // a white spot on the map: the piece that was here has been cut out, its edge turned back
      return [
        ['blank', cut(disc(r, 0, 0, 17))],
        ['arg', [0.4, 2.1, 3.9, 5.2].map((a) => flap(r, a, 0.36)).join('')],
        ['pen', moveSign(ARG_SIGN.egzystencjalny, 0, 0, 2)],
      ];
    default:
      return null;
  }
}
/** A piece of the rim at angle `a`, folded outward. */
function flap(r: number, a: number, w: number): string {
  const at = (q: number, rr: number): Pt => [Math.cos(q) * rr, Math.sin(q) * rr];
  return cut([at(a - w, r - 2), at(a - w * 0.5, r + 13), at(a + w * 0.4, r + 15), at(a + w, r - 2)]);
}

export const zoneBuilder: Builder<Zone> = {
  create(z) {
    const g = el('g', { class: `zone zone-${z.variant}` });
    const type = toneOf(z.variant === 'hourglass' ? 'prosze' : z.variant ?? '');
    const paper = zonePaper(z, type);
    if (z.variant && SHOWN_AFTER_S[z.variant] !== undefined) {
      g.dataset['total'] = String(z.ttl);
      g.setAttribute('display', 'none');
    }
    if (paper) {
      g.append(layPaper(paper, ARG_CLASS[type]));
      return g;
    }
    const drawn = HERO_IDS.map((id) => heroById(id).figure.zoneParts?.(z) ?? null).find((x) => x !== null);
    if (drawn) {
      appendParts(g, drawn);
      // the contact form is the point of the zone: the crowd it holds stands on it, so its lines are drawn over them (S19 look)
      if (z.variant === 'formularz') {
        g.dataset['over'] = '';
        g.setAttribute('stroke-width', '2.2');
      }
      return g;
    }
    if (z.variant === 'numer') return buildCaseNumber(g, z);
    if (z.variant === 'legenda') return buildLegend(g, z, type);
    if (z.variant === 'start') return buildLanding(g, z, type);
    const rng = createRng(z.id * 7919);
    const outline = smoothClosed(blobPoints(rng, 0, 0, z.r, 16, 0.05));
    g.append(
      el('path', { d: outline, fill: 'url(#hatch-wide)', stroke: 'none' }),
      el('path', { d: outline, 'stroke-dasharray': '7 6' }),
      el('path', { d: `M-5-4Q-5-9 0-9Q5-9 5-4Q5-1 0 1V3M0 7h.01` }),
    );
    return g;
  },
  patch(z, g) {
    if (z.variant === 'start') patchLanding(z, g);
    else if (z.variant && g.getAttribute('display') === 'none' && Number(g.dataset['total']) - z.ttl >= (SHOWN_AFTER_S[z.variant] ?? 0)) g.removeAttribute('display');
  },
  drawInMs: 0,
};

// ---------- the fourth and fifth skills' zones and the moon ----------

/**
 * Numer sprawy: a slip of paper above the figure with the number stamped on it (red, it is a stamp): Michroma at 13 px, a heavy double
 * frame, a few degrees crooked. The zone sits at the enemy's rim (heroes/system.ts), so the slip is raised another 26 units, clear of it.
 */
function buildCaseNumber(g: SVGGElement, z: Zone): SVGGElement {
  const label = String(z.number ?? z.follow ?? z.id);
  const size = 13;
  const w = label.length * (size * 1.06 + 1.5) + 16;
  const h = size + 14;
  const stamp = el('g', { transform: `translate(0 -26) rotate(${-3 - (z.id % 4)})` });
  stamp.append(layPaper([['sheet', cut([[-w / 2 - 7, -h / 2 - 5], [w / 2 + 6, -h / 2 - 6], [w / 2 + 7, h / 2 + 5], [-w / 2 - 6, h / 2 + 6]])]], ''));
  for (const [inset, sw] of [[0, 2.6], [3.4, 1.1]] as const) {
    const r = el('rect', { x: n2(-w / 2 + inset), y: n2(-h / 2 + inset), width: n2(w - inset * 2), height: n2(h - inset * 2) });
    r.style.stroke = 'var(--accent)';
    r.style.strokeWidth = String(sw);
    r.style.fill = 'none';
    stamp.append(r);
  }
  const text = el('text', { class: 't-stamp', x: 0, y: n2(size * 0.36), 'font-size': size, 'letter-spacing': 1.5 }, [label]);
  text.style.stroke = 'var(--accent)';
  text.style.strokeWidth = '0.5';
  stamp.append(text);
  g.append(stamp);
  return g;
}

/** Legenda: the edge of the area in cut pieces and the legend's box at its centre: a heading and three rows of swatch and rule. */
function buildLegend(g: SVGGElement, z: Zone, type: DamageType): SVGGElement {
  const w = 148;
  const h = 94;
  const row = (i: number): number => -h / 2 + 32 + i * 20;
  const swatch = (i: number): string => cut([[-w / 2 + 11, row(i)], [-w / 2 + 33, row(i) - 1], [-w / 2 + 34, row(i) + 12], [-w / 2 + 11, row(i) + 13]]);
  g.append(
    layPaper([['arg', arcs(z.r - 9, z.r, 14, 0.6, 0.1, 2)]], ARG_CLASS[type]),
    layPaper(
      [
        ['sheet', cut([[-w / 2, -h / 2], [w / 2 - 2, -h / 2 - 2], [w / 2, h / 2], [-w / 2 + 2, h / 2 - 2]])],
        ['arg', swatch(0) + cut([[-w / 2, -h / 2], [w / 2 - 2, -h / 2 - 2], [w / 2 - 2, -h / 2 + 22], [-w / 2, -h / 2 + 23]])],
        ['shade', swatch(1)],
        ['pen', `${swatch(2)}${[0, 1, 2].map((i) => `M${-w / 2 + 44} ${row(i) + 6}H${w / 2 - 14 - i * 16}`).join('')}`],
      ],
      ARG_CLASS[type],
    ),
    el('text', { class: 't-note', x: -w / 2 + 10, y: -h / 2 + 16, 'font-size': 15 }, [t('heroes.kartograf.legendaTitle')]),
  );
  return g;
}

const LANDING_FALL = 260;
/** The landing is shown in this many held steps. */
const LANDING_STEPS = 12;

/** Odlozony start: the ground it will fall on, a ring that shuts step by step as the time runs out, and the capsule coming down. */
function buildLanding(g: SVGGElement, z: Zone, type: DamageType): SVGGElement {
  g.dataset['total'] = String(z.ttl);
  const tone = ARG_CLASS[type];
  g.append(layPaper([['arg', sealRing(z.r - 13, z.r, 16)]], tone));
  const mark = layPaper([['ink', cut(disc(z.r - 20, 0, 0, 14))]], tone);
  mark.setAttribute('class', `${mark.getAttribute('class') ?? ''} count`);
  const cap = layPaper([['sheet', cut(put(CAPSULE, 0, 14, 0, 1.24))], ['arg', cut(disc(10.5, 0, -43, 9)) + cut([[-21.5, -13], [21.5, -13], [21.5, -3], [-21.5, -3]])]], tone);
  cap.setAttribute('class', `${cap.getAttribute('class') ?? ''} cap`);
  g.append(mark, cap);
  patchLanding(z, g);
  return g;
}

function patchLanding(z: Zone, g: SVGGElement): void {
  const total = Number(g.dataset['total']) || 0.8;
  const step = Math.min(LANDING_STEPS, Math.max(0, Math.floor((1 - z.ttl / total) * LANDING_STEPS)));
  if (g.dataset['step'] === String(step)) return;
  g.dataset['step'] = String(step);
  const k = step / LANDING_STEPS;
  g.querySelector('.count')?.setAttribute('transform', `scale(${n2(0.12 + 0.88 * k)})`);
  g.querySelector('.cap')?.setAttribute('transform', `translate(0 ${n2(-LANDING_FALL * (1 - k * k))}) rotate(${step % 2 ? 3 : -3})`);
}

/** Ksiezyc: a moon of paper with three craters on its own circle round the pancake (the circle is centred on the player, not on the moon). */
export function buildMoon(e: Summon): SVGGElement {
  const g = el('g', { class: 'summon-moon' });
  const orbit = e.orbit?.ring ?? 90;
  const tone = ARG_CLASS[toneOf('ksiezyc')];
  const way = el('path', { class: 'moon-ring', d: pen(disc(orbit, 0, 0, 36, 0, 0.004)), 'stroke-width': 2.6, 'stroke-dasharray': '2 10' });
  g.append(way, layPaper([['arg', cut(disc(11.5, 0, 0, 11, e.id))], ['pen', 'M-7 -3a3 3 0 1 1 5 -2M2 6a3 3 0 1 1 5 -3']], tone));
  return g;
}

export function patchMoon(e: Summon, g: SVGGElement): void {
  const o = e.orbit;
  const way = g.querySelector('.moon-ring');
  if (!o || !way) return;
  way.setAttribute('transform', `translate(${n2(-Math.cos(o.angle) * o.r)} ${n2(-Math.sin(o.angle) * o.r)})`);
}
