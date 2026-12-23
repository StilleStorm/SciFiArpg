/**
 * Attack animations: a player can see an attack happen. `attack:started` (core/events.ts) opens a short
 * animation record on the attacker's `<g>`; the figure's own `patch` (heroFigures.ts, enemyFigures.ts) asks
 * `attackAt` once per frame and moves its cached sub-groups by the pose computed here. Everything is a pure
 * function of the milliseconds since the first drawn frame, on the same clock as the views (game time), so
 * a paused game freezes the picture and nothing here needs a timer.
 * The only DOM made here is one ink stroke in the fx layer (the Pralka's whip, the Nalesnik's slap, the Kartograf's ruled
 * laser line with its label, the Konsultant's cable lash with its ticket card) and, when a Petlowiec remark lands, a tiny struck-out word;
 * the stroke is changed by attributes only and removed when the animation ends.
 * Ink only: no particles, no glow, a few units of motion.
 */
import type { Bus } from '../core/events';
import { createRng, type Rng } from '../core/rng';
import type { Vec } from '../core/vec';
import { clamp01, pulse, smooth, type HeroPose } from '../heroes/poseKit';
import { HEROES, heroById, type HeroId } from '../heroes/registry';
import { t } from '../i18n';
import { el, n2 } from './svg';
import { easeOut, tween } from './tween';
import type { Views } from './view';

// ---------- timing (pure) ----------

/** Length of each hero's auto-attack animation, ms (the `attackMs` of its figure.ts). */
export const HERO_ATTACK_MS = Object.fromEntries(HEROES.map((h) => [h.id, heroById(h.id).figure.attackMs])) as Record<HeroId, number>;
/** Wind-up 120 ms, lunge and return 100 ms. */
export const ENEMY_MELEE_MS = 220;
export const ENEMY_RANGED_MS = 140;
/** Distance of the Pralka's lurch, of an enemy's wind-up (back) and lunge (forward), of a ranged enemy's recoil, in units. */
export const WIND_UP = 6;
export const LUNGE = 12;
export const RECOIL = 4;
/** The whole lunging body of an enemy tilts this many degrees at the full lunge. */
export const LEAN_DEG = 8;
/**
 * How far an enemy's body is from its place, along the line to its target (negative = away), `t` ms after the
 * attack began. Melee: leans back 6 over 120 ms, lunges 12 forward in 50 ms, is home 50 ms later. Ranged: a recoil.
 */
export function enemyOffset(t: number, ranged: boolean): number {
  if (ranged) return 0 - RECOIL * pulse(t, ENEMY_RANGED_MS);
  if (t <= 0 || t >= ENEMY_MELEE_MS) return 0;
  if (t < 120) return -WIND_UP * (1 - (1 - t / 120) * (1 - t / 120));
  if (t < 170) return -WIND_UP + (WIND_UP + LUNGE) * smooth((t - 120) / 50);
  return LUNGE * (1 - smooth((t - 170) / 50));
}

/** The arm of a melee enemy comes home later than its body: the whole attack record lives this long, ms. */
export const ENEMY_ATTACK_MS = 320;

/**
 * The held pose of an attacking enemy `t` ms in (ART 2.8), drawn on twos: 0 none, 1 anticipation (0 to 120), 2 strike
 * (120 to 170), 3 follow-through (to 220, the body is home), 4 the arm's overshoot (to 320). A ranged enemy only recoils.
 */
export function enemyAttackPose(t: number, ranged: boolean): 0 | 1 | 2 | 3 | 4 {
  if (ranged || t < 0 || t >= ENEMY_ATTACK_MS) return 0;
  return t < 120 ? 1 : t < 170 ? 2 : t < ENEMY_MELEE_MS ? 3 : 4;
}
/** Per attack pose: the torso's squash (x, y) and the tool arm's turn in degrees (negative raises it). */
export const ENEMY_POSE: readonly { sx: number; sy: number; arm: number }[] = [
  { sx: 1, sy: 1, arm: 0 },
  { sx: 1.05, sy: 0.93, arm: -40 },
  { sx: 0.96, sy: 1.06, arm: 70 },
  { sx: 1, sy: 1, arm: 30 },
  { sx: 1, sy: 1, arm: -8 },
];

// ---------- hit recoil (pure timing, and the record on a figure) ----------

/** A struck enemy holds its recoil 80 ms and is home 120 ms later, in two held steps. */
export const RECOIL_HOLD_MS = 80;
export const RECOIL_BACK_MS = 120;
export const RECOIL_MS = RECOIL_HOLD_MS + RECOIL_BACK_MS;
/** A Wygenerowane is real for one pose before it recoils (DESIGN 6): the record of such a figure lives this much longer. */
export const REAL_POSE_MS = 140;
/** The recoil's step `t` ms after the hit: 3 full (held), 2 and 1 on the way home, 0 none. */
export function recoilLevel(t: number): 0 | 1 | 2 | 3 {
  if (t < 0 || t >= RECOIL_MS) return 0;
  return t < RECOIL_HOLD_MS ? 3 : t < RECOIL_HOLD_MS + RECOIL_BACK_MS / 2 ? 2 : 1;
}
/** Share of the full recoil at each level. */
export const RECOIL_SHARE: readonly number[] = [0, 0.25, 0.55, 1];
/** Full recoil: units away, degrees of the body, degrees of the head; a crit throws further. */
export const RECOIL_POSE = { hit: { back: 5, rot: 9, head: 14 }, crit: { back: 11, rot: 20, head: 26 } } as const;

interface RecoilRec {
  t0: number | null;
  crit: boolean;
}
const recoils = new WeakMap<SVGGElement, RecoilRec>();
const recoilOut = { t: -1, crit: false };

/** A hit landed on the figure `g`: its patch reads the recoil with `recoilAt`. A second hit restarts it. */
export function beginRecoil(g: SVGGElement, crit: boolean): void {
  recoils.set(g, { t0: null, crit });
}

/** Ms since the hit on `g` (first drawn frame = 0) and whether it was a crit; `t` is -1 when there is none. The result object is reused. */
export function recoilAt(g: SVGGElement, now: number): { t: number; crit: boolean } {
  const r = recoils.get(g);
  if (!r) {
    recoilOut.t = -1;
    return recoilOut;
  }
  if (r.t0 === null || now < r.t0) r.t0 = now;
  const t = now - r.t0;
  if (t >= RECOIL_MS + REAL_POSE_MS) {
    recoils.delete(g);
    recoilOut.t = -1;
    return recoilOut;
  }
  recoilOut.t = t;
  recoilOut.crit = r.crit;
  return recoilOut;
}

export type { HeroPose };
export { FLIP_MS, HOP, KICK, keyframes, LASH_BACK_MS, LASH_OUT_MS, LURCH, neutralPose, pulse, SLAP_AT_MS, SLAP_DRAW_MS, SLAP_ERASE_MS, SLAP_HOLD_MS, THROW_DEG, WHIP_AT_MS, WHIP_DRAW_MS, WHIP_ERASE_MS, WHIP_HOLD_MS } from '../heroes/poseKit';

/** A hero's pose `t` ms into its auto-attack: the `pose` of the hero's own figure.ts. */
export function heroPose(id: HeroId, t: number): HeroPose {
  return heroById(id).figure.pose(t);
}

// ---------- geometry (pure) ----------

export interface Aim {
  x: number;
  y: number;
  tx: number;
  ty: number;
  /** Unit vector from attacker to target in world space ((1, 0) when they coincide) and the distance. */
  ux: number;
  uy: number;
  dist: number;
}

export function aimOf(x: number, y: number, tx: number, ty: number): Aim {
  const dist = Math.hypot(tx - x, ty - y);
  return dist < 0.001 ? { x, y, tx, ty, ux: 1, uy: 0, dist: 0 } : { x, y, tx, ty, ux: (tx - x) / dist, uy: (ty - y) / dist, dist };
}

/** Chord of the whip (about 40 units of ink once bowed); it starts clear of the front of the lurching cabinet. */
export const WHIP_CHORD = 40;
const WHIP_BOW = 16;

export interface WhipGeom {
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  ex: number;
  ey: number;
  /** Unit vector across the whip, on the side it bows to. */
  nx: number;
  ny: number;
}

export function whipGeom(a: Aim): WhipGeom {
  const gap = Math.max(28, Math.min(40, a.dist - 20));
  const sx = a.x + a.ux * gap;
  const sy = a.y + a.uy * gap;
  const ex = sx + a.ux * WHIP_CHORD;
  const ey = sy + a.uy * WHIP_CHORD;
  // it always bows upward, like a swing, whichever side the target is on
  const sgn = a.ux < 0 ? -1 : 1;
  const nx = a.uy * sgn;
  const ny = -a.ux * sgn;
  return { sx, sy, cx: sx + a.ux * (WHIP_CHORD / 2) + nx * WHIP_BOW, cy: sy + a.uy * (WHIP_CHORD / 2) + ny * WHIP_BOW, ex, ey, nx, ny };
}

/** The Pralka's whip: a curved stroke from in front of the cabinet toward and through the target. */
export function whipPath(a: Aim): string {
  const w = whipGeom(a);
  return `M${n2(w.sx)} ${n2(w.sy)}Q${n2(w.cx)} ${n2(w.cy)} ${n2(w.ex)} ${n2(w.ey)}`;
}

/** Three drops of ink thrown off the tip of the whip: [x, y] each, drawn as dots. */
export function whipSplash(a: Aim): [number, number][] {
  const w = whipGeom(a);
  const at = (along: number, across: number): [number, number] => [Math.round((w.ex + a.ux * along + w.nx * across) * 100) / 100, Math.round((w.ey + a.uy * along + w.ny * across) * 100) / 100];
  return [at(6, 1.5), at(2.5, -6), at(11, -4.5)];
}

const LASH_WAVE = 3.5;
const LASH_WAVELENGTH = 38;

/**
 * The Konsultant's cable lashing out: from the hand at `root` toward the target, the tip a fraction `ext` of the way, a slight
 * travelling sine along it that dies out at both ends so the tip lands exactly on the target. Returns the path and the tip.
 */
export function lashPath(root: Vec, target: Vec, ext: number, t: number): { d: string; tip: Vec } {
  const dx = (target.x - root.x) * ext;
  const dy = (target.y - root.y) * ext;
  const len = Math.hypot(dx, dy);
  const tip = { x: root.x + dx, y: root.y + dy };
  if (len < 0.5) return { d: `M${n2(root.x)} ${n2(root.y)}h.01`, tip };
  const ux = dx / len;
  const uy = dy / len;
  const n = Math.max(8, Math.min(60, Math.ceil(len / 3)));
  let d = '';
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const amp = LASH_WAVE * Math.sin(Math.PI * u) * Math.min(1, len / 60);
    const off = amp * Math.sin((u * len) / LASH_WAVELENGTH * Math.PI * 2 - t * 0.05);
    d += `${k === 0 ? 'M' : 'L'}${n2(root.x + dx * u - uy * off)} ${n2(root.y + dy * u + ux * off)}`;
  }
  return { d, tip };
}
// ---------- handwriting (pure) ----------

/**
 * A line of illegible handwriting: `bumps` arches joined at the baseline, like "mmm", about `width` wide and `height` high,
 * centred on the origin. Seeded, so each remark has its own hand.
 */
export function scribblePath(rng: Rng, bumps: number, width: number, height: number): string {
  const step = width / bumps;
  let x = -width / 2;
  let d = `M${n2(x)} ${n2(rng.range(-0.6, 0.6))}`;
  for (let i = 0; i < bumps; i++) {
    const h = height * rng.range(0.6, 1.15);
    const x1 = x + step;
    d += `Q${n2(x + step / 2 + rng.range(-0.8, 0.8))} ${n2(-h * 1.75)} ${n2(x1)} ${n2(rng.range(-0.7, 0.7))}`;
    x = x1;
  }
  return d;
}

// ---------- the Kartograf's measuring laser (pure) ----------

/** Survey ticks along the ruled line, in units. */
export const TICK_EVERY = 40;
/** The doubled line of a crit: the two lines are this far apart. */
export const CRIT_GAP = 2;

export interface LaserLine {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  crit: boolean;
  /** Skala 1:1 (Kartograf's skill 4): the survey ticks come twice as often. */
  scale?: boolean;
}

export interface LaserPaths {
  /** One ruled line, or two parallel ones `CRIT_GAP` apart on a crit. */
  lines: string[];
  /** The survey ticks, one stroke each, as one path (empty when the rubbed-out line has passed them all). */
  ticks: string;
  /** The tiny crosshair at the target. */
  cross: string;
}

/**
 * The ruled line from the instrument (sx, sy) to (ex, ey), rubbed out from the instrument end: `erase` is the share of the
 * length already gone (0 = whole, 1 = nothing). Ticks sit every TICK_EVERY units from the instrument (half that under Skala 1:1)
 * and go with the part of
 * the line they stood on. The crosshair is at (cx, cy), the target.
 */
export function laserPaths(l: LaserLine, cx: number, cy: number, erase = 0): LaserPaths {
  const dx = l.ex - l.sx;
  const dy = l.ey - l.sy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const from = len * Math.min(1, Math.max(0, erase));
  const lines: string[] = [];
  if (from < len) {
    const offs = l.crit ? [-CRIT_GAP / 2, CRIT_GAP / 2] : [0];
    for (const o of offs) {
      lines.push(`M${n2(l.sx + ux * from + nx * o)} ${n2(l.sy + uy * from + ny * o)}L${n2(l.ex + nx * o)} ${n2(l.ey + ny * o)}`);
    }
  }
  let ticks = '';
  const half = l.crit ? CRIT_GAP / 2 + 3 : 3.5;
  const every = l.scale ? TICK_EVERY / 2 : TICK_EVERY;
  for (let along = every; along < len - 4; along += every) {
    if (along < from) continue;
    const x = l.sx + ux * along;
    const y = l.sy + uy * along;
    ticks += `M${n2(x - nx * half)} ${n2(y - ny * half)}L${n2(x + nx * half)} ${n2(y + ny * half)}`;
  }
  const c = 6;
  const cross = erase >= 1 ? '' : `M${n2(cx - c)} ${n2(cy)}H${n2(cx + c)}M${n2(cx)} ${n2(cy - c)}V${n2(cy + c)}${circleMark(cx, cy, 3)}`;
  return { lines, ticks, cross };
}

const circleMark = (cx: number, cy: number, r: number): string => `M${n2(cx - r)} ${n2(cy)}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0`;

/** "12,4 m": the distance in world units over ten, one decimal, a comma. */
export function laserLabel(metres: number): string {
  return t('heroes.kartograf.distance', { value: (Math.round(metres * 10) / 10).toFixed(1).replace('.', ',') });
}

/** Time the line stays whole, then the time it takes to rub it out from the instrument end, and the label's fade after the hold. */
export const LASER_HOLD_MS = 80;
export const LASER_ERASE_MS = 160;
export const LABEL_FADE_MS = 300;

// ---------- the Nalesnik's slap (pure) ----------

/** The ink slap where the flipped disc lands: a bow across the enemy's near side with two ticks thrown off its ends. */
export function slapPath(a: Aim): string {
  const gap = Math.max(18, Math.min(60, a.dist - 16));
  const cx = a.x + a.ux * gap;
  const cy = a.y + a.uy * gap;
  const nx = -a.uy;
  const ny = a.ux;
  const at = (along: number, across: number): string => `${n2(cx + a.ux * along + nx * across)} ${n2(cy + a.uy * along + ny * across)}`;
  return `M${at(-2, -17)}Q${at(9, 0)} ${at(-2, 17)}M${at(5, -22)}L${at(13, -26)}M${at(5, 22)}L${at(13, 26)}`;
}

// ---------- the record on a figure ----------

export interface AttackAnim extends Aim {
  ranged: boolean;
  /** Clock of the first frame that drew it; null until that frame (the event comes between two renders). */
  t0: number | null;
  /** The ink stroke in the fx layer, once there is one (`ink`: its paths, the last one is the ink). */
  fx: SVGElement | null;
  ink: SVGPathElement[];
  /** The Pralka's drops of ink at the tip of the whip, and whether they are showing. */
  splash: SVGPathElement | null;
  splashOn: boolean;
  /** The Konsultant's ticket card at the tip of the cable. */
  card: SVGGElement | null;
  /** The Kartograf's laser of this attack (drawn by `driveLaser`). */
  laser: LaserSpec | null;
}

const active = new WeakMap<SVGGElement, AttackAnim>();
let fxNode: SVGGElement | null = null;

function fxLayer(): SVGGElement | null {
  if (fxNode?.isConnected) return fxNode;
  const node = typeof document === 'undefined' ? null : document.getElementById('fx');
  fxNode = node instanceof SVGGElement ? node : null;
  return fxNode;
}

function finish(g: SVGGElement, a: AttackAnim): void {
  a.fx?.remove();
  a.fx = null;
  a.ink = [];
  a.splash = null;
  a.card = null;
  if (active.get(g) === a) active.delete(g);
}

/** Start (or restart) the animation of the figure `g`. */
export function beginAttack(g: SVGGElement, x: number, y: number, tx: number, ty: number, ranged: boolean, laser: LaserSpec | null = null): void {
  const old = active.get(g);
  if (old) finish(g, old);
  active.set(g, { ...aimOf(x, y, tx, ty), ranged, t0: null, fx: null, ink: [], splash: null, splashOn: false, card: null, laser });
}

const scratch: { a: AttackAnim | null; t: number } = { a: null, t: 0 };

/**
 * Called by a figure's patch every frame. Returns the live record and the ms since it began, or null when the
 * figure is not attacking (or just finished: the caller then puts its parts back). The result object is reused.
 */
export function attackAt(g: SVGGElement, now: number, durMs: number): { a: AttackAnim; t: number } | null {
  const a = active.get(g);
  if (!a) return null;
  if (a.t0 === null || now < a.t0) a.t0 = now;
  const t = now - a.t0;
  if (t >= durMs) {
    finish(g, a);
    return null;
  }
  scratch.a = a;
  scratch.t = t;
  return scratch as { a: AttackAnim; t: number };
}

/** Show the visible part [erase, draw] (0..1 of the length) of a path that has pathLength="1". */
export function setStroke(node: Element, draw: number, erase: number): void {
  const visible = Math.max(0.0005, draw - erase);
  node.setAttribute('stroke-dasharray', `${Math.round(visible * 1000) / 1000} 3`);
  node.setAttribute('stroke-dashoffset', String(Math.round(-erase * 1000) / 1000));
}

/** The one-stroke ink marks that belong to a hero's attack, drawn in the fx layer. */
export function driveHeroStroke(a: AttackAnim, stroke: 'whip' | 'slap' | undefined, draw: number, erase: number): void {
  if (!stroke) return;
  if (draw <= 0 || erase >= 1) {
    a.fx?.remove();
    a.fx = null;
    a.ink = [];
    a.splash = null;
    return;
  }
  if (!a.fx) {
    const layer = fxLayer();
    if (!layer) return;
    let root: SVGElement;
    if (stroke === 'whip') {
      // the stroke is laid over a slightly wider stroke of bare paper, so it reads on top of the figures it crosses
      const d = whipPath(a);
      const back = el('path', { d, pathLength: 1, 'stroke-width': 11.5, class: 'attack-ink-back' });
      back.style.stroke = 'var(--sheet)';
      const front = el('path', { d, pathLength: 1, 'stroke-width': 5.6, class: 'attack-ink' });
      // the splash: three drops thrown off the tip once the lash has landed
      const drops = whipSplash(a);
      const splash = el('path', { d: drops.map(([x, y]) => `M${x} ${y}h.01`).join(''), 'stroke-width': 5.2, class: 'attack-ink' });
      splash.style.display = 'none';
      root = el('g', {}, [back, front, splash]);
      a.ink = [back, front];
      a.splash = splash;
      a.splashOn = false;
    } else {
      // the slap: the same two strokes (paper under, ink over), one path with the ticks
      const d = slapPath(a);
      const back = el('path', { d, pathLength: 1, 'stroke-width': 12, class: 'attack-ink-back' });
      back.style.stroke = 'var(--sheet)';
      const front = el('path', { d, pathLength: 1, 'stroke-width': 6, class: 'attack-ink' });
      root = el('g', {}, [back, front]);
      a.ink = [back, front];
    }
    layer.append(root);
    a.fx = root;
    // a figure that vanishes mid-attack never calls finish: this removes the stroke anyway
    tween(1, () => undefined, { delay: 700, done: () => root.remove() });
  }
  for (const path of a.ink) setStroke(path, draw, erase);
  if (stroke === 'whip') {
    const on = draw >= 1 && erase < 0.5;
    if (a.splash && on !== a.splashOn) {
      a.splashOn = on;
      a.splash.style.display = on ? '' : 'none';
    }
  }
}

/** A small ticket card, paper-filled, at the origin (the drawing of the thrown card, enlarged). */
function ticketCard(): SVGGElement {
  const sheet = el('path', { d: 'M-4.5-3.5H2.5L5 -1V3.5H-4.5Z', 'stroke-width': 1.1 });
  sheet.style.fill = 'var(--sheet)';
  return el('g', {}, [sheet, el('path', { d: 'M2.5-3.5V-1H5M-2.5 0H2M-2.5 2H1', 'stroke-width': 1 })]);
}

/**
 * The Konsultant's cable: a lash from the hand `hand` (world) to the target, the tip out over 90 ms and home over 120, and
 * the ticket card stuck at the tip at the moment of the hit. One group in the fx layer, attributes only per frame.
 */
export function driveLash(a: AttackAnim, pose: HeroPose, t: number, hand: Vec): void {
  if (pose.lash <= 0) {
    a.fx?.remove();
    a.fx = null;
    a.ink = [];
    a.card = null;
    return;
  }
  if (!a.fx) {
    const layer = fxLayer();
    if (!layer) return;
    const back = el('path', { 'stroke-width': 9.5, class: 'attack-ink-back' });
    back.style.stroke = 'var(--sheet)';
    const front = el('path', { 'stroke-width': 4, class: 'attack-ink' });
    const card = ticketCard();
    card.style.display = 'none';
    const root = el('g', {}, [back, front, card]);
    layer.append(root);
    a.fx = root;
    a.ink = [back, front];
    a.card = card;
    tween(1, () => undefined, { delay: 700, done: () => root.remove() });
  }
  const { d } = lashPath(hand, { x: a.tx, y: a.ty }, pose.lash, t);
  for (const path of a.ink) path.setAttribute('d', d);
  const card = a.card;
  if (card) {
    card.style.display = pose.card ? '' : 'none';
    if (pose.card) {
      // the card sits on the target (where the tip arrived), turned along the lash, mirrored when the lash goes left
      const deg = (Math.atan2(a.ty - hand.y, a.tx - hand.x) * 180) / Math.PI;
      const left = a.tx < hand.x;
      card.setAttribute('transform', `translate(${n2(a.tx)} ${n2(a.ty)}) rotate(${n2(deg)})${left ? ' scale(1 -1)' : ''} scale(2.6)`);
    }
  }
}

// ---------- the Petlowiec's remark landing ----------

/** The remarks in flight (their `<g>`) and where each was last drawn; a hit near one turns it into a struck-out word. */
const flying = new Map<SVGGElement, Vec>();
const LAND_RANGE = 110;

export function trackRemark(g: SVGGElement, x: number, y: number): void {
  if (flying.size > 12) for (const k of flying.keys()) if (!k.isConnected) flying.delete(k);
  const at = flying.get(g);
  if (at) {
    at.x = x;
    at.y = y;
  } else flying.set(g, { x, y });
}

/** A hit at (x, y): the nearest remark in flight lands there as a tiny word with a red line through it. */
export function landRemark(x: number, y: number): boolean {
  let best: SVGGElement | null = null;
  let bd = LAND_RANGE;
  for (const [g, at] of flying) {
    if (!g.isConnected) {
      flying.delete(g);
      continue;
    }
    const d = Math.hypot(at.x - x, at.y - y);
    if (d < bd) {
      bd = d;
      best = g;
    }
  }
  if (!best) return false;
  flying.delete(best);
  struckWord(x, y - 14, Math.round(x * 31 + y * 17));
  return true;
}

/** The scribble that hit, small, crossed out with the editor's pen; it stays a moment and fades. */
function struckWord(x: number, y: number, seed: number): void {
  const layer = fxLayer();
  if (!layer) return;
  const rng = createRng(seed);
  const word = el('path', { d: scribblePath(rng, 3, 19, 5), 'stroke-width': 1.4, class: 'attack-ink' });
  const line = el('path', { d: `M-12 ${n2(rng.range(1, 2.5))}L12 ${n2(rng.range(-5, -3.5))}`, 'stroke-width': 1.5, pathLength: 1 });
  line.style.stroke = 'var(--accent)';
  line.style.strokeDasharray = '1 2';
  line.style.strokeDashoffset = '1';
  const g = el('g', { transform: `translate(${n2(x)} ${n2(y)}) rotate(${n2(rng.range(-8, 4))})` }, [word, line]);
  layer.append(g);
  tween(110, (p) => (line.style.strokeDashoffset = String(1 - p)), { ease: easeOut, delay: 40 });
  tween(380, (p) => (g.style.opacity = String(1 - p)), { delay: 520, done: () => g.remove() });
}

// ---------- the Kartograf's laser on the page ----------

/** What the laser needs to be drawn: the line, the target, the distance in metres. */
export interface LaserSpec extends LaserLine {
  tx: number;
  ty: number;
  metres: number;
}

interface LaserNodes {
  /** Bare paper under the line, so that it reads over the figures it crosses. */
  back: SVGPathElement;
  lines: SVGPathElement[];
  ticks: SVGPathElement;
  cross: SVGPathElement;
  text: SVGTextElement;
  underline: SVGPathElement | null;
}

const laserNodes = new WeakMap<AttackAnim, LaserNodes>();

/** How long the whole thing lives: the hold, then the longer of the rub-out and the label's fade. */
export const LASER_TOTAL_MS = LASER_HOLD_MS + Math.max(LASER_ERASE_MS, LABEL_FADE_MS);

/**
 * The Kartograf's laser, `t` ms into the attack (game time, like the pose): one straight ruled ink line from the instrument to
 * the target, there at once, 3.4 units wide on bare paper, survey ticks every 40 units, a tiny crosshair at the target and a handwritten distance
 * beside it. After the hold the line is rubbed out from the instrument end over 160 ms and the label fades over 300. A crit
 * lays a second line against it and underlines the label. Attributes only; the group lives in the fx layer until the attack record ends.
 */
export function driveLaser(a: AttackAnim, t: number): void {
  const laser = a.laser;
  if (!laser) return;
  let n = laserNodes.get(a);
  if (!n) {
    const layer = fxLayer();
    if (!layer) return;
    const first = laserPaths(laser, laser.tx, laser.ty, 0);
    const back = el('path', { d: first.lines[0] ?? '', 'stroke-width': laser.crit ? 10 : 8.4, class: 'attack-ink-back' });
    back.style.stroke = 'var(--sheet)';
    const lines = first.lines.map((d) => el('path', { d, 'stroke-width': 3.4, class: 'attack-ink' }));
    const ticks = el('path', { d: first.ticks, 'stroke-width': 2.6, class: 'attack-ink' });
    const cross = el('path', { d: first.cross, 'stroke-width': 2.8, class: 'attack-ink' });
    const left = laser.ex < laser.sx;
    const label = laserLabel(laser.metres);
    // beside the far end of the measured distance: past the target, clear of its drawing, a little above the line
    const reach = 30;
    const dl = Math.hypot(laser.ex - laser.sx, laser.ey - laser.sy) || 1;
    const lx = laser.tx + ((laser.ex - laser.sx) / dl) * reach;
    const ly = laser.ty + ((laser.ey - laser.sy) / dl) * reach - 9;
    const text = el('text', { class: 't-note', x: n2(lx), y: n2(ly), 'text-anchor': left ? 'end' : 'start', transform: `rotate(-4 ${n2(lx)} ${n2(ly)})` }, [label]);
    text.style.fontSize = '13px';
    let underline: SVGPathElement | null = null;
    if (laser.crit) {
      const w = label.length * 5.6;
      const x0 = left ? lx - w : lx;
      underline = el('path', { d: `M${n2(x0)} ${n2(ly + 2.5)}Q${n2(x0 + w / 2)} ${n2(ly + 4)} ${n2(x0 + w)} ${n2(ly + 2)}`, 'stroke-width': 2, class: 'attack-ink' });
    }
    const root = el('g', {}, [back, ...lines, ticks, cross, text, ...(underline ? [underline] : [])]);
    layer.append(root);
    a.fx = root;
    n = { back, lines, ticks, cross, text, underline };
    laserNodes.set(a, n);
  }
  const erase = clamp01((t - LASER_HOLD_MS) / LASER_ERASE_MS);
  const now = laserPaths(laser, laser.tx, laser.ty, erase);
  n.back.setAttribute('d', now.lines[0] ?? '');
  n.lines.forEach((ln, i) => ln.setAttribute('d', now.lines[i] ?? ''));
  n.ticks.setAttribute('d', now.ticks);
  n.cross.setAttribute('d', now.cross);
  const fade = String(1 - clamp01((t - LASER_HOLD_MS) / LABEL_FADE_MS));
  n.text.style.opacity = fade;
  if (n.underline) n.underline.style.opacity = fade;
}

// ---------- the bus ----------

/** `attack:started` -> the attacker's figure starts moving. The one place this event becomes a picture. */
export function bindAttackFx(bus: Bus, views: Views): () => void {
  const offs = [
    bus.on('attack:started', (ev) => {
      const g = views.get(ev.attackerId);
      if (g) beginAttack(g, ev.x, ev.y, ev.tx, ev.ty, ev.ranged, ev.laser ? { ...ev.laser, tx: ev.tx, ty: ev.ty } : null);
    }),
    // the Petlowiec's remark lands: the scribble becomes a struck-out word on the enemy
    bus.on('enemy:hit', (ev) => {
      landRemark(ev.x, ev.y);
      // the struck figure recoils (render/enemyFigures.ts reads the record in its patch)
      const g = views.get(ev.id);
      if (g) beginRecoil(g, ev.crit);
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
