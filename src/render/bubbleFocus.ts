/**
 * Which claim bubbles are shown, and where. A crowd of speech bubbles hides the page, so at most BUBBLE_CAP speak at
 * once: bosses, then elites, then the nearest (within 260 units, or anywhere for 1.2 s after it was drawn in: the grace
 * counts toward the cap). While a stamp is on the page every claim bubble is hidden: the stamp is the event.
 * The others keep their bubble in the DOM with opacity 0 (a strike-through stays on it); nothing is rebuilt when it comes back.
 * A shown bubble is shifted inward so it stays inside the visible rectangle (`bubbleRect`), never clipped at the edge,
 * and off the pads and margin notes (`bubbleBlocks`, render/keepOut) and off the hero's own figure (`heroBox`).
 */
import type { Enemy, Player } from '../entities/types';
import { rtOf } from '../enemies/runtime';
import type { Box } from './keepOut';

export { shiftInto } from './keepOut';

export const BUBBLE_RADIUS = 330;
export const BUBBLE_NEW_S = 1.2;
export const BUBBLE_CAP = 3;
/** A bubble already shown counts as this much nearer, so two enemies at about the same distance do not swap bubbles every frame. */
const KEEP_BIAS = 30;

export interface ViewBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

let shown = new Set<number>();
let hushed = false;
let rect: ViewBox | null = null;
let blocks: readonly Box[] = [];
let heroBlock: Box | null = null;
/** The hero's riposte, while it is on the page: it has the floor, so the claims step aside and one fewer speaks. */
let reply: Box | null = null;
let captioned: number | null = null;
/** Where the adjective under the nearest elite was written last frame: the claims keep off it. */
let caption: Box | null = null;
let nextCaption: Box | null = null;
/** The shown bubbles placed so far this frame: a later one keeps off them as off a pad. */
const placed: Box[] = [];

/** Where the hero's riposte lies now (render/dispute.ts), or null when nothing is being said. */
export function setReply(b: Box | null): void {
  reply = b;
}
/** The adjective under the elite is written here this frame (render/enemyFigures.ts). */
export function captionPlaced(b: Box): void {
  nextCaption = b;
}
export const replyBox = (): Box | null => reply;

/** The nearest unnamed elite within reach: the only one whose adjective is written under it (two of them side by side print over each other). Pure. */
export function pickCaption(enemies: readonly Enemy[], p: Pick<Player, 'x' | 'y'>, radius = BUBBLE_RADIUS): number | null {
  let best: number | null = null;
  let bd = radius;
  for (const e of enemies) {
    if (!e.elite || e.boss || e.hp <= 0 || rtOf(e).named) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y) - (e.id === captioned ? KEEP_BIAS : 0);
    if (d <= bd) [bd, best] = [d, e.id];
  }
  return best;
}

/** Whether the words under this figure are written now: a boss's and a named elite's always, else the nearest elite's alone. */
export const captionShown = (e: Enemy): boolean => e.boss === true || rtOf(e).named !== undefined || captioned === null || captioned === e.id;

const rank = (e: Enemy): number => (e.boss === true ? 0 : e.elite !== undefined ? 1 : 2);

/** The common enemy nearest to the player within BUBBLE_RADIUS, or null. */
export function nearestBubbleEnemy(enemies: readonly Enemy[], p: Pick<Player, 'x' | 'y'>, radius = BUBBLE_RADIUS): Enemy | null {
  let best: Enemy | null = null;
  let bd = radius;
  for (const e of enemies) {
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    if (d <= bd) {
      bd = d;
      best = e;
    }
  }
  return best;
}

/**
 * The ids of the enemies whose claim bubbles speak: only enemies with a claim; bosses first, then elites, then the rest
 * (within `radius` or still in the new grace) by distance; `keep` (the ones shown last frame) win a near tie; two enemies
 * with the same claim text never both speak (two identical bubbles read as one stacked label). Pure.
 */
export function pickBubbles(
  enemies: readonly Enemy[],
  p: Pick<Player, 'x' | 'y'>,
  cap = BUBBLE_CAP,
  keep: ReadonlySet<number> = new Set(),
  radius = BUBBLE_RADIUS,
): number[] {
  const best: { id: number; r: number; d: number; key: string }[] = [];
  for (const e of enemies) {
    if (!e.claim) continue;
    const r = rank(e);
    const d0 = Math.hypot(e.x - p.x, e.y - p.y);
    if (r === 2 && d0 > radius && rtOf(e).age >= BUBBLE_NEW_S) continue;
    const d = keep.has(e.id) ? d0 - KEEP_BIAS : d0;
    const key = e.claim.textKey;
    // the same claim is said once: a twin speaks only if it outranks the one already chosen, which then keeps quiet
    const twin = best.findIndex((b) => b.key === key);
    if (twin >= 0) {
      const b = best[twin];
      if (!b || b.r < r || (b.r === r && b.d <= d)) continue;
      best.splice(twin, 1);
    }
    // insertion into a list of at most `cap` (no sort, no garbage per enemy)
    let i = best.length;
    while (i > 0) {
      const b = best[i - 1];
      if (!b || b.r < r || (b.r === r && b.d <= d)) break;
      i--;
    }
    if (i >= cap) continue;
    best.splice(i, 0, { id: e.id, r, d, key });
    if (best.length > cap) best.pop();
  }
  return best.map((b) => b.id);
}

/** The box a hero's figure takes around his feet point (world units), kept free of claim bubbles. */
export const HERO_BOX = { left: 40, right: 40, up: 56, down: 34 };
export function heroBox(p: Pick<Player, 'x' | 'y'>): Box {
  return { x0: p.x - HERO_BOX.left, y0: p.y - HERO_BOX.up, x1: p.x + HERO_BOX.right, y1: p.y + HERO_BOX.down };
}

/**
 * Call once per rendered frame before the views sync. `view`: the world rectangle the bubbles must stay inside (the camera's
 * view minus the HUD); `blocks`: the pads and margin notes over it, in world units (`keepOutBlocks`); `hush`: a stamp is on
 * the page, so no claim bubble speaks.
 */
export function updateBubbleFocus(
  enemies: readonly Enemy[],
  p: Pick<Player, 'x' | 'y'>,
  opts: { view?: ViewBox; blocks?: readonly Box[]; hush?: boolean } = {},
): void {
  // an upright phone is narrow: two at once there
  const v = opts.view;
  const cap = (v && v.x1 - v.x0 < v.y1 - v.y0 ? BUBBLE_CAP - 1 : BUBBLE_CAP) - (reply ? 1 : 0);
  captioned = pickCaption(enemies, p);
  caption = nextCaption;
  nextCaption = null;
  shown = new Set(pickBubbles(enemies, p, cap, shown));
  hushed = opts.hush === true;
  rect = opts.view ?? null;
  // the hero's own figure is kept clear too, but as a soft block: where no place clears it and the buttons, the buttons win
  blocks = opts.blocks ?? [];
  heroBlock = heroBox(p);
  placed.length = 0;
}

/** What a shown bubble must keep out from under (world units), as of this frame: the HUD, the pads and margin notes. */
export function bubbleBlocks(): readonly Box[] {
  return blocks;
}

/** What it keeps out from under when it can: the hero's figure and riposte, the elite's adjective, then the bubbles placed before it. */
export function bubbleSoftBlocks(): readonly Box[] {
  const first = [heroBlock, reply, caption].filter((b): b is Box => b !== null);
  return first.length > 0 ? [...first, ...placed] : placed;
}

/** A shown bubble took this place this frame (world units). */
export function bubblePlaced(b: Box): void {
  placed.push(b);
}

/** Whether this enemy's claim bubble is on the paper right now. */
export function bubbleShown(e: Enemy): boolean {
  return !hushed && shown.has(e.id);
}

/** The rectangle shown bubbles are kept inside, or null before the first frame (tests). */
export function bubbleRect(): ViewBox | null {
  return rect;
}
