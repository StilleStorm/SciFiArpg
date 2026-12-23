/**
 * The shared kit of a hero figure (S1): the data shape of a drawing, the per-figure DOM state the render layer keeps
 * (`Parts`), and the contract a hero's `figure.ts` fills in (`HeroFigure`). Types and tiny helpers only; the engine that
 * builds and patches the `<g>` is render/heroFigures.ts.
 */
import type { Summon, Zone } from '../entities/types';
import type { AttackAnim } from '../render/attackFx';
import { n2 } from '../render/svg';
import type { WashHue } from '../render/wash';
import type { HeroId } from './registry';
import type { HeroGait, HeroPose } from './poseKit';

export interface FigureDef {
  scale: number;
  /** Strokes: the contour, drawn at the hero contour weight (render/heroFigures.ts HERO_CONTOUR_PX). */
  body: readonly string[];
  /** Inner detail (face, rivets, buttons, typed lines, ticks), drawn at the lighter detail weight (HERO_DETAIL_PX). */
  detail?: readonly string[];
  /** Hatched fills (no stroke). */
  hatch: readonly string[];
  /** Hatched circles [cx, cy, r]. */
  hatchCircles?: readonly (readonly [number, number, number])[];
  /** Circles [cx, cy, r]. */
  circles: readonly (readonly [number, number, number])[];
  /** Two leg frames, each [left, right]. */
  legs: readonly [readonly [string, string], readonly [string, string]];
  /** The leg shapes are closed and hatched (trousers). */
  legHatch?: boolean;
  /** Detail strokes that walk with the legs (ribbed knees, laces), same two frames, drawn at the detail weight. */
  legDetail?: readonly [readonly [string, string], readonly [string, string]];
  /** Dotted extras that stay dotted even on a solid figure. */
  echo?: readonly (readonly [number, number, number])[];
  /** Sub-groups that move in an attack (data-part); what they hold is left out of the lists above. */
  parts?: Partial<Record<PartName, PartDef>>;
  /** Rig (ART-1): the torso's silhouette as closed paths, filled with paper under the wash and the ink, so the body covers what stands behind it. */
  paper?: readonly string[];
  /** The costume: closed shapes in flat colour, laid on the paper under the ink, [path, colour]. */
  dyes?: readonly Dye[];
  /** The colour of the far and the near leg. */
  legDye?: readonly [string, string];
  /** Solid ink shapes (a pupil, a blot), closed paths. */
  ink?: readonly string[];
  /** Ink dots (rivets, buttons: `M x y h.01`), drawn with the contour pen so they read as dots. */
  dots?: readonly string[];
  /**
   * Rig (ART-1): the pivots of the standard sub-groups. With it the figure is built as `under > fig > legs + torso + head + arm
   * > over`, the root lists above become the torso, `legs[0]` is the rest pose of the two legs [far, near] (each one path that
   * turns about its hip; `legs[1]` is not read) and the figure breathes, walks in four held poses, squashes into an attack and
   * recoils. Without it the figure is drawn and moved as before ART-1 (two leg frames, no torso group).
   */
  rig?: RigDef;
}

/** One flat cut of a costume. Never an argument's colour (orange, blue, yellow) and never red: those mean something. */
export type Dye = readonly [d: string, colour: string];
/** The attributes of a dyed shape; the night edition mixes the colour down in CSS. */
export const dyed = (colour: string): { class: string; style: string; stroke: string } => ({ class: 'dye', style: `--dye: ${colour}`, stroke: 'none' });
/** Faces and hands. */
export const SKIN = '#f0c3a2';

export interface RigDef {
  /** y of the ground under the feet, figure units: breath and squash are about it, the ground tick lies on it. */
  feet: number;
  /** The foot span [x0, x1] the ground tick is scaled to. */
  span: readonly [number, number];
  /** The hip of the far and of the near leg: the leg turns about it; a waddle rocks about the point of the ground under it. */
  hips: readonly [Pt, Pt];
  /** The shoulder the `arm` part turns about, and the neck the `head` part nods about. */
  shoulder?: Pt;
  neck?: Pt;
  /** Default 'stalk'. */
  gait?: HeroGait;
  /** Length of one walk pose, ms (default poseKit WALK_POSE_MS). */
  poseMs?: number;
  /** The stance: the whole figure tilted this many degrees toward where it faces, about the feet. */
  stance?: number;
  /** Where the red tick of a recoil is drawn, beside the head (default: above the near shoulder). */
  tick?: Pt;
}

export type PartName = 'arm' | 'ticket' | 'drum' | 'door' | 'instrument' | 'head' | 'cable' | 'disc' | 'pores' | 'pebble' | 'torso' | 'legL' | 'legR';
export interface PartDef {
  /** Rig: 'torso' makes the part a child of the torso group (it breathes and squashes with it); default: a child of `fig`. */
  in?: 'torso';
  /** The part's silhouette, filled with paper under its ink. */
  paper?: readonly string[];
  dyes?: readonly Dye[];
  /** Solid ink shapes and contour-pen dots, as in FigureDef. */
  ink?: readonly string[];
  dots?: readonly string[];
  body?: readonly string[];
  /** Inner detail of the part, at the detail weight. */
  detail?: readonly string[];
  /** Strokes that go into a nested group `data-tail` (the loose end of the Konsultant's cable, hidden while it lashes). */
  tail?: readonly string[];
  hatch?: readonly string[];
  hatchCircles?: readonly (readonly [number, number, number])[];
  circles?: readonly (readonly [number, number, number])[];
}


/** The motion state of one figure (render/heroFigures.ts writes it; a figure's hooks read `p.motion` at most). */
export interface Motion {
  /** The pose last written (-1: write it again), and the phase offset of this figure's clock, ms (from the entity id; -1 until known). */
  key: number;
  seed: number;
  /** `moving` as last seen and when it changed (the start and stop lean). */
  moving: boolean;
  turnMs: number;
  /** Rotation of `fig`, degrees about (px, py) in figure units: stance and walk, the attack's lean, the recoil. */
  rot: number;
  arot: number;
  rrot: number;
  /** The dodge's throw. */
  drot: number;
  px: number;
  py: number;
  /** What `fig` was last written with (rotation, offset, pivot), so it is written only on a change. */
  srot: number;
  sx: number;
  sy: number;
  spx: number;
  /** The recoil's offset of `fig`, in the figure's own frame, world units. */
  ox: number;
  oy: number;
  recoil: { t0: number | null; ux: number; uy: number; crit: boolean } | null;
  /** The red tick of the recoil (made at the first hit), and what was last written to it. */
  tick: SVGPathElement | null;
  tickSig: number;
  flinching: boolean;
  fidgeting: boolean;
}

export function restMotion(): Motion {
  return { key: -1, seed: -1, moving: false, turnMs: -1e9, rot: 0, arot: 0, rrot: 0, drot: 0, px: 0, py: 0, srot: NaN, sx: NaN, sy: NaN, spx: NaN, ox: 0, oy: 0, recoil: null, tick: null, tickSig: -1, flinching: false, fidgeting: false };
}

export interface Parts {
  inner: SVGGElement;
  /** Rig: the torso group (null on a figure without `def.rig`), the group for marks above the figure, and the motion state. */
  torso: SVGGElement | null;
  over: SVGGElement | null;
  motion: Motion;
  /** The sub-groups that move in an attack, found once at creation. */
  named: Partial<Record<PartName, SVGGElement>>;
  /** The cut edge of each part, laid behind the whole figure so it never cuts into the body; it moves with its part. */
  rims: Partial<Record<PartName, SVGGElement>>;
  /** Konsultant: the loose end of the cable (hidden while the lash is out). */
  tail: SVGGElement | null;
  /** Petlowiec: the ink "—!" next to the head, and its strokes (pathLength 1). */
  speech: SVGGElement | null;
  speechPaths: SVGPathElement[];
  /** Offsets of `inner` (leg bob, attack lurch) and the last transform written to each moving node. */
  bob: number;
  lx: number;
  ly: number;
  sig: Partial<Record<PartName | 'inner' | 'speech' | 'rim' | 'legdL' | 'legdR', string>>;
  /** Parts are away from their rest pose; the next frame without an attack puts them back. */
  posed: boolean;
  legs: SVGPathElement[];
  /** The detail strokes of the legs (FigureDef.legDetail), swapped with them. */
  legDetail: SVGPathElement[];
  foam: SVGGElement | null;
  caption: SVGTextElement | null;
  /** The stain; it is counter-mirrored when the figure faces left, so it does not jump sideways on a turn. */
  heroId: HeroId;
  scale: number;
  /** Nalesnik: the rim stroke (thicker when rounded) and the state of the roll. */
  rim: SVGPathElement | null;
  pancake: { squash: number; roll: number; flip: number; lastMs: number; px: number | null; py: number | null };
}

/** A circle as a path for a pad glyph (heroes/<id>/pads.ts), numbers left as written. */
export const glyphCircle = (cx: number, cy: number, r: number): string => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
export const circlePath = (cx: number, cy: number, r: number): string => `M${n2(cx - r)} ${n2(cy)}a${n2(r)} ${n2(r)} 0 1 0 ${n2(2 * r)} 0a${n2(r)} ${n2(r)} 0 1 0 ${n2(-2 * r)} 0`;

type Pt = readonly [number, number];

/**
 * A two-segment limb as one closed outline (hip or shoulder, knee or elbow, ankle or wrist; `half` its half width), with a
 * joint ring of radius 1 at the knee and, when `foot` is given, a closed shoe: `foot[0]` long toward +x (or -x when negative),
 * `foot[1]` high. Figure units; for a hero's `figure.ts` (legs, sleeves).
 */
export function limbPath(a: Pt, k: Pt, b: Pt, half: number, foot?: readonly [number, number], joint = true): string {
  const nrm = (p: Pt, q: Pt): Pt => {
    const dx = q[0] - p[0];
    const dy = q[1] - p[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  const n1 = nrm(a, k);
  const n2v = nrm(k, b);
  const nk0 = n1[0] + n2v[0];
  const nk1 = n1[1] + n2v[1];
  const lk = Math.hypot(nk0, nk1) || 1;
  const nk: Pt = [nk0 / lk, nk1 / lk];
  const off = (p: Pt, nv: Pt, s: number): string => `${n2(p[0] + nv[0] * half * s)} ${n2(p[1] + nv[1] * half * s)}`;
  let d = `M${off(a, n1, 1)}L${off(k, nk, 1)}L${off(b, n2v, 1)}L${off(b, n2v, -1)}L${off(k, nk, -1)}L${off(a, n1, -1)}`;
  if (joint) d += circlePath(k[0], k[1], 1);
  if (foot) {
    const [len, h] = foot;
    const dir = Math.sign(len) || 1;
    const back = b[0] - dir * (half + 0.8);
    const toe = b[0] + len;
    const top = b[1] - 0.4;
    const sole = b[1] + h;
    d += `M${n2(back)} ${n2(top)}H${n2(b[0] + dir * half)}Q${n2(toe)} ${n2(top + h * 0.15)} ${n2(toe)} ${n2(sole)}H${n2(back)}Z`;
  }
  return d;
}

export interface Walker {
  /** Where the figure stands (the Konsultant's lash starts at his hand, which moves with him). */
  x?: number;
  y?: number;
  moving: boolean;
  facing?: 1 | -1;
  shield?: number;
  suspended?: boolean;
  /** Nalesnik rounded up by its quirk. */
  round?: boolean;
}

export const hide = (node: SVGElement, off: boolean): void => {
  node.style.display = off ? 'none' : '';
};

/** `inner` (the rig's `fig`) carries the leg bob, the attack lurch and the recoil in front of its scale, and behind it the lean about the feet. */
export function syncInner(p: Parts): void {
  const m = p.motion;
  const rot = m.rot + m.arot + m.rrot + m.drot;
  let tf = `translate(${n2(p.lx + m.ox)} ${n2(p.ly + p.bob + m.oy)}) scale(${p.scale})`;
  if (rot !== 0) tf += ` rotate(${n2(rot)} ${m.px} ${m.py})`;
  if (p.sig.inner === tf) return;
  p.sig.inner = tf;
  p.inner.setAttribute('transform', tf);
}

/** Write a transform on a moving part only when it changed. An empty string puts the part back. */
export function setPart(p: Parts, name: PartName | 'speech' | 'legdL' | 'legdR', node: SVGElement | null | undefined, tf: string): void {
  if (!node || p.sig[name] === tf) return;
  p.sig[name] = tf;
  const rim = p.rims[name as PartName];
  for (const n of rim ? [node, rim] : [node]) {
    if (tf) n.setAttribute('transform', tf);
    else n.removeAttribute('transform');
  }
}


/** What a hero's `drive` may call that lives in the render layer (injected, so a figure module imports no render code but svg). */
export interface DriveFx {
  driveLash(a: AttackAnim, pose: HeroPose, t: number, hand: { x: number; y: number }): void;
  driveLaser(a: AttackAnim, t: number): void;
  setStroke(node: Element, draw: number, erase: number): void;
}

/** One frame of an auto-attack, handed to a hero's `drive`: the figure's state, the pose, and the mirror of the target's side. */
export interface DriveCtx {
  e: Walker;
  p: Parts;
  pose: HeroPose;
  /** The attack record (target direction in world space) and ms since it began. */
  a: AttackAnim;
  t: number;
  /** The target's direction in the figure's own frame (mirrored when it faces left), and its sign. */
  lux: number;
  side: 1 | -1;
  fx: DriveFx;
}

/** Pieces `build` adds to the figure that the engine keeps in `Parts`. */
export interface BuildExtras {
  rim?: SVGPathElement;
  speech?: SVGGElement;
  speechPaths?: SVGPathElement[];
}

/** The drawing and the attack animation of one hero (the `figure.ts` of its folder). */
export interface HeroFigure {
  def: FigureDef;
  /** The stain under the figure: centre, radius (figure units) and its fixed seed. */
  wash: { cx: number; cy: number; r: number; seed: number };
  /** The hue of that stain (DESIGN 3.4). */
  hue: WashHue;
  /** Length of the auto-attack animation, ms. */
  attackMs: number;
  /** The player figure carries the foam-shield group. */
  foam?: boolean;
  /** Which ink stroke attackFx draws in the fx layer for this hero's attack. */
  stroke?: 'whip' | 'slap';
  /** The pose `t` ms into the auto-attack (pure; render/attackFx.ts re-exports it as `heroPose`). */
  pose(t: number): HeroPose;
  /** Extra drawing built into `inner` after the parts (the pancake's disc, the helmet's remark). */
  build?(inner: SVGGElement, named: Partial<Record<PartName, SVGGElement>>): BuildExtras;
  /** Move this hero's parts for one frame of a live attack. */
  drive?(c: DriveCtx): void;
  /**
   * Rig (ART-1): the signature gesture, played every 4 to 7 s while the figure stands, in `poses` held poses of 100 ms. `pose`
   * moves the figure's own parts for pose `k` (-1: put them back) and returns the torso's sideways shudder, figure units.
   */
  fidget?: { poses: number; pose(p: Parts, k: number): number };
  /** Rig (ART-1): what this figure adds while a recoil is held (`on`), and takes back when it lets go. */
  flinch?(p: Parts, on: boolean): void;
  /** Called every frame, attacking or not (the pancake rolls). */
  patch?(e: Walker, p: Parts, timeMs: number): void;
  /**
   * S19: strokes of a zone this hero's skills put on the page (a form, a stave, a recording), as path strings in the zone's own
   * coordinates (centre 0,0; a leading "~" draws it dotted); null for every variant that is not this hero's. render/heroFx.ts asks each hero.
   */
  zoneParts?(z: Zone): readonly string[] | null;
  /** S19: the same for a summon that is a thing, not a figure (a chair, a phone); render/heroFigures.ts asks the summon's hero. */
  summonParts?(e: Summon): readonly string[] | null;
}
