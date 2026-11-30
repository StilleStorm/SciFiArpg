import type { Entity, EntityKind } from '../entities';
import { drawIn } from './ink';

/**
 * How an entity kind looks. `create` builds the `<g>` once; `patch` may update a few
 * attributes per frame (never rebuild children). Position/facing are handled by the view sync.
 */
export interface Builder<E extends Entity> {
  /** The view; a `data-over` attribute on it puts it above every figure, also those spawned later (default: zones and pickups below). */
  create(e: E): SVGGElement;
  patch?(e: E, g: SVGGElement, timeMs: number): void;
  /** If set, strokes are drawn in over this many ms when the view is created. */
  drawInMs?: number;
}

export type Builders = { [K in EntityKind]: Builder<Extract<Entity, { kind: K }>> };

export interface Views {
  /**
   * Create views for new entities, patch existing ones, remove views of vanished ones. New views are drawn in, unless
   * `opts.drawIn` is false: the entities already existed and their page is only being drawn again (the return from the base).
   */
  sync(entities: Iterable<Entity>, timeMs: number, opts?: { drawIn?: boolean; cull?: CullRect }): void;
  get(id: number): SVGGElement | undefined;
  /** Forget the view but leave its node in the DOM, so a death animation can finish and remove it. */
  detach(id: number): SVGGElement | undefined;
  clear(): void;
  readonly size: number;
}

/** The camera's view in world units: views of enemies and pickups outside it + CULL_MARGIN are display:none (LEVEL decision 4). */
export interface CullRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
/** How far beyond the view a figure still stays in the render tree (units). */
export const CULL_MARGIN = 200;

/** Whether a point lies outside `r` grown by `margin`. Pure. */
export function outsideView(x: number, y: number, r: CullRect, margin = CULL_MARGIN): boolean {
  return x < r.x0 - margin || x > r.x1 + margin || y < r.y0 - margin || y > r.y1 + margin;
}

/** Whether a box lies wholly outside `r` grown by `margin`. Pure. */
export function boxOutsideView(b: CullRect, r: CullRect, margin = CULL_MARGIN): boolean {
  return b.x1 < r.x0 - margin || b.x0 > r.x1 + margin || b.y1 < r.y0 - margin || b.y0 > r.y1 + margin;
}

interface Slot {
  /** Hidden by the view cull (display:none), toggled only when it changes. */
  culled: boolean;
  g: SVGGElement;
  /** Position in tenths of a unit and facing as last written to the transform (numbers, so a still figure costs no string). */
  x10: number;
  y10: number;
  flip: number;
  seen: number;
  /** A standing figure (player, enemy, summon): ordered in the layer by the y of its feet. */
  fig: boolean;
  /** World y of the entity at the last sync, and the clock before which its strokes are still being drawn in. */
  wy: number;
  settle: number;
}

// ---------- depth (ART 2.7): figures are ordered by the y of their feet ----------

interface Depth {
  feet: number;
  rank: number;
}
const depths = new WeakMap<SVGGElement, Depth>();
let depthDirty = false;
/** Feet offset of a figure whose builder did not say (a hero's or a summon's ground point is about this far under its position). */
const DEFAULT_FEET = 32;
/** The order is checked every this many syncs, and at most this many nodes move per check. */
const DEPTH_EVERY = 12;
const DEPTH_MOVES = 4;
/** Two figures closer in depth than this keep their order (no flicker between neighbours on one line). */
const DEPTH_SLACK = 1.5;

/**
 * A figure tells the layer where its feet are under its position (`feet`, world units) and its rank: rank 1 stands above every
 * rank 0 figure whatever its y (a figure with a shown claim bubble, so no body is drawn over the words). Called on build and
 * when the rank changes, never per frame; the layer is put in order at the next sync.
 */
export function setDepth(g: SVGGElement, feet: number, rank = 0): void {
  const d = depths.get(g);
  if (d) {
    if (d.feet === feet && d.rank === rank) return;
    d.feet = feet;
    d.rank = rank;
  } else depths.set(g, { feet, rank });
  depthDirty = true;
}

/** Pure: the depth key of a figure standing at world `y` (larger is nearer the reader, drawn later). */
export function depthKey(y: number, feet: number, rank: number): number {
  return y + feet + rank * 1e6;
}

/**
 * Pure: which of `keys` (in drawing order) must move, as [from, to] index pairs to apply one after another, at most `max`.
 * A key moves only when it is lower than its predecessor by more than `slack`; `fixed[i]` nodes are never moved.
 */
export function depthMoves(keys: number[], fixed: readonly boolean[], max: number, slack: number): [number, number][] {
  const order = keys.map((k, i) => ({ k, fixed: fixed[i] === true }));
  const moves: [number, number][] = [];
  for (let i = 1; i < order.length && moves.length < max; i++) {
    const s = order[i];
    const prev = order[i - 1];
    if (!s || !prev || s.fixed || s.k >= prev.k - slack) continue;
    let j = i - 1;
    for (;;) {
      const before = order[j - 1];
      if (j <= 0 || !before || before.k <= s.k) break;
      j--;
    }
    order.splice(i, 1);
    order.splice(j, 0, s);
    moves.push([i, j]);
  }
  return moves;
}

export function createViews(layer: SVGGElement, builders: Builders): Views {
  const slots = new Map<number, Slot>();
  const byNode = new WeakMap<Element, Slot>();
  /** Views marked `data-over`, kept so a new figure is put under them without searching the layer. */
  const overs: SVGGElement[] = [];
  let pass = 0;
  let sinceDepth = 0;

  const keyOf = (slot: Slot): number => {
    const d = depths.get(slot.g);
    return depthKey(slot.wy, d ? d.feet : DEFAULT_FEET, d ? d.rank : 0);
  };
  const firstOver = (): SVGGElement | null => {
    while (overs.length > 0) {
      const o = overs[0];
      if (o && o.parentNode === layer) return o;
      overs.shift();
    }
    return null;
  };
  /** A new figure goes in at its depth: before the first figure that stands nearer the reader. */
  function placeFigure(slot: Slot): void {
    const key = keyOf(slot);
    for (let n = layer.firstElementChild; n; n = n.nextElementSibling) {
      const other = byNode.get(n);
      if (other && other.fig && keyOf(other) > key) {
        layer.insertBefore(slot.g, n);
        return;
      }
    }
    const over = firstOver();
    if (over) layer.insertBefore(slot.g, over);
    else layer.append(slot.g);
  }
  /** Put the figures in order of their feet: a walk over the layer's children, a few node moves at most. */
  function sortDepth(timeMs: number): void {
    const list: Slot[] = [];
    const keys: number[] = [];
    const fixed: boolean[] = [];
    for (let n = layer.firstElementChild; n; n = n.nextElementSibling) {
      const s = byNode.get(n);
      if (!s || !s.fig) continue;
      if (s.settle - timeMs > 1000) s.settle = 0; // the clock went back (base to run): nothing is being drawn in any more
      list.push(s);
      keys.push(keyOf(s));
      fixed.push(timeMs < s.settle);
    }
    for (const [from, to] of depthMoves(keys, fixed, DEPTH_MOVES, DEPTH_SLACK)) {
      const s = list[from];
      const at = list[to];
      if (!s || !at) break;
      layer.insertBefore(s.g, at.g);
      list.splice(from, 1);
      list.splice(to, 0, s);
    }
  }

  function make(e: Entity): SVGGElement {
    switch (e.kind) {
      case 'player':
        return decorate(builders.player.create(e), builders.player.drawInMs);
      case 'enemy':
        return decorate(builders.enemy.create(e), builders.enemy.drawInMs);
      case 'pickup':
        return decorate(builders.pickup.create(e), builders.pickup.drawInMs);
      case 'projectile':
        return decorate(builders.projectile.create(e), builders.projectile.drawInMs);
      case 'summon':
        return decorate(builders.summon.create(e), builders.summon.drawInMs);
      case 'zone':
        return decorate(builders.zone.create(e), builders.zone.drawInMs);
    }
  }
  function patch(e: Entity, g: SVGGElement, timeMs: number): void {
    switch (e.kind) {
      case 'player':
        builders.player.patch?.(e, g, timeMs);
        break;
      case 'enemy':
        builders.enemy.patch?.(e, g, timeMs);
        break;
      case 'pickup':
        builders.pickup.patch?.(e, g, timeMs);
        break;
      case 'projectile':
        builders.projectile.patch?.(e, g, timeMs);
        break;
      case 'summon':
        builders.summon.patch?.(e, g, timeMs);
        break;
      case 'zone':
        builders.zone.patch?.(e, g, timeMs);
        break;
    }
  }
  const pending = new WeakMap<SVGGElement, number>();
  function decorate(g: SVGGElement, ms: number | undefined): SVGGElement {
    if (ms) pending.set(g, ms);
    return g;
  }

  return {
    sync(entities, timeMs, opts) {
      pass++;
      const animate = opts?.drawIn !== false;
      const cull = opts?.cull;
      for (const e of entities) {
        let slot = slots.get(e.id);
        if (!slot) {
          const g = make(e);
          g.dataset['id'] = String(e.id);
          g.dataset['kind'] = e.kind;
          const fig = e.kind === 'player' || e.kind === 'enemy' || e.kind === 'summon';
          const ms = pending.get(g);
          pending.delete(g);
          slot = { culled: false, g, x10: NaN, y10: NaN, flip: 0, seen: pass, fig: fig && g.dataset['over'] === undefined, wy: e.y, settle: ms && animate ? timeMs + ms : 0 };
          slots.set(e.id, slot);
          byNode.set(g, slot);
          if (g.dataset['over'] !== undefined) {
            layer.append(g);
            overs.push(g);
          } else if (e.kind === 'pickup' || e.kind === 'zone') layer.prepend(g);
          else if (slot.fig) placeFigure(slot);
          else {
            // a view marked `data-over` (a zone that must read over the crowd, e.g. Formularz kontaktowy) stays above later figures
            const over = firstOver();
            if (over) layer.insertBefore(g, over);
            else layer.append(g);
          }
          if (ms && animate) drawIn(g, ms);
        }
        slot.seen = pass;
        slot.wy = e.y;
        // a boss is never culled: its Spór comment, posts and arena parts are patched from its view wherever the camera is
        if (cull && ((e.kind === 'enemy' && e.boss !== true) || e.kind === 'pickup')) {
          const out = outsideView(e.x, e.y, cull);
          if (out !== slot.culled) {
            slot.culled = out;
            slot.g.style.display = out ? 'none' : '';
          }
          if (out) continue; // nobody sees it: no transform, no patch until it comes back (the transform is rewritten then)
        } else if (slot.culled) {
          slot.culled = false;
          slot.g.style.display = '';
        }
        const flip = e.kind === 'player' || e.kind === 'enemy' || e.kind === 'summon' ? (e.facing < 0 ? -1 : 1) : 1;
        const x10 = Math.round(e.x * 10);
        const y10 = Math.round(e.y * 10);
        if (x10 !== slot.x10 || y10 !== slot.y10 || flip !== slot.flip) {
          slot.x10 = x10;
          slot.y10 = y10;
          slot.flip = flip;
          slot.g.setAttribute('transform', `translate(${x10 / 10} ${y10 / 10})${flip < 0 ? ' scale(-1 1)' : ''}`);
        }
        patch(e, slot.g, timeMs);
      }
      if (++sinceDepth >= DEPTH_EVERY || depthDirty) {
        sinceDepth = 0;
        depthDirty = false;
        sortDepth(timeMs);
      }
      for (const [id, slot] of slots) {
        if (slot.seen !== pass) {
          slot.g.remove();
          byNode.delete(slot.g);
          slots.delete(id);
        }
      }
    },
    get: (id) => slots.get(id)?.g,
    detach(id) {
      const slot = slots.get(id);
      slots.delete(id);
      // a struck figure keeps its place in the layer: the depth order no longer knows it
      if (slot) byNode.delete(slot.g);
      return slot?.g;
    },
    clear() {
      for (const slot of slots.values()) {
        slot.g.remove();
        byNode.delete(slot.g);
      }
      slots.clear();
      overs.length = 0;
    },
    get size() {
      return slots.size;
    },
  };
}
