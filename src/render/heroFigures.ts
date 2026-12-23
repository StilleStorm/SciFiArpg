/**
 * Hero figures in the manner of Mroz: spindly, assembled from small parts, hatched. About 64 world units tall,
 * origin near the middle of the body. Legs swap between two frames (patch); nothing is rebuilt per frame.
 * Also the builders for summons (a dotted copy "z innej petli"), projectiles (a short ink dash), and a wrapper
 * that draws an enemy with `copyOf` as the hero it copies.
 */
import { createRng } from '../core/rng';
import type { Enemy, Player, Projectile, Summon } from '../entities/types';
import { circlePath, dyed, hide, restMotion, setPart, syncInner, type DriveFx, type FigureDef, type HeroFigure, type Parts, type PartDef, type PartName, type RigDef, type Walker } from '../heroes/figureKit';
import { BREATH_POSE_MS, breathScale, FIDGET_POSE_MS, recoilAt, REST_WALK, START_LEAN, STOP_LEAN, WALK_POSE_MS, WALK_TWEENS, walkBetween, type HeroPose } from '../heroes/poseKit';
import { heroById, type HeroId } from '../heroes/registry';
import { t } from '../i18n';
import { DODGE_S } from '../systems/dodge';
import { attackAt, type AttackAnim, driveHeroStroke, driveLash, driveLaser, scribblePath, setStroke, trackRemark } from './attackFx';
import { appendParts, buildMoon, patchMoon } from './heroFx';
import { el, n2 } from './svg';
import { setDepth, type Builder } from './view';
import '../ui/forms.css';

const LEG_PERIOD_MS = 150;
/** Heroes, summons and hero copies are drawn this much larger on the page (the profile card keeps 1). */
export const HERO_SCALE = 1.25;

/**
 * Line weights of a hero drawing, in world units after every scale (a css px at the portrait zoom): the contour, and the inner
 * detail (faces, rivets, buttons, typed lines). DESIGN 3.2 asks 1.25 to 2.5; the figure's own scale is divided out, so every
 * hero is drawn by the same pen whatever its size (L1 H2, R8; ART-direction 2.1: 2.4 and 1.3).
 */
export const HERO_CONTOUR_PX = 3;
export const HERO_DETAIL_PX = 1.6;
/** A figure without a rig recoils about this point under it, figure units. */
const LEGACY_FEET = 17;
const PAPER = 'var(--paper)';
/** The cut-out edge of the figure, figure units. */
const CUT_RIM = 8;
const INK = 'var(--ink)';

const parts = new WeakMap<SVGGElement, Parts>();

/** The render-layer calls a hero's `drive` may make (heroes/figureKit.ts). */
const DRIVE_FX: DriveFx = { driveLash, driveLaser, setStroke };

/** The lists of a drawing in the order of ART-direction 2.4: paper, hatch, contour, detail, ink shapes, dots. */
function appendInk(g: SVGGElement, def: FigureDef | PartDef, detailW: string): void {
  for (const d of def.paper ?? []) g.append(el('path', { d, class: 'cut', stroke: 'none', style: 'stroke: none' }));
  for (const [d, colour] of def.dyes ?? []) g.append(el('path', { d, ...dyed(colour) }));
  for (const d of def.hatch ?? []) g.append(el('path', { d, fill: 'url(#hatch)', stroke: 'none' }));
  for (const [cx, cy, r] of def.hatchCircles ?? []) g.append(el('path', { d: circlePath(cx, cy, r), fill: 'url(#hatch)', stroke: 'none' }));
  for (const d of def.body ?? []) g.append(el('path', { d }));
  for (const [cx, cy, r] of def.circles ?? []) g.append(el('path', { d: circlePath(cx, cy, r) }));
  for (const d of def.detail ?? []) g.append(el('path', { d, 'stroke-width': detailW }));
  for (const d of def.ink ?? []) g.append(el('path', { d, fill: INK, 'stroke-width': detailW }));
  for (const d of def.dots ?? []) g.append(el('path', { d }));
}

/** The cut edge of a list of silhouettes. */
const rimGroup = (paper: readonly string[] | undefined): SVGGElement => el('g', {}, (paper ?? []).map((d) => el('path', { d, class: 'cut', 'stroke-width': CUT_RIM })));

/**
 * The cut edges of a rigged figure, laid behind everything: the torso's, and each part's inside the edge of what carries it. Drawn
 * with the parts they cut white gaps into the body.
 */
function layRims(inner: SVGGElement, def: FigureDef, named: Partial<Record<PartName, SVGGElement>>): Partial<Record<PartName, SVGGElement>> {
  const rims: Partial<Record<PartName, SVGGElement>> = { torso: rimGroup(def.paper) };
  const entries = Object.entries(def.parts ?? {}) as [PartName, PartDef][];
  for (const [name, part] of entries) if (part.paper) rims[name] = rimGroup(part.paper);
  const root = el('g', { class: 'rims' });
  for (const name of Object.keys(rims) as PartName[]) {
    const g = rims[name];
    if (!g) continue;
    const carrier = named[name]?.parentElement?.dataset['part'] as PartName | undefined;
    (name !== 'torso' && carrier && rims[carrier] ? rims[carrier] : root).append(g);
  }
  inner.prepend(root);
  return rims;
}

function buildPart(name: PartName, def: PartDef, detailW: string): SVGGElement {
  const g = el('g', { 'data-part': name });
  appendInk(g, def, detailW);
  if (def.tail) g.append(el('g', { 'data-tail': 1, 'stroke-width': detailW }, def.tail.map((d) => el('path', { d }))));
  return g;
}

/** The shield: a ring of foam bubbles around the washing machine. */
function foamGroup(): SVGGElement {
  const g = el('g', { class: 'foam' });
  const rng = createRng(0xf0a);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rng.range(-0.1, 0.1);
    const rr = rng.range(27, 32);
    g.append(el('circle', { cx: n2(Math.cos(a) * rr), cy: n2(-4 + Math.sin(a) * rr * 0.95), r: n2(rng.range(3, 5.6)) }));
  }
  for (let i = 0; i < 4; i++) g.append(el('circle', { cx: n2(rng.range(-22, 22)), cy: n2(rng.range(-24, 16)), r: n2(rng.range(1.2, 2.4)) }));
  g.style.display = 'none';
  return g;
}

export interface FigureOpts {
  /** Drawn in dotted line (a summon, "z innej petli"). */
  dotted?: boolean;
  /** Add the foam shield group (the player). */
  foam?: boolean;
  /** Caption written under the figure (kept upright when the figure faces left). */
  caption?: string;
  /** Extra size factor (HERO_SCALE on the page). */
  size?: number;
  /** The red ring on the ground under the player's own figure: which one is mine is seen at a glance. */
  mark?: boolean;
}

/** The ground tick (ART-direction 2.7): two short strokes under the feet, in the detail pen; it never moves. */
function groundTick(rig: RigDef): string {
  const [x0, x1] = rig.span;
  const y = rig.feet + 1.3;
  const w = x1 - x0;
  return `M${n2(x0 - 2)} ${n2(y)}h${n2(w + 4)}M${n2(x0 + w * 0.3)} ${n2(y + 2.5)}h${n2(w * 0.55)}`;
}

/**
 * One hero figure as a `<g>`. With a rig (FigureDef.rig) it is `under > fig > legs + torso + head + arm > over`, every body
 * carrying its paper under the wash and the ink; without one it is the drawing of before ART-1. `patchFigure` moves it.
 */
export function buildHeroFigure(heroId: HeroId, opts: FigureOpts = {}): SVGGElement {
  const figure = heroById(heroId).figure;
  const def: FigureDef = figure.def;
  const rig = def.rig;
  const g = el('g', { class: `hero hero-${heroId}${opts.dotted ? ' fig-dotted' : ''}` });
  const sc = def.scale * (opts.size ?? 1);
  const inner = el('g', { class: 'fig', transform: `scale(${n2(sc)})`, 'stroke-width': n2(HERO_CONTOUR_PX / sc) });
  const detailW = n2(HERO_DETAIL_PX / sc);
  const feetY = (rig ? rig.feet : LEGACY_FEET) * sc;
  g.append(el('ellipse', { class: opts.mark ? 'ground-shade hero-mark' : 'ground-shade', cx: 0, cy: n2(feetY), rx: 38, ry: 13 }));
  if (rig) g.append(el('g', { 'data-part': 'under', transform: `scale(${n2(sc)})`, 'stroke-width': detailW }, [el('path', { d: groundTick(rig) })]));
  g.append(inner);
  const mkLegs = (): SVGPathElement[] => [0, 1].map((i) => el('path', { 'data-leg': i, d: def.legs[0][i as 0 | 1], ...(def.legDye ? { ...dyed(def.legDye[i as 0 | 1]), stroke: INK } : def.legHatch ? { fill: 'url(#hatch)' } : rig ? { fill: PAPER } : {}) }));
  const legDetailDef = def.legDetail;
  const mkLegDetail = (): SVGPathElement[] => (legDetailDef ? [0, 1].map((i) => el('path', { 'data-legd': i, d: legDetailDef[0][i as 0 | 1], 'stroke-width': detailW })) : []);
  let legs: SVGPathElement[] = [];
  let legDetail: SVGPathElement[] = [];
  let torso: SVGGElement | null = null;
  if (rig) {
    // the legs stand behind the torso, whose paper covers the hips
    legs = mkLegs();
    legDetail = mkLegDetail();
    torso = el('g', { 'data-part': 'torso' });
    inner.append(...legs, ...legDetail, torso);
  }
  const host = torso ?? inner;
  for (const [cx, cy, r] of def.echo ?? []) host.append(el('path', { d: circlePath(cx, cy, r), 'stroke-dasharray': '1.5 2.5', 'stroke-width': detailW }));
  appendInk(host, rig ? def : { ...def, paper: [] }, detailW);
  if (!rig) inner.dataset['part'] = 'body';
  const named: Partial<Record<PartName, SVGGElement>> = {};
  for (const [name, partDef] of Object.entries(def.parts ?? {}) as [PartName, PartDef][]) {
    const part = buildPart(name, partDef, detailW);
    named[name] = part;
    (torso && partDef.in === 'torso' ? torso : inner).append(part);
  }
  if (torso) named.torso = torso;
  let rim: SVGPathElement | null = null;
  const extras = figure.build?.(inner, named);
  if (extras?.rim) rim = extras.rim;
  let speech: SVGGElement | null = null;
  const speechPaths: SVGPathElement[] = [];
  if (extras?.speech) {
    speech = extras.speech;
    speechPaths.push(...(extras.speechPaths ?? []));
  }
  if (!rig) {
    legs = mkLegs();
    legDetail = mkLegDetail();
    inner.append(...legs, ...legDetail);
  }
  const rims = rig ? layRims(inner, def, named) : {};
  const foam = opts.foam ? foamGroup() : null;
  if (foam) inner.append(foam);
  let over: SVGGElement | null = null;
  if (rig) {
    over = el('g', { 'data-part': 'over' });
    g.append(over);
  }
  let caption: SVGTextElement | null = null;
  if (opts.caption) {
    caption = el('text', { class: 't-caption', x: 0, y: Math.round(36 * (opts.size ?? 1)) }, [opts.caption]);
    (over ?? g).append(caption);
  }
  const tail = named.cable?.querySelector<SVGGElement>('[data-tail]') ?? null;
  const motion = restMotion();
  motion.rot = rig?.stance ?? 0;
  motion.py = rig ? rig.feet : LEGACY_FEET;
  const p: Parts = { inner, torso, over, motion, named, rims, tail, speech, speechPaths, bob: 0, lx: 0, ly: 0, sig: {}, posed: false, legs, legDetail, foam, caption, heroId, scale: sc, rim, pancake: { squash: 1, roll: 0, flip: 1, lastMs: 0, px: null, py: null } };
  // ART 2.7: the figure layer is ordered by the y of the feet (render/view.ts); the hero's feet are this far under its position
  // the player's own figure lies over everybody and their bubbles: in a crowd it is the one thing that must be found
  setDepth(g, (rig ? rig.feet : LEGACY_FEET) * sc, opts.mark ? 2 : 0);
  parts.set(g, p);
  syncInner(p);
  return g;
}

/**
 * The auto-attack animation of the hero's own drawing (render/attackFx.ts has the timing; the hero's figure.ts has the pose and
 * the moves of its parts): the pose of this frame, or null when no attack is on (the first frame after one puts the parts
 * back). Sets the lurch; `patchFigure` then poses the rig and hands the pose to the figure's `drive`.
 */
const liveCtx: { a: AttackAnim | null; t: number } = { a: null, t: 0 };
function attackPose(g: SVGGElement, p: Parts, figure: HeroFigure, timeMs: number): HeroPose | null {
  const live = attackAt(g, timeMs, figure.attackMs);
  if (!live) {
    liveCtx.a = null;
    if (!p.posed) return null;
    p.posed = false;
    p.pancake.flip = 1;
    p.lx = 0;
    p.ly = 0;
    p.motion.arot = 0;
    p.motion.key = -1;
    for (const name of ['arm', 'ticket', 'drum', 'door', 'instrument', 'head'] as const) setPart(p, name, p.named[name], '');
    const ticket = p.named.ticket;
    if (ticket) hide(ticket, false);
    if (p.rims.ticket) hide(p.rims.ticket, false);
    if (p.tail) hide(p.tail, false);
    if (p.speech) {
      hide(p.speech, true);
      setPart(p, 'speech', p.speech, '');
    }
    return null;
  }
  p.posed = true;
  liveCtx.a = live.a;
  liveCtx.t = live.t;
  return figure.pose(live.t);
}

const legTf = (deg: number, lift: number, hip: readonly [number, number]): string =>
  deg === 0 && lift === 0 ? '' : `${lift === 0 ? '' : `translate(0 ${n2(-lift)}) `}rotate(${n2(deg)} ${hip[0]} ${hip[1]})`;

/** The torso: a sideways shudder, the walk's lean about the hips, the breath or the attack's squash about the feet. */
function torsoTf(rig: RigDef, shake: number, lean: number, sx: number, sy: number): string {
  let tf = shake === 0 ? '' : `translate(${n2(shake)} 0)`;
  if (lean !== 0) tf += `rotate(${n2(lean)} 0 ${rig.hips[1][1]})`;
  if (sx !== 1 || sy !== 1) tf += `translate(0 ${rig.feet}) scale(${n2(sx)} ${n2(sy)}) translate(0 ${-rig.feet})`;
  return tf;
}

/**
 * The rig's held poses (ART-direction 2.8): idle breath (8 poses, the head one pose late), the figure's fidget, the four walk
 * poses with their weight, the lean of a start and of a stop, and the squash of an attack. Everything but the attack's squash is
 * written only when the pose index changes; `fig` itself is written by `syncInner` at the end of `patchFigure`.
 */
function poseRig(e: Walker, p: Parts, figure: HeroFigure, rig: RigDef, timeMs: number, atk: HeroPose | null, side: 1 | -1): void {
  const m = p.motion;
  if (e.moving !== m.moving) {
    m.turnMs = timeMs;
    m.moving = e.moving;
  }
  const now = timeMs + m.seed;
  const poseMs = rig.poseMs ?? WALK_POSE_MS;
  const turn = timeMs - m.turnMs < poseMs ? 1 : 0;
  const walk = e.moving ? Math.floor((now * WALK_TWEENS) / poseMs) % (4 * WALK_TWEENS) : -1;
  let breath = 0;
  let fid = -1;
  const fd = figure.fidget;
  if (!e.moving && !atk) {
    breath = Math.floor(now / BREATH_POSE_MS) % 8;
    if (fd) {
      // every 4 to 7 s, by the figure's own clock
      const period = 4000 + ((m.seed * 7) % 3000);
      const into = (now % period) - (period - fd.poses * FIDGET_POSE_MS);
      if (into >= 0) fid = Math.min(fd.poses - 1, Math.floor(into / FIDGET_POSE_MS));
    }
  }
  if (atk) {
    m.arot = atk.lean * side;
    setPart(p, 'torso', p.torso, torsoTf(rig, 0, 0, atk.squashX, atk.squashY));
  }
  const key = walk + 1 + 64 * breath + 512 * (fid + 1) + 65536 * turn + 131072 * (atk ? 1 : 0);
  if (key === m.key) return;
  m.key = key;
  const w = walk >= 0 ? walkBetween(rig.gait ?? 'stalk', walk / WALK_TWEENS) : REST_WALK;
  setPart(p, 'legL', p.legs[0], legTf(w.legL, w.liftL, rig.hips[0]));
  setPart(p, 'legR', p.legs[1], legTf(w.legR, w.liftR, rig.hips[1]));
  if (p.legDetail.length > 0) {
    setPart(p, 'legdL', p.legDetail[0], legTf(w.legL, w.liftL, rig.hips[0]));
    setPart(p, 'legdR', p.legDetail[1], legTf(w.legR, w.liftR, rig.hips[1]));
  }
  let shake = 0;
  if (fd) {
    if (fid >= 0) {
      m.fidgeting = true;
      shake = fd.pose(p, fid);
    } else if (m.fidgeting) {
      m.fidgeting = false;
      fd.pose(p, -1);
    }
  }
  const sy = atk || e.moving ? 1 : breathScale(breath);
  if (!atk) {
    setPart(p, 'torso', p.torso, torsoTf(rig, shake, w.lean, 1, sy));
    // the arm rides on the shoulder as the torso breathes and swings against the lead leg; the head follows one pose late
    const sh = rig.shoulder;
    if (sh) {
      const rise = (sh[1] - rig.feet) * (sy - 1);
      setPart(p, 'arm', p.named.arm, rise === 0 && w.arm === 0 ? '' : `translate(${n2(shake)} ${n2(rise)}) rotate(${n2(w.arm)} ${sh[0]} ${sh[1]})`);
    }
    const neck = rig.neck;
    if (neck) {
      const late = e.moving ? (walkBetween(rig.gait ?? 'stalk', walk / WALK_TWEENS + 3).bob - w.bob) * 0.5 : (neck[1] - rig.feet) * (breathScale(breath + 7) - 1);
      setPart(p, 'head', p.named.head, late === 0 ? '' : `translate(0 ${n2(late)})`);
    }
  } else {
    // the attack's `drive` owns the arm and the head; they start from rest
    if (rig.shoulder) setPart(p, 'arm', p.named.arm, '');
    if (rig.neck) setPart(p, 'head', p.named.head, '');
  }
  p.bob = w.bob;
  m.rot = (rig.stance ?? 0) + w.rock + (turn ? (e.moving ? START_LEAN : STOP_LEAN) : 0);
  m.px = w.rock === 0 ? 0 : rig.hips[w.plant][0];
  m.py = rig.feet;
}

/** The figure before ART-1: two leg frames swapped every 150 ms and a bob of one unit. */
function poseLegacy(e: Walker, g: SVGGElement, p: Parts, def: FigureDef, timeMs: number): void {
  const phase = e.moving ? Math.floor(timeMs / LEG_PERIOD_MS) % 2 : 0;
  if (g.dataset['phase'] === String(phase)) return;
  g.dataset['phase'] = String(phase);
  const frame = def.legs[phase as 0 | 1];
  p.legs.forEach((leg, i) => leg.setAttribute('d', frame[i as 0 | 1]));
  const dframe = def.legDetail?.[phase as 0 | 1];
  if (dframe) p.legDetail.forEach((leg, i) => leg.setAttribute('d', dframe[i as 0 | 1]));
  p.bob = phase ? -1 : 0;
}

/** The red tick of a recoil: two strokes of 8 units in Racja ink beside the head (ART-direction 2.8), in world units. */
const TICK_D = 'M0 0l6.2-5M4.6 2.6l7.6-2.4';

/**
 * Exported for the binding to `player:hit` (integrator): the hero figure `g` recoils from a blow. (ux, uy) is the unit direction
 * away from the attacker in world space; (0, 0) recoils against the way the figure faces. Costs nothing until the next
 * `patchFigure`, which plays it from the render clock: `fig` 3 units away and 5 degrees (a crit: 5 and 8) held 80 ms, home in
 * 120, with a red tick beside the head drawn in 40 ms and rubbed out by 240, and the figure's own `flinch` while it is held.
 */
export function recoilHero(g: SVGGElement, ux: number, uy: number, crit = false): void {
  const p = parts.get(g);
  if (!p) return;
  p.motion.recoil = { t0: null, ux, uy, crit };
}

function driveRecoil(e: Walker, g: SVGGElement, p: Parts, figure: HeroFigure, timeMs: number): void {
  const m = p.motion;
  const r = m.recoil;
  if (!r) return;
  if (r.t0 === null) r.t0 = timeMs;
  const k = recoilAt(timeMs - r.t0, r.crit);
  const held = k !== null && k.held;
  if (held !== m.flinching) {
    m.flinching = held;
    figure.flinch?.(p, held);
  }
  if (!k) {
    m.recoil = null;
    m.ox = 0;
    m.oy = 0;
    m.rrot = 0;
    m.tickSig = -1;
    if (m.tick) hide(m.tick, true);
    return;
  }
  // `fig` lives in the figure's own frame, which is mirrored when it faces left
  const face = e.facing ?? 1;
  const lux = r.ux === 0 && r.uy === 0 ? -1 : r.ux * face;
  m.ox = lux * k.dist;
  m.oy = r.uy * k.dist;
  m.rrot = (lux < 0 ? -1 : 1) * k.rot;
  const sig = k.draw * 8 + k.erase;
  if (sig === m.tickSig) return;
  m.tickSig = sig;
  if (!m.tick) {
    const at = figure.def.rig?.tick ?? [9, -LEGACY_FEET - 6];
    m.tick = el('path', { d: TICK_D, pathLength: 1, 'stroke-width': 2, transform: `translate(${n2(at[0] * p.scale)} ${n2(at[1] * p.scale)})`, style: 'stroke: var(--accent)' });
    (p.over ?? g).append(m.tick);
  }
  hide(m.tick, false);
  setStroke(m.tick, k.draw, k.erase);
}

/** The rig's poses, the attack, the recoil, foam, suspension, caption direction. Attribute writes only when something changed. */
export function patchFigure(e: Walker, g: SVGGElement, timeMs: number): void {
  const p = parts.get(g);
  if (!p) return;
  const figure = heroById(p.heroId).figure;
  const m = p.motion;
  // every figure keeps its own time: the phase comes from the entity id, never from a roll
  if (m.seed < 0) m.seed = ((Number(g.dataset['id']) || 0) * 137) % 2000;
  const pose = attackPose(g, p, figure, timeMs);
  const a = liveCtx.a;
  // the figure is mirrored as a whole when it faces left: the target's direction in the figure's own frame
  const lux = a ? a.ux * (e.facing ?? 1) : 1;
  const side = lux < 0 ? -1 : 1;
  if (pose && a) {
    p.lx = lux * pose.lurch;
    p.ly = a.uy * pose.lurch;
  }
  const rig = figure.def.rig;
  if (rig) poseRig(e, p, figure, rig, timeMs, pose, side);
  else poseLegacy(e, g, p, figure.def, timeMs);
  driveRecoil(e, g, p, figure, timeMs);
  if (pose && a) {
    figure.drive?.({ e, p, pose, a, t: liveCtx.t, lux, side, fx: DRIVE_FX });
    driveHeroStroke(a, figure.stroke, pose.draw, pose.erase);
  }
  // the side-step: a low leap, the whole figure thrown over in its direction (systems/dodge.ts)
  const dg = (e as Partial<Player>).dodge;
  const du = dg && dg.t < DODGE_S ? dg.t / DODGE_S : -1;
  if (du >= 0 || m.drot !== 0) {
    const arc = du >= 0 ? Math.sin(Math.PI * du) : 0;
    m.drot = du >= 0 && dg ? 26 * arc * (dg.dx * (e.facing ?? 1) >= 0 ? 1 : -1) : 0;
    p.ly = du >= 0 ? -16 * arc : 0;
  }
  if (m.srot !== m.rot + m.arot + m.rrot + m.drot || m.sx !== p.lx + m.ox || m.sy !== p.ly + p.bob + m.oy || m.spx !== m.px) {
    m.srot = m.rot + m.arot + m.rrot + m.drot;
    m.sx = p.lx + m.ox;
    m.sy = p.ly + p.bob + m.oy;
    m.spx = m.px;
    syncInner(p);
  }
  figure.patch?.(e, p, timeMs);
  if (p.foam) {
    const on = (e.shield ?? 0) > 0;
    if (g.dataset['foam'] !== String(on)) {
      g.dataset['foam'] = String(on);
      p.foam.style.display = on ? '' : 'none';
    }
  }
  const sus = e.suspended === true;
  if (g.dataset['sus'] !== String(sus)) {
    g.dataset['sus'] = String(sus);
    g.classList.toggle('suspended', sus);
  }
  if (p.caption && e.facing !== undefined && g.dataset['face'] !== String(e.facing)) {
    g.dataset['face'] = String(e.facing);
    p.caption?.setAttribute('transform', e.facing < 0 ? 'scale(-1 1)' : '');
  }
}

// ---------- builders ----------

export const playerBuilder: Builder<Player> = {
  create: (e) => buildHeroFigure(e.heroId, { foam: heroById(e.heroId).figure.foam === true, size: HERO_SCALE, mark: true }),
  // the recoil is driven from `player:hit` (render/bindings.ts -> recoilHero)
  patch: (e, g, timeMs) => patchFigure(e, g, timeMs),
  drawInMs: 0,
};

/** Hero-drawn summons that are drawn larger than their parts (no dotted radius among them). */
const SUMMON_SCALE: Readonly<Record<string, number>> = { chair: 1.35, phone: 1.35 };

export const summonBuilder: Builder<Summon> = {
  create: (e) => {
    if (e.variant === 'moon') return buildMoon(e);
    const things = heroById(e.heroId).figure.summonParts?.(e);
    if (things) {
      const thing = el('g', { class: `summon-${e.variant}` });
      // the chair and the phone read small beside the hero at play zoom (S28): drawn 1.35 times larger, about his own height
      const k = SUMMON_SCALE[e.variant];
      if (k !== undefined) {
        const inner = el('g', { transform: `scale(${k})` });
        appendParts(inner, things);
        thing.append(inner);
      } else appendParts(thing, things);
      return thing;
    }
    const opts: FigureOpts = { dotted: true, size: HERO_SCALE };
    if (e.variant === 'decoy') opts.caption = t('heroes.kartograf.decoy');
    return buildHeroFigure(e.heroId, opts);
  },
  patch: (e, g, timeMs) => (e.variant === 'moon' ? patchMoon(e, g) : patchFigure(e, g, timeMs)),
  drawInMs: 260,
};

/** The Petlowiec's remark in flight: a scribble of handwriting that is drawn in as it leaves the hand. */
interface Remark {
  line: SVGPathElement;
  ttl0: number;
  drawn: boolean;
}
const remarks = new WeakMap<SVGGElement, Remark>();
/** The scribble draws itself in over this long, in seconds of flight. */
const REMARK_DRAW_S = 0.06;

/**
 * A short dash with a nub, pointing along the velocity (set once at creation). Regulaminowy is a ticket card turned along
 * the flight (mirrored when it flies left, so its lines stay readable); the Konsultant's own auto-attack (`roll`) is not drawn
 * here at all, because its cable lash is (render/attackFx.ts) and the projectile is only the hit arriving with the tip. The
 * Petlowiec's own remark is a line of handwriting, 5 to 7 bumps like an illegible "mmm", along the flight, upright; other
 * egzystencjalny shots are a question mark.
 */
export const projectileBuilder: Builder<Projectile> = {
  create: (e) => {
    const g = el('g', { class: 'projectile' });
    const angle = (Math.atan2(e.vy, e.vx) * 180) / Math.PI;
    const inner = el('g', { transform: `rotate(${n2(angle)})` });
    const long = (e.pierce ?? 0) > 3;
    if (e.damageType === 'regulaminowy' && e.roll === true) {
      // nothing: the lash is the picture
    } else if (e.damageType === 'regulaminowy') {
      const sheet = el('g', { transform: `rotate(${n2(angle)})${e.vx < 0 ? ' scale(1 -1)' : ''}` });
      sheet.append(el('path', { d: 'M-4.5-3.5H2.5L5 -1V3.5H-4.5Z' }), el('path', { d: 'M2.5-3.5V-1H5M-2.5 0H2M-2.5 2H1' }));
      g.append(sheet);
    } else if (e.damageType === 'egzystencjalny' && e.roll === true) {
      const rng = createRng(Math.imul(e.id, 977) + 13);
      const line = el('path', { d: scribblePath(rng, rng.int(5, 7), 30, 6), 'stroke-width': 1.7, pathLength: 1 });
      // along the flight, but never upside down: a leftward flight is the same line turned the other way up
      const deg = angle > 90 ? angle - 180 : angle < -90 ? angle + 180 : angle;
      g.append(el('g', { transform: `rotate(${n2(deg)})` }, [line]));
      remarks.set(g, { line, ttl0: e.ttl + 1 / 60, drawn: false });
      trackRemark(g, e.x, e.y);
    } else if (e.damageType === 'egzystencjalny') {
      const mark = el('g', { transform: `rotate(${n2(-angle)})` });
      mark.append(el('path', { d: 'M-3.5-2.5Q-3.5-6 0-6Q3.5-6 3.5-2.8Q3.5-0.5 0 0.8V2.2M0 5h.01' }));
      g.append(mark);
    } else {
      inner.append(
        el('path', { d: long ? 'M-20 0L6 0M-13-2L-13 2M-6-2L-6 2' : 'M-6 0L3 0' }),
        el('path', { d: 'M3-1.8L7 0L3 1.8' }),
      );
      g.append(inner);
    }
    return g;
  },
  patch(e, g) {
    const r = remarks.get(g);
    if (!r) return;
    trackRemark(g, e.x, e.y);
    if (r.drawn) return;
    const p = (r.ttl0 - e.ttl) / REMARK_DRAW_S;
    if (p >= 1) {
      r.drawn = true;
      r.line.removeAttribute('stroke-dasharray');
      r.line.removeAttribute('stroke-dashoffset');
    } else setStroke(r.line, Math.max(0.05, p), 0);
  },
  drawInMs: 0,
};

/**
 * Draw enemies with `copyOf` as the hero they copy, in plain ink, with a margin caption "kopia";
 * every other enemy goes to `base` (the enemies agent's builder).
 */
export function wrapEnemyBuilder(base: Builder<Enemy>): Builder<Enemy> {
  const wrapped: Builder<Enemy> = {
    create(e) {
      if (!e.copyOf) return base.create(e);
      const g = buildHeroFigure(e.copyOf.heroId, { caption: t('heroes.copy.caption'), size: HERO_SCALE });
      g.dataset['copy'] = '1';
      return g;
    },
    patch(e, g, timeMs) {
      if (g.dataset['copy'] === '1') patchFigure(e, g, timeMs);
      else base.patch?.(e, g, timeMs);
    },
  };
  if (base.drawInMs !== undefined) wrapped.drawInMs = base.drawInMs;
  return wrapped;
}

export const heroBuilders = {
  player: playerBuilder,
  summon: summonBuilder,
  projectile: projectileBuilder,
};
