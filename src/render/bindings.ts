import { createRng } from '../core/rng';
import type { Bus, Side, StampAway } from '../core/events';
import { t } from '../i18n';
import { PAGE_H, PAGE_INSET, PAGE_W } from '../world/pages';
import { bindAttackFx } from './attackFx';
import { bindDamageNumbers } from './damageNumbers';
import { collapseEnemy } from './enemyFigures';
import { recoilHero } from './heroFigures';
import { blot, marginNote, restrike, stamp, stampSize, STAMP_TILT_DEG, strike, type Box } from './ink';
import { viewZoom } from './camera';
import { avoidBoxes } from './keepOut';
import { settle } from './quiet';
import { queueStamp } from './stampQueue';
import type { Views } from './view';

const jitter = createRng(0xb107);

/** The size of the sheet the player walks on: a page of zones is 2400 x 3000, the boss page 1200 x 1600, a base page smaller (always `page.w/h`). */
export interface PageBox {
  w: number;
  h: number;
  inset: number;
}

/** Only the fallback of a call without a page (tests, and the binding before a run exists); the live binding passes the current page. */
const RUN_PAGE: PageBox = { w: PAGE_W, h: PAGE_H, inset: PAGE_INSET };

/** How far the "margines" note keeps from the hero touching the wall (units): above his head, or to his side. */
const MARGIN_ABOVE = 66;
const MARGIN_ASIDE = 72;

/** Where the "margines" note goes for each wall of `page`: just inside the frame, beside the player. */
export function marginSpot(side: Side, x: number, y: number, page: PageBox = RUN_PAGE): { x: number; y: number } {
  // Beside the hero, never on him: above his head at a side wall, to one side of him at the top or bottom wall.
  const aside = x + MARGIN_ASIDE <= page.w - page.inset - 40 ? x + MARGIN_ASIDE : x - MARGIN_ASIDE;
  switch (side) {
    case 'l':
      return { x: page.inset + 44, y: y - MARGIN_ABOVE };
    case 'r':
      return { x: page.w - page.inset - 44, y: y - MARGIN_ABOVE };
    case 't':
      return { x: aside, y: page.inset + 30 };
    case 'b':
      return { x: aside, y: page.h - page.inset - 20 };
  }
}
type Rect = { x0: number; y0: number; x1: number; y1: number };
/** A stamp closer than this (vertically, units) to the point it must stay off covers the hero's figure. */
const STAMP_CLEAR = 80;

/** Room kept around a stamp for its slight rotation, units. */
const STAMP_MX = 10;
const STAMP_MY = 12;

/**
 * Where a stamp of w x h asked for at (x, y) lands: inside `view` (with a margin for the slight rotation), off every one of
 * `blocks` (the pads and margin notes, world units, `keepOutBlocks`), and when `away` is given, at least STAMP_CLEAR above
 * or below it (the other side of the hero when the edge of the view pushed it back on him). An `away` with `up`/`down` is a drawing
 * (the desk and its label): the stamp's frame, at its steepest slant, must end above its top or start below its bottom (Q1-60);
 * when no spot in the view does, the one that covers least of it. `zoom` turns `downPx` into units. Pure.
 */
export function placeStamp(
  x: number,
  y: number,
  w: number,
  h: number,
  view: Rect | null,
  away?: StampAway,
  blocks: readonly Rect[] = [],
  zoom = 1,
): { x: number; y: number } {
  if (!view) return { x, y };
  const free = { x0: view.x0 + STAMP_MX, y0: view.y0 + STAMP_MY, x1: view.x1 - STAMP_MX, y1: view.y1 - STAMP_MY };
  const put = (cx: number, cy: number): { x: number; y: number } => {
    const [dx, dy] = avoidBoxes({ x0: cx - w / 2, y0: cy - h / 2, x1: cx + w / 2, y1: cy + h / 2 }, free, blocks);
    return { x: cx + dx, y: cy + dy };
  };
  if (!away) return put(x, y);
  if (away.up !== undefined || away.down !== undefined) {
    const tilt = (STAMP_TILT_DEG * Math.PI) / 180;
    const half = (w * Math.sin(tilt) + h * Math.cos(tilt)) / 2; // the drawn frame's half height at the steepest slant
    const top = away.y - (away.up ?? 0);
    const bottom = away.y + (away.down ?? 0) + (away.downPx ?? 0) / Math.max(1e-3, zoom);
    const overlap = (at: { y: number }): number => Math.max(0, Math.min(at.y + half, bottom) - Math.max(at.y - half, top));
    let least = put(x, y);
    for (const at of [least, put(x, top - half - 2), put(x, bottom + half + 2)]) {
      if (overlap(at) === 0) return at;
      if (overlap(at) < overlap(least)) least = at;
    }
    return least;
  }
  let best = put(x, y);
  for (const at of [best, put(x, away.y - 130), put(x, away.y + 130)]) {
    if (Math.abs(at.y - away.y) >= STAMP_CLEAR) return at;
    if (Math.abs(at.y - away.y) > Math.abs(best.y - away.y)) best = at;
  }
  return best;
}

/** Bus events -> ink on the page. The only place gameplay events become pictures. `page` is the sheet shown now (the run's page or the base page). */
/** Struck spots remembered for a return (render/ink.ts restrike). */
const STRUCK_KEEP = 24;

export function bindFx(
  bus: Bus,
  views: Views,
  page: () => PageBox | null = () => null,
  view: () => Rect | null = () => null,
  damageNumbers: () => boolean = () => false,
  blocks: () => readonly Rect[] = () => [],
  player: () => { id: number } | null = () => null,
): void {
  const hitBlot = (x: number, y: number, crit: boolean): void => {
    blot(x + jitter.range(-6, 6), y + jitter.range(-6, 6), crit ? jitter.range(9, 12) : jitter.range(3.5, 6), crit);
  };
  bindAttackFx(bus, views);
  bindDamageNumbers(bus, damageNumbers, () => {
    const v = view();
    return v ? (v.x0 + v.x1) / 2 : null;
  });
  bus.on('enemy:hit', (e) => hitBlot(e.x, e.y, e.crit));
  // the hero recoils away from whoever struck last (the attack's origin: a lunge or the shooter); none known: against its facing
  let foe: { x: number; y: number } | null = null;
  bus.on('attack:started', (e) => {
    if (e.attacker === 'enemy') foe = { x: e.x, y: e.y };
  });
  bus.on('player:hit', (e) => {
    hitBlot(e.x, e.y, e.crit);
    const p = player();
    const g = p ? views.get(p.id) : undefined;
    if (!g) return;
    const [ux, uy] = recoilDir(e.x, e.y, foe);
    recoilHero(g, ux, uy, e.crit);
  });
  // where the last few struck figures stood: an oddzwaniajacy comes back on its death spot, over its strike drawn again
  const struckAt = new Map<string, Box>();
  /** Spots whose figure is still collapsing (its strike not drawn yet); true once it has returned in the meantime. */
  const collapsing = new Map<string, boolean>();
  const spot = (x: number, y: number): string => `${Math.round(x)},${Math.round(y)}`;
  bus.on('enemy:died', (e) => {
    const g = views.detach(e.id);
    if (!g) return;
    // the struck do not speak: a detached figure is no longer patched, so its bubbles (claim, Spór comment) would linger over the stamp
    for (const b of g.querySelectorAll('.bubble')) b.classList.add('bubble-off');
    // a common one goes under the feet of those still talking, strike and all; an elite or a boss falls in the foreground
    const common = !g.querySelector('[data-part="boss-plate"], [data-part="caption"]');
    if (common) g.parentNode?.insertBefore(g, g.parentNode.firstChild);
    // the figure collapses first (two held poses, 120 ms on the render clock), then the pen crosses out what lies there
    const key = spot(e.x, e.y);
    collapsing.set(key, false);
    collapseEnemy(g, () => {
      const box = strike(g, common);
      // it came back while it was still falling (a fast clock): its strike is drawn again at once
      if (collapsing.get(key) === true) {
        collapsing.delete(key);
        restrike(box);
        return;
      }
      collapsing.delete(key);
      struckAt.delete(key);
      struckAt.set(key, box);
      if (struckAt.size > STRUCK_KEEP) struckAt.delete(struckAt.keys().next().value ?? '');
    });
  });
  bus.on('enemy:returned', (e) => {
    const key = spot(e.x, e.y);
    if (collapsing.has(key)) {
      collapsing.set(key, true);
      return;
    }
    const box = struckAt.get(key);
    if (!box) return;
    struckAt.delete(key);
    restrike(box);
  });
  bus.on('page:edge', (e) => {
    const m = marginSpot(e.side, e.x, e.y, page() ?? RUN_PAGE);
    // the word is kept in the free part of the view and off the pads, the notes and the corner HUD (S28c)
    const v = view();
    if (v) {
      const [dx, dy] = avoidBoxes({ x0: m.x - 36, y0: m.y - 16, x1: m.x + 36, y1: m.y + 6 }, v, blocks());
      m.x += dx;
      m.y += dy;
    }
    marginNote(t('ui.ink.margin'), m.x, m.y, -4);
  });
  bus.on('stamp', (e) => {
    // a long text (REKLAMACJA PRZYJETA, S19) would run off a phone's width at 17: the type is cut down until the stamp fits the view
    // two stamps within 0.4 s would overprint: the second waits (render/stampQueue.ts); the spot is chosen when it lands
    queueStamp(() => {
      const v = view();
      let size = 17;
      if (v) while (size > 11 && stampSize(e.text, size).w > v.x1 - v.x0 - 2 * STAMP_MX - 16) size--;
      const { w, h } = stampSize(e.text, size);
      let at = placeStamp(e.x, e.y, w, h, v, e.away, blocks(), viewZoom());
      if (e.away?.up === undefined && e.away?.down === undefined) at = settle(at.x, at.y, w + 2 * STAMP_MX, h + 2 * STAMP_MY); // off the reply, the claims and the figures
      stamp(e.text, at.x, at.y, size < 17 ? { fontSize: size } : {});
    });
  });
  bus.on('margin:note', (e) => marginNote(e.text, e.x, e.y, jitter.range(-5, 3), e.ttl));
}

/** Pure: the unit direction from `foe` to the struck figure at (x, y); (0, 0) when no foe is known, it stands on the figure or too far to be the striker. */
export function recoilDir(x: number, y: number, foe: { x: number; y: number } | null): [number, number] {
  if (!foe) return [0, 0];
  const dx = x - foe.x;
  const dy = y - foe.y;
  const d = Math.hypot(dx, dy);
  if (d < 1 || d > RECOIL_FOE_RANGE) return [0, 0];
  return [dx / d, dy / d];
}
/** Beyond this the last attack's origin is not taken for the blow's (a shot from across the page reads as no direction). */
const RECOIL_FOE_RANGE = 600;
