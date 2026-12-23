import type { Bus } from '../core/events';
import { createRng } from '../core/rng';
import { heroDef, PAD_SLOTS, skillAt, type HeroId, type PadSlot, type SkillDef, type SkillIndex } from '../heroes';
import { padSkill } from '../heroes/loadout';
import { withCapstone } from '../heroes/specializations';
import { DEFAULT_HERO_ID, heroById } from '../heroes/registry';
import {
  AUTO_AIM,
  clearQueuedAim,
  DRAG_START_PX,
  dragToAim,
  isCancel,
  previewOf,
  queueAim,
  reachOf,
  resolveAim,
  TAP_MS,
  trackedRun,
  type Aim,
  type Point,
} from '../heroes/aim';
import { ripostable } from '../combat/dispute';
import { padType } from '../heroes/skills';
import { ARG_CLASS, ARG_SIGN } from '../render/palette';
import { dodgeLeft } from '../systems/dodge';
import { t } from '../i18n';
import { runParagraph } from '../progression/paragraphs';
import type { RunState } from '../world/run';
import { hideAim, showAim } from '../render/aimFx';
import { aimsAtMouse, cursorWorld, mouseAim, PAD_KEY_LABEL } from './keys';
import { el, wobblyCircle, wobblyLine } from '../render/svg';
import { h } from './dom';
import { isOpen, padOpen } from '../world/features';
import { castUltimate, meterOf, ultimateReady, ultimateUnlocked } from './ultimate';
import './forms.css';
import './konfiguracja.css';

type PadId = 'skill1' | 'skill2' | 'skill3' | 'inventory';

/** A click this soon after a pointerdown on the same pad is the tail of that press, not a second cast. */
const CLICK_AFTER_PRESS_MS = 700;

const INVENTORY_DRAWING = 'M-5 11V-8A5 5 0 0 1 5-8V8A3 3 0 0 1-1 8V-4'; // paper clip

const PADS: PadId[] = ['skill1', 'skill2', 'skill3', 'inventory'];
const SLOT_CLASS: Record<PadId, string> = { skill1: 's1', skill2: 's2', skill3: 's3', inventory: 'inv' };
const EVENT: Record<PadId, 'skill:1' | 'skill:2' | 'skill:3' | 'inventory'> = {
  skill1: 'skill:1',
  skill2: 'skill:2',
  skill3: 'skill:3',
  inventory: 'inventory',
};

/** A finger on a skill pad: where it landed, where it is, and whether it has dragged far enough to aim. */
interface Press {
  id: number;
  sx: number;
  sy: number;
  x: number;
  y: number;
  t0: number;
  aiming: boolean;
  /** Held by a key (desktop): aimed at the cursor, not by a drag. */
  key?: boolean;
}

interface PadNode {
  btn: HTMLButtonElement;
  svg: SVGSVGElement;
  glyph: SVGGElement;
  word: HTMLElement;
  /** The small "§2" / "§3" tag: shown while a paragraph other than § 1 is active on the skill this pad holds. */
  ptag: HTMLElement;
  /** The paragraph number the tag shows now (1 = no tag). */
  ptagN: number;
  ring: SVGPathElement;
  /** The two circle strokes; drawn thicker while the pad is aiming. */
  circles: SVGPathElement[];
  thick: boolean;
  last: number;
  press: Press | null;
  /** Removes the window listeners of a real pointer press. */
  release: (() => void) | null;
  pressedAt: number;
}
const nodes: PadNode[] = [];

/** The fourth pad (DESIGN 10.2): the Argument stamp pad. Its ink cushion is hatched with this many strokes; the meter inks them in. */
export const ULT_STROKES = 10;
interface UltNode {
  btn: HTMLButtonElement;
  strokes: SVGPathElement[];
  /** Strokes inked now; -1 = not drawn yet. */
  inked: number;
  ready: boolean;
  /** The pad is drawn disabled and ignores presses. */
  off: boolean;
  /** Not shown at all: the hero has not reached the level of the first ultimate (heroes/ultimateDefs.ts FIRST_ULTIMATE_LEVEL). */
  hidden: boolean;
  pressedAt: number;
}
let ult: UltNode | null = null;
let currentHero: HeroId | null = null;
let busRef: Bus | null = null;
/** The pad whose preview is on the page (the last aimed pad pressed). */
let drawer: number | null = null;
let frame = 0;

/** The detail pen of a glyph (the contour pen is the pad's own 1.5, style.css). */
const GLYPH_THIN = 0.9;

/** Strokes of a pad glyph (heroes/module.ts `HeroPadGlyphs`): "~" in front draws it dotted, "'" in the thin pen, "#" filled with ink. */
export function drawGlyph(g: SVGGElement, strokes: readonly string[]): void {
  g.replaceChildren(
    ...strokes.map((d) => {
      const mark = d.charAt(0);
      if (mark === '~') return el('path', { d: d.slice(1), 'stroke-dasharray': '2 3' });
      if (mark === "'") return el('path', { d: d.slice(1), 'stroke-width': GLYPH_THIN });
      if (mark === '#') return el('path', { d: d.slice(1), fill: 'var(--ink)', 'stroke-width': GLYPH_THIN });
      return el('path', { d });
    }),
  );
}

/** The skill each pad shows now (SkillIndex per pad); `syncPads` keeps it equal to `s.hero.pads`. */
let shownPads: readonly [SkillIndex, SkillIndex, SkillIndex] = [0, 1, 2];

/** Put the word, the label and the glyph of skill `sk` of this hero on pad `slot`. */
function drawPad(heroId: HeroId, slot: PadSlot, sk: SkillIndex): void {
  const n = nodes[slot];
  if (!n) return;
  const def = skillAt(heroDef(heroId), sk);
  n.word.textContent = t(def.padKey);
  n.btn.setAttribute('aria-label', t(def.nameKey));
  drawGlyph(n.glyph, heroById(heroId).pads[sk] ?? []);
  n.last = -2; // the ring is redrawn for the skill that is here now
}

/** Show the skill drawings and words of this hero on the three pads (the default order; `syncPads` follows the run's pads). */
export function setPadHero(heroId: HeroId): void {
  if (currentHero === heroId) return;
  currentHero = heroId;
  shownPads = [0, 1, 2];
  for (const slot of PAD_SLOTS) drawPad(heroId, slot, slot);
}

/**
 * Every frame: when the hero or the pad assignment changed since the last call, redraw the words, labels and glyphs.
 * Otherwise it only compares four values.
 */
export function syncPads(s: RunState): void {
  syncUltimate(s);
  // what a new file has not been given yet is not on the desk at all (world/opening.ts)
  for (const [i, n] of nodes.entries()) {
    const has = i === 0 || (i === 1 || i === 2 ? padOpen(s, i) : isOpen(s, 'bag'));
    if (n.btn.classList.contains('shut') === has) n.btn.classList.toggle('shut', !has);
  }
  if (earT++ % 6 === 0) {
    for (const slot of PAD_SLOTS) {
      const n = nodes[slot];
      if (!n) continue;
      const type = padType(s, slot);
      if (n.btn.dataset['arg'] !== type) {
        // the pad wears the colour it argues in: the slot's own, or the active paragraph's
        n.btn.dataset['arg'] = type;
        n.btn.classList.remove(...Object.values(ARG_CLASS));
        n.btn.classList.add(ARG_CLASS[type]);
        n.btn.querySelector('.arg-sign')?.setAttribute('d', ARG_SIGN[type]);
      }
      const can = s.phase === 'run' && s.status === 'running' && ripostable(s, slot, type) !== null;
      n.btn.classList.toggle('can', can);
    }
  }
  if (dodgePad) {
    const left = Math.round(dodgeLeft(s) * 20) / 20;
    if (left !== dodgePad.last) {
      dodgePad.last = left;
      dodgePad.btn.classList.toggle('cooling', left > 0);
      dodgePad.ring.style.strokeDashoffset = String(left * 100);
    }
  }
  const hero = s.player.heroId;
  const pads = s.hero.pads;
  for (const slot of PAD_SLOTS) {
    const n = nodes[slot];
    const para = runParagraph(s, pads[slot]);
    if (n && n.ptagN !== para) {
      n.ptagN = para;
      n.ptag.textContent = para > 1 ? t('forms.pad.tag', { n: para }) : '';
    }
  }
  if (currentHero === hero && pads[0] === shownPads[0] && pads[1] === shownPads[1] && pads[2] === shownPads[2]) return;
  currentHero = hero;
  shownPads = [pads[0], pads[1], pads[2]];
  for (const slot of PAD_SLOTS) drawPad(hero, slot, shownPads[slot]);
}

/** Cooldown rings: the circle around a pad is drawn as the cooldown runs out; the cooldown belongs to the skill the pad holds. Call every frame. */
export function updatePadCooldowns(cd: readonly number[], total: readonly number[]): void {
  for (const slot of PAD_SLOTS) {
    const n = nodes[slot];
    if (!n) continue;
    const skill = shownPads[slot];
    const left = cd[skill] ?? 0;
    const len = Math.max(0.01, total[skill] ?? 1);
    const offset = left > 0 ? Math.round((left / len) * 40) * 2.5 : -1; // forty steps to a turn: each one repaints the pad
    if (offset === n.last) continue;
    n.last = offset;
    const cooling = left > 0;
    n.btn.classList.toggle('cooling', cooling);
    if (cooling) n.ring.style.strokeDashoffset = String(offset);
  }
}

// ---------- the dodge ----------

/** Frames since the claims in earshot were last looked at. */
let earT = 0;
let dodgePad: { btn: HTMLButtonElement; ring: SVGPathElement; last: number } | null = null;

/** "Unik od tematu" (systems/dodge.ts): it answers the finger going down. */
function createDodgePad(wrap: HTMLElement, bus: Bus): void {
  const rng = createRng(53);
  const btn = h('button', 'pad dodge');
  btn.type = 'button';
  btn.setAttribute('aria-label', t('ui.pads.dodgeLabel'));
  const svg = el('svg', { viewBox: '-26 -26 52 52' });
  const base = el('g', { class: 'base' }, [el('path', { d: wobblyCircle(rng, 0, 0, 23, 11, 0.03) })]);
  const glyph = el('g', { class: 'glyph' }, [el('path', { d: 'M-13 6C-9-9 6-11 12 0M13-8L12.4 1L4-1.6', 'stroke-width': 3 }), el('path', { d: 'M-15 11H-4M-10 15H2', 'stroke-width': 2 })]);
  const ring = el('path', { class: 'cd', d: wobblyCircle(rng, 0, 0, 25.4, 12, 0.012), pathLength: 100 });
  ring.style.strokeDasharray = '100';
  svg.append(base, glyph, ring);
  const key = h('span', 'pad-key', t('ui.pads.space'));
  key.setAttribute('aria-hidden', 'true');
  btn.append(svg, h('span', 'word', t('ui.pads.dodge')), key);
  let pressedAt = -Infinity;
  btn.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    pressedAt = performance.now();
    bus.emit('dodge');
  });
  btn.addEventListener('click', () => {
    if (performance.now() - pressedAt >= CLICK_AFTER_PRESS_MS) bus.emit('dodge');
  });
  wrap.append(btn);
  dodgePad = { btn, ring, last: -1 };
}

// ---------- the ultimate pad: a stamp pad that inks in as the Argument meter fills ----------

/** How many of the cushion's strokes the meter inks (0..ULT_STROKES). Pure, tested. */
export function inkedStrokes(meter: number): number {
  return Math.min(ULT_STROKES, Math.max(0, Math.floor(meter * ULT_STROKES + 1e-9)));
}

/** Every frame: ink the cushion to the meter, draw the pad disabled until the meter is full. Compares two values when nothing changed. */
function syncUltimate(s: RunState): void {
  if (!ult) return;
  const hidden = !ultimateUnlocked(s);
  if (hidden !== ult.hidden) {
    ult.hidden = hidden;
    ult.btn.classList.toggle('locked', hidden);
  }
  const m = meterOf(s.player);
  const ready = ultimateReady(s.player) && s.status === 'running' && s.phase === 'run';
  const n = ready ? ULT_STROKES : inkedStrokes(m);
  if (n !== ult.inked) {
    ult.inked = n;
    ult.strokes.forEach((st, i) => {
      st.style.display = i < n ? 'block' : 'none';
    });
  }
  if (ready !== ult.ready) {
    ult.ready = ready;
    ult.off = !ready;
    ult.btn.classList.toggle('ready', ready);
    ult.btn.classList.toggle('off', !ready);
    ult.btn.setAttribute('aria-disabled', ready ? 'false' : 'true');
  }
}

/** The ultimate pad was pressed: cast when the meter is full, otherwise nothing (the pad is drawn disabled). */
function pressUltimate(): boolean {
  const s = trackedRun();
  if (!ult || !s || !busRef || ult.off || ult.hidden) return false;
  ult.pressedAt = performance.now();
  return castUltimate(s, busRef);
}

/** Test hook: press the ultimate pad. True when a cast happened. */
export function tapUltimatePad(): boolean {
  return pressUltimate();
}

/** Test hook: what the ultimate pad shows now. */
export function ultimatePadInfo(): { ready: boolean; off: boolean; inked: number; hidden: boolean } | null {
  return ult ? { ready: ult.ready, off: ult.off, inked: ult.inked, hidden: ult.hidden } : null;
}

function createUltimatePad(wrap: HTMLElement): void {
  const rng = createRng(91);
  const btn = h('button', 'pad ult off locked');
  btn.type = 'button';
  btn.setAttribute('aria-label', t('ui.pads.ultimateLabel'));
  btn.setAttribute('aria-disabled', 'true');
  const word = h('span', 'word', t('ui.pads.ultimate'));
  const svg = el('svg', { viewBox: '-26 -26 52 52' });
  // the tin (two strokes, dotted when disabled), the ink cushion inside it, the stamp standing on it
  const tin = el('g', { class: 'base' });
  const box = (x1: number, y1: number, x2: number, y2: number, j: number): string =>
    [wobblyLine(rng, x1, y1, x2, y1, 3, j), wobblyLine(rng, x2, y1, x2, y2, 2, j), wobblyLine(rng, x2, y2, x1, y2, 3, j), wobblyLine(rng, x1, y2, x1, y1, 2, j)].join('');
  tin.append(el('path', { d: box(-21, 2, 21, 20, 0.5) }), el('path', { d: box(-18.4, 4.6, 18.6, 17.6, 0.4), 'stroke-width': 0.9 }));
  const cushion = el('g', { class: 'cushion' });
  const strokes: SVGPathElement[] = [];
  for (let i = 0; i < ULT_STROKES; i++) {
    const x = -15.6 + (i * 31.2) / (ULT_STROKES - 1);
    const st = el('path', { d: wobblyLine(rng, x, 6.4, x + 1.2, 15.6, 2, 0.3) });
    strokes.push(st);
    cushion.append(st);
  }
  const glyph = el('g', { class: 'glyph' });
  glyph.append(
    el('path', { d: box(-11, -6, 11, 0.5, 0.35) }),
    el('path', { d: wobblyLine(rng, 0, -6, 0, -16, 2, 0.3) }),
    el('path', { d: wobblyLine(rng, -7, -17, 7, -17, 3, 0.35) }),
  );
  svg.append(tin, cushion, glyph);
  const key = h('span', 'pad-key', PAD_KEY_LABEL['ult'] ?? '');
  key.setAttribute('aria-hidden', 'true');
  btn.append(svg, word, key);
  // The pad answers the finger going down (another thumb may be on the joystick); a lone click still casts.
  btn.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    pressUltimate();
  });
  btn.addEventListener('click', () => {
    if (performance.now() - (ult?.pressedAt ?? -Infinity) < CLICK_AFTER_PRESS_MS) return;
    pressUltimate();
  });
  wrap.append(btn);
  ult = { btn, strokes, inked: -1, ready: false, off: true, hidden: true, pressedAt: -Infinity };
}

// ---------- hold, drag, release (DESIGN 5.6) ----------

/** The skill pad `slot` holds in the tracked run (the one the pad fires), if a run is tracked. */
function skillOf(slot: number): SkillDef | undefined {
  const s = trackedRun();
  return s && slot >= 0 && slot <= 2 ? padSkill(s, slot as PadSlot) : undefined;
}

/** The pad's circle centre in client px. */
function centreOf(n: PadNode): Point {
  const r = n.svg.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** The pad's circle is drawn thicker while it aims (attributes only, nothing is rebuilt). */
function setThick(n: PadNode, on: boolean): void {
  if (n.thick === on) return;
  n.thick = on;
  n.circles.forEach((c, i) => {
    if (on) c.setAttribute('stroke-width', i === 0 ? '2.8' : '1.8');
    else if (i === 0) c.removeAttribute('stroke-width');
    else c.setAttribute('stroke-width', '0.9');
  });
}

/** The aim a release at the pointer would fire; null = the pointer is back over the pad: cancel. */
function aimAt(slot: number, n: PadNode, x: number, y: number, byKey = false): Aim | null {
  const sk = skillOf(slot);
  if (byKey) return keyAimAt(slot, sk);
  const pad = centreOf(n);
  const pointer = { x, y };
  if (isCancel(pointer, pad)) return null;
  const s = trackedRun();
  if (!sk || !s || sk.aim === 'auto') return AUTO_AIM;
  const aim = sk.aim;
  return withCapstone(s, s.hero.pads[slot as PadSlot], () => dragToAim(aim, pad, pointer, s.player, reachOf(s, sk)));
}

/** The aim of a pad key held in "mysz": the cursor in world units (kierunek / wskazanie), else the auto aim. */
function keyAimAt(slot: number, sk: SkillDef | undefined): Aim {
  const s = trackedRun();
  const cur = cursorWorld();
  if (!sk || !s || !cur || sk.aim === 'auto') return AUTO_AIM;
  const aim = sk.aim;
  return withCapstone(s, s.hero.pads[slot as PadSlot], () => mouseAim(aim, s.player, cur, reachOf(s, sk)));
}

/** Put the preview of pad `slot` on the page, or take it away. Only the pad that was pressed last draws. */
function show(slot: number, n: PadNode, emit: boolean): void {
  const pr = n.press;
  const sk = skillOf(slot);
  const s = trackedRun();
  if (drawer !== slot) return;
  if (!pr || !sk || !s || sk.aim === 'auto' || s.status !== 'running' || s.phase !== 'run' || (s.hero.cd[s.hero.pads[slot as PadSlot]] ?? 0) > 0) {
    hideAim();
    setThick(n, false);
    return;
  }
  let aim: Aim | null = null;
  if (pr.aiming) aim = aimAt(slot, n, pr.x, pr.y, pr.key === true);
  else if (performance.now() - pr.t0 >= TAP_MS) aim = AUTO_AIM; // held still: show what a tap would do
  setThick(n, pr.aiming && aim !== null);
  const shown = aim;
  showAim(shown ? withCapstone(s, s.hero.pads[slot as PadSlot], () => previewOf(s, sk, shown)) : null); // the capstone's area as the cast has it
  if (emit && aim) {
    const r = resolveAim(s, sk, aim);
    busRef?.emit('skill:aim', { slot: slot as 0 | 1 | 2, mode: r.kind, x: r.x, y: r.y, dx: r.dx, dy: r.dy });
  }
}

/** While a pad is held the preview follows the hero (the other thumb may be steering). */
function tick(): void {
  frame = 0;
  let any = false;
  nodes.forEach((n, i) => {
    if (!n.press) return;
    any = true;
    show(i, n, false);
  });
  if (any) frame = requestAnimationFrame(tick);
}

/** A finger landed on skill pad `slot`. False when the pad is not a skill pad or already held. */
function press(slot: number, id: number, x: number, y: number): boolean {
  const n = nodes[slot];
  if (!n || slot > 2 || n.press) return false;
  n.press = { id, sx: x, sy: y, x, y, t0: performance.now(), aiming: false };
  n.pressedAt = performance.now();
  if (skillOf(slot)?.aim !== 'auto') {
    if (drawer !== null && drawer !== slot) hideAim();
    drawer = slot;
  }
  if (frame === 0) frame = requestAnimationFrame(tick);
  return true;
}

/** The finger moved. Beyond DRAG_START_PX a skill with an aim mode starts aiming; an auto skill ignores the drag. */
function drag(slot: number, x: number, y: number): void {
  const n = nodes[slot];
  const pr = n?.press;
  if (!n || !pr) return;
  pr.x = x;
  pr.y = y;
  if (!pr.aiming && skillOf(slot)?.aim !== 'auto' && Math.hypot(x - pr.sx, y - pr.sy) > DRAG_START_PX) pr.aiming = true;
  if (pr.aiming) show(slot, n, true);
}

/** Emit the cast with its aim (the pad's event carries none: aim.ts hands it over). */
function fire(slot: number, aim: Aim): void {
  const ev = EVENT[PADS[slot] ?? 'skill1'];
  queueAim(slot, aim);
  try {
    busRef?.emit(ev);
  } finally {
    clearQueuedAim();
  }
}

/** The finger lifted (commit) or the press was broken off. Returns true when a cast was asked for. */
function release(slot: number, x: number, y: number, commit: boolean): boolean {
  const n = nodes[slot];
  const pr = n?.press;
  if (!n || !pr) return false;
  n.press = null;
  n.pressedAt = performance.now();
  if (drawer === slot) {
    hideAim();
    drawer = null;
  }
  setThick(n, false);
  if (!commit) return false;
  let aim: Aim = AUTO_AIM;
  if (pr.aiming) {
    const a = aimAt(slot, n, x, y, pr.key === true);
    if (!a) return false; // dragged back onto the pad: cancelled, no cooldown is spent
    aim = a;
  }
  fire(slot, aim);
  return true;
}

/**
 * A pad key (1..5) went down (ui/keys.ts): keys 1..3 hold the skill pads, 4 casts the ultimate stamp pad, 5 has no pad. In "mysz"
 * a skill with an aim mode is aimed at the cursor while the key is held (the same dotted preview as a drag) and fires on release;
 * otherwise a key casts like a tap. False when the slot is not shown or the pad cannot be held.
 */
export function padKeyDown(key: number): boolean {
  if (key === 4) return pressUltimate();
  const slot = key - 1;
  const n = nodes[slot];
  if (!n || slot < 0 || slot > 2) return false;
  const c = centreOf(n);
  if (!press(slot, -2, c.x, c.y)) return false;
  const pr = n.press;
  if (pr) {
    pr.key = true;
    if (aimsAtMouse() && skillOf(slot)?.aim !== 'auto' && cursorWorld()) {
      pr.aiming = true;
      show(slot, n, true);
    }
  }
  return true;
}

/** The pad key came up: fire (commit) or let go without casting (the window lost focus). */
export function padKeyUp(key: number, commit: boolean): boolean {
  const slot = key - 1;
  const n = nodes[slot];
  if (key === 4 || !n || !n.press?.key) return false;
  return release(slot, n.press.x, n.press.y, commit);
}

/** Test hook: hold skill pad `slot` (1..3) with the finger dragged (dx, dy) css px from the pad's centre. (0, 0) is back on the pad. */
export function holdPad(slot: 1 | 2 | 3, dx: number, dy: number): void {
  const i = slot - 1;
  const n = nodes[i];
  if (!n) return;
  const c = centreOf(n);
  if (!n.press) press(i, -1, c.x, c.y);
  drag(i, c.x + dx, c.y + dy);
}

/** Test hook: lift the finger held by `holdPad`. True when the release asked for a cast (false: cancelled or nothing held). */
export function releasePad(slot: 1 | 2 | 3): boolean {
  const n = nodes[slot - 1];
  const pr = n?.press;
  if (!n || !pr) return false;
  return release(slot - 1, pr.x, pr.y, true);
}

/** Three skill buttons, the inventory button and the ultimate stamp pad: circled margin notes with a word label. */
export function createPads(root: HTMLElement, bus: Bus): HTMLElement {
  const wrap = h('div', 'pads');
  const rng = createRng(77);
  nodes.length = 0;
  ult = null;
  currentHero = null;
  busRef = bus;
  drawer = null;
  PADS.forEach((id) => {
    const btn = h('button', `pad ${SLOT_CLASS[id]}`);
    btn.type = 'button';
    const word = h('span', 'word', id === 'inventory' ? t('ui.pads.inventory') : '');
    const svg = el('svg', { viewBox: '-26 -26 52 52' });
    const base = el('g', { class: 'base' });
    base.append(
      el('path', { d: wobblyCircle(rng, 0, 0, 23, 11, 0.03) }),
      el('path', { d: wobblyCircle(rng, 0.6, -0.4, 21.4, 9, 0.035), 'stroke-width': 0.9 }),
    );
    const glyph = el('g', { class: 'glyph' });
    if (id === 'inventory') glyph.append(el('path', { d: INVENTORY_DRAWING }));
    const ring = el('path', { class: 'cd', d: wobblyCircle(rng, 0, 0, 25.4, 12, 0.012), pathLength: 100 });
    ring.style.strokeDasharray = '100';
    svg.append(base, glyph, ring);
    const ptag = h('span', 'ptag');
    ptag.setAttribute('aria-hidden', 'true');
    const key = h('span', 'pad-key', PAD_KEY_LABEL[SLOT_CLASS[id]] ?? '');
    key.setAttribute('aria-hidden', 'true');
    btn.append(svg, word, ptag, key);
    if (id !== 'inventory') {
      const sign = el('svg', { viewBox: '-14 -14 28 28', class: 'pad-sign', 'aria-hidden': 'true' });
      sign.append(el('circle', { r: 12.5, class: 'arg-disc' }), el('path', { d: '', class: 'arg-sign' }));
      btn.append(sign);
    }
    if (id === 'inventory') btn.setAttribute('aria-label', t('ui.pads.inventory'));
    const slot = PADS.indexOf(id);
    if (id === 'inventory') {
      btn.addEventListener('click', () => bus.emit(EVENT[id]));
    } else {
      // A tap casts on release: the press may turn into an aimed cast (hold and drag, DESIGN 5.6). The pad follows its own
      // pointer id, so a second thumb on the joystick or on another pad is not disturbed. A `click` that follows a press is
      // swallowed; one that comes alone (keyboard, assistive tech, a script) still casts, as a tap.
      btn.style.touchAction = 'none';
      btn.addEventListener('pointerdown', (ev) => {
        if (ev.pointerType === 'mouse' && ev.button !== 0) return;
        if (!press(slot, ev.pointerId, ev.clientX, ev.clientY)) return;
        const n = nodes[slot];
        if (!n) return;
        try {
          btn.setPointerCapture(ev.pointerId);
        } catch {
          // capture is a nicety; the window listeners below hear the pointer anyway
        }
        const done = (commit: boolean) => (e: PointerEvent): void => {
          if (e.pointerId !== ev.pointerId) return;
          n.release?.();
          release(slot, e.clientX, e.clientY, commit);
        };
        const onMove = (e: PointerEvent): void => {
          if (e.pointerId === ev.pointerId) drag(slot, e.clientX, e.clientY);
        };
        const onUp = done(true);
        const onCancel = done(false);
        const onBlur = (): void => {
          n.release?.();
          release(slot, ev.clientX, ev.clientY, false);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onCancel);
        window.addEventListener('blur', onBlur);
        n.release = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onCancel);
          window.removeEventListener('blur', onBlur);
          n.release = null;
        };
      });
      btn.addEventListener('click', () => {
        if (performance.now() - (nodes[slot]?.pressedAt ?? -Infinity) < CLICK_AFTER_PRESS_MS) return;
        fire(slot, AUTO_AIM);
      });
    }
    wrap.append(btn);
    nodes.push({ btn, svg, glyph, word, ptag, ptagN: 1, ring, circles: [...base.querySelectorAll('path')], thick: false, last: -2, press: null, release: null, pressedAt: -Infinity });
  });
  createDodgePad(wrap, bus);
  createUltimatePad(wrap);
  root.append(wrap);
  setPadHero(DEFAULT_HERO_ID);
  return wrap;
}
