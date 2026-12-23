/** A speech balloon cut from paper with its claim-type badge: the hero's black riposte on the page and both voices of the cover. */
import type { DamageType } from '../combat/damage';
import type { Rng } from '../core/rng';
import { ARG_CLASS, ARG_SIGN } from './palette';
import { el, n2, wobblyLine } from './svg';

export interface BalloonOpts {
  lines: readonly string[];
  /** A small struck-out line over the text: the claim this answers. */
  over?: string;
  size: number;
  type: DamageType;
  /** `riposte`: the hero, white on ink. `claim-card`: the opponent, italic ink on cream. */
  voice: 'riposte' | 'claim-card';
  /** Which side the tail leaves by. */
  tail: 'up' | 'down';
  /** Where along the bottom (or top) the tail sits, units from the middle. */
  tailX?: number;
  rng: Rng;
  /** A slip of paper pinned to the upper corner: what the answer has become. */
  tag?: string;
}

/** The balloon hangs from (0, 0): the middle of its bottom edge. */
export function drawBalloon(o: BalloonOpts): { g: SVGGElement; w: number; h: number; head: number } {
  const { size, rng } = o; // `head`: how far the badge or the slip stands out over the top edge
  const k = size / 19;
  const line = size * 1.08;
  const small = size * 0.76;
  const overW = (o.over?.length ?? 0) * small * 0.43;
  const overH = o.over ? small * 1.2 : 0;
  const w = Math.max(...o.lines.map((l) => l.length * size * 0.45), overW) + 34 * k;
  const h = o.lines.length * line + overH + 16 * k;
  const g = el('g', { class: `${o.voice} ${ARG_CLASS[o.type]}` });
  const x = o.tailX ?? 0;
  const d = 9 * k;
  const tail = o.tail === 'up' ? `M${n2(x - d)} ${n2(-h + 1)}L${n2(x + 2)} ${n2(-h - 1.5 * d)}L${n2(x + d)} ${n2(-h + 1)}Z` : `M${n2(x - d)} -1L${n2(x - 2)} ${n2(1.5 * d)}L${n2(x + d)} -1Z`;
  const box = [wobblyLine(rng, -w / 2, -h, w / 2, -h, 4, 0.8), wobblyLine(rng, w / 2, -h, w / 2, 0, 2, 0.8), wobblyLine(rng, w / 2, 0, -w / 2, 0, 4, 0.8), wobblyLine(rng, -w / 2, 0, -w / 2, -h, 2, 0.8)]
    .map((p, i) => (i === 0 ? p : p.replace(/^M[^LQC]*/, '')))
    .join('');
  const inner = el('g', {});
  inner.append(el('path', { d: `${box}Z`, class: 'rp-body' }), el('path', { d: tail, class: 'rp-body rp-tail' }));
  if (o.over) {
    const y = -h + 8 * k + small * 0.8;
    inner.append(
      el('text', { x: 0, y: n2(y), 'font-size': n2(small), 'text-anchor': 'middle', class: 'rp-text rp-over' }, [o.over]),
      el('path', { d: wobblyLine(rng, -overW / 2 - 3, y - small * 0.26, overW / 2 + 3, y - small * 0.32, 3, 0.8), class: 'rp-strike' }),
    );
  }
  o.lines.forEach((l, i) => inner.append(el('text', { x: 0, y: n2(-h + 8 * k + overH + line * (i + 0.8)), 'font-size': n2(size), 'text-anchor': 'middle', class: 'rp-text' }, [l])));
  const sign = el('g', { transform: `translate(${n2(-w / 2)} ${n2(-h)}) scale(${n2(k)})` });
  sign.append(el('circle', { r: 13, class: 'arg-disc' }), el('path', { d: ARG_SIGN[o.type], class: 'arg-sign' }));
  inner.append(sign);
  if (o.tag) {
    const ts = size * 0.66;
    const tw = o.tag.length * ts * 0.6 + 14 * k;
    const slip = el('g', { class: 'rp-tag', transform: `translate(${n2(w / 2 - tw * 0.72)} ${n2(-h - ts * 1.1)}) rotate(2)` });
    slip.append(el('rect', { x: 0, y: 0, width: n2(tw), height: n2(ts * 1.7) }), el('text', { x: n2(tw / 2), y: n2(ts * 1.18), 'font-size': n2(ts), 'text-anchor': 'middle' }, [o.tag]));
    inner.append(slip);
  }
  g.append(inner);
  return { g, w, h, head: o.tag ? size * 0.66 * 1.2 : size * 0.7 };
}
