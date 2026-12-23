/**
 * The struck are torn (DESIGN 3.2): the page is cut paper, so what has been crossed out is ripped in two along a jagged line and the
 * halves flutter off. Each half is the figure itself under a clip, with the white fibre of the paper along the rip.
 */
import type { Rng } from '../core/rng';
import type { Vec } from '../core/vec';
import { el, n2 } from './svg';
import { tween } from './tween';

/** This many at once; the rest fade as they did (a clip costs a layer). */
const MAX = 7;
const FAR = 420;
let live = 0;
let serial = 0;

/** Pure: a jagged rip through (cx, cy) at `lean` radians off the vertical, `half` long each way. */
export function ripLine(rng: Rng, cx: number, cy: number, lean: number, half: number): Vec[] {
  const ux = Math.sin(lean);
  const uy = Math.cos(lean);
  const pts: Vec[] = [];
  const n = Math.max(4, Math.round((2 * half) / 9));
  for (let i = 0; i <= n; i++) {
    const d = -half + (2 * half * i) / n;
    const off = (i % 2 === 0 ? 1 : -1) * rng.range(1.2, 5);
    pts.push({ x: cx + ux * d + uy * off, y: cy + uy * d - ux * off });
  }
  return pts;
}

/** Rip `g` (drawn in world units, `box` around it) and take it off the page; false when too many are being torn: the caller fades it. */
export function tear(g: SVGGElement, box: { x0: number; y0: number; x1: number; y1: number }, rng: Rng, big: boolean): boolean {
  const host = g.parentNode;
  if (!host || live >= MAX) return false;
  live++;
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  const lean = rng.range(-0.55, 0.55);
  const half = Math.hypot(box.x1 - box.x0, box.y1 - box.y0) / 2 + 14;
  const line = ripLine(rng, cx, cy, lean, half);
  const d = line.map((p, i) => `${i === 0 ? 'M' : 'L'}${n2(p.x)} ${n2(p.y)}`).join('');
  const first = line[0] ?? { x: cx, y: cy - half };
  const last = line[line.length - 1] ?? { x: cx, y: cy + half };
  // the fibre shows on the figure only: the rip runs on past it unseen
  const seen = line.filter((p) => Math.hypot(p.x - cx, p.y - cy) < half * 0.62).map((p, i) => `${i === 0 ? 'M' : 'L'}${n2(p.x)} ${n2(p.y)}`).join('');
  const halves = [-1, 1].map((side) => {
    const id = `rip-${serial++}`;
    const clip = el('clipPath', { id }, [el('path', { d: `M${n2(first.x)} ${n2(first.y - FAR)}${d.replace('M', 'L')}L${n2(last.x)} ${n2(last.y + FAR)}H${n2(cx + side * FAR)}V${n2(cy - half - FAR)}Z` })]);
    const body = side < 0 ? g : (g.cloneNode(true) as SVGGElement);
    const rip = el('path', { d: seen, class: 'rip' });
    return { side, body, g: el('g', { class: 'torn-half' }, [clip, el('g', { 'clip-path': `url(#${id})` }, [rip])]), spin: side * rng.range(16, 38), out: rng.range(26, 42) * (big ? 1.7 : 1) };
  });
  halves[1]?.body.removeAttribute('data-id');
  for (const h of halves) host.insertBefore(h.g, g);
  // the figure goes under the white of the rip
  for (const h of halves) h.g.lastElementChild?.prepend(h.body);
  const lift = big ? 34 : 18;
  tween(
    big ? 1500 : 720,
    (p) => {
      for (const h of halves) {
        const sway = Math.sin(p * 7) * 5 * h.side;
        h.g.setAttribute('transform', `translate(${n2(h.side * h.out * Math.sqrt(p) + sway)} ${n2(-lift * Math.sin(Math.min(1, p * 1.6) * Math.PI) * (1 - p * 0.4) + 58 * p * p)}) rotate(${n2(h.spin * p)} ${n2(cx)} ${n2(cy)})`);
        h.g.style.opacity = p < 0.6 ? '1' : String((1 - p) / 0.4);
      }
    },
    {
      done: () => {
        live--;
        for (const h of halves) h.g.remove();
      },
    },
  );
  return true;
}
