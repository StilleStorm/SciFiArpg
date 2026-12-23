/**
 * The area of a running ultimate (DESIGN 10.2): a toothed ring of paper in the colour of its argument on the floor (`#under`), and its
 * edge once more as a dotted pen line in #fx, so that it can be followed through a crowd. Both are moved with the record's `x, y` every
 * frame (the heroes' ticks keep them on the hero) and go when the ultimate ends: the ring is torn into pieces that thin out in two poses.
 * Reads `s.hero.ult.active` (heroes/state.ts ActiveUlt); an ultimate without `r` (page-wide, or on the hero's own path) draws nothing
 * here: its opening (render/heroFx.ts) is all there is. Per frame only `transform` changes.
 */
import type { ActiveUlt } from '../heroes/state';
import { ultimateType } from '../heroes/ultimate';
import type { RunState } from '../world/run';
import { sealRing } from './castFx';
import { arcs, cut, disc, hostOf, layPaper, playPoses } from './cutPaper';
import { ARG_CLASS } from './palette';
import { el, n2 } from './svg';

const DOTS = '2 7';
/** How wide the ring is, units. */
const BAND = 13;

interface Outline {
  /** The pen line over the figures and the ring under them. */
  over: SVGGElement;
  under: SVGGElement;
  tone: string;
  x: number;
  y: number;
}

export interface UltFx {
  frame(s: RunState): void;
}

export function createUltFx(layer: SVGGElement): UltFx {
  const shown = new Map<ActiveUlt, Outline>();
  const live = new Set<ActiveUlt>();
  return {
    frame(s) {
      live.clear();
      for (const u of s.hero.ult?.active ?? []) {
        if (u.r === undefined) continue;
        live.add(u);
        let o = shown.get(u);
        if (!o) {
          const tone = ARG_CLASS[ultimateType(s, u) ?? 'mechaniczny'];
          const over = el('g', { class: 'ult-area' }, [el('path', { d: cut(disc(u.r - BAND / 2, 0, 0, 30, 0, 0.004)), 'stroke-dasharray': DOTS, 'stroke-width': 2.2 })]);
          const under = layPaper([['arg', sealRing(u.r - BAND, u.r, Math.max(14, Math.round(u.r / 11)))]], tone);
          layer.prepend(over);
          hostOf(layer).under.prepend(under);
          o = { over, under, tone, x: Number.NaN, y: Number.NaN };
          shown.set(u, o);
        }
        if (o.x !== u.x || o.y !== u.y) {
          o.x = u.x;
          o.y = u.y;
          const to = `translate(${n2(u.x)} ${n2(u.y)})`;
          o.over.setAttribute('transform', to);
          o.under.setAttribute('transform', to);
        }
      }
      for (const [u, o] of shown) {
        if (live.has(u)) continue;
        shown.delete(u);
        const torn = o.under.isConnected && o.over.isConnected; // not when the page itself has gone
        o.over.remove();
        o.under.remove();
        const r = u.r ?? 0;
        if (torn)
          playPoses(
            hostOf(layer),
            [
              { ms: 90, under: [['arg', arcs(r - BAND, r, 14, 0.7, 0.1, 2)]] },
              { ms: 90, under: [['arg', arcs(r - BAND * 0.6, r, 14, 0.44, 0.16, 1)]] },
            ],
            { x: o.x, y: o.y },
            o.tone,
          );
      }
    },
  };
}
