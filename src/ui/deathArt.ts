/** What became of the applicant, drawn beside the three death forms: torn in two, in a loop with the previous version, or hung up by a peg. */
import { createRng } from '../core/rng';
import type { HeroId } from '../heroes';
import { buildHeroFigure } from '../render/heroFigures';
import { el, n2 } from '../render/svg';
import { ripLine } from '../render/tear';
import { heroHue } from './profile';

export type DeathArt = 'zgloszenie' | 'petla' | 'zawieszenie';
const INK = 'fill: none; stroke: var(--ink)';

interface Fit {
  cx: number;
  top: number;
  bottom: number;
}

/** The figure in two halves, a hand's breadth apart. */
function torn(id: HeroId, f: Fit): SVGGElement {
  const cy = (f.top + f.bottom) / 2;
  const line = ripLine(createRng(48213), f.cx, cy, 0.25, (f.bottom - f.top) / 2 + 8);
  const d = line.map((p, i) => `${i === 0 ? 'M' : 'L'}${n2(p.x)} ${n2(p.y)}`).join('');
  return el('g', {}, [-1, 1].map((side) =>
    el('g', { class: `da-half ${side < 0 ? 'l' : 'r'}` }, [
      el('clipPath', { id: `da-rip${side}` }, [el('path', { d: `${d}V200H${side * 200}V-200H${n2(line[0]?.x ?? 0)}Z` })]),
      el('g', { 'clip-path': `url(#da-rip${side})` }, [buildHeroFigure(id), el('path', { d, class: 'rip' })]),
    ]),
  ));
}

/** Now and before, on one closed arrow. */
function loop(id: HeroId, f: Fit): SVGGElement {
  const at = (x: number, y: number, k: number): string => `translate(${n2(x - f.cx * k)} ${n2(y - ((f.top + f.bottom) / 2) * k)}) scale(${k})`;
  const before = el('g', { transform: at(-25, 4, 0.5), style: 'opacity: 0.45' }, [buildHeroFigure(id)]);
  const now = el('g', { transform: at(17, -10, 0.72) }, [buildHeroFigure(id)]);
  const ring = el('path', { d: 'M-30 -51A50 50 0 1 1 -50 -12M-34 -66L-30 -51L-46 -48', style: INK, 'stroke-width': 5 });
  return el('g', {}, [ring, before, now]);
}

/** On the line, by a peg, still swinging. */
function hung(id: HeroId, f: Fit): SVGGElement {
  const line = el('path', { d: 'M-90 -70Q0 -56 90 -70', style: INK, 'stroke-width': 3 });
  const peg = el('g', {}, [
    el('path', { d: 'M-5 -74L-3 -46H-0.5V-74ZM5 -74L3 -46H0.5V-74Z', style: 'fill: #d8b27a; stroke: var(--ink)', 'stroke-width': 2.2 }),
    el('path', { d: 'M-6 -62H6', style: INK, 'stroke-width': 3 }),
  ]);
  const body = el('g', { class: 'da-swing' }, [el('g', { transform: `translate(${n2(-f.cx)} ${n2(-52 - f.top)})` }, [buildHeroFigure(id)]), peg]);
  return el('g', {}, [line, body]);
}

/** Put the picture on a form that is on the page (the figure is measured there). */
export function deathArt(sheet: HTMLElement, kind: DeathArt, id: HeroId): void {
  const probe = buildHeroFigure(id);
  const svg = el('svg', { class: `death-art da-${kind}`, viewBox: '-62 -80 124 140', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, [probe]);
  svg.style.background = heroHue(id);
  sheet.prepend(svg);
  const b = probe.getBBox();
  const f: Fit = { cx: b.x + b.width / 2, top: b.y, bottom: b.y + b.height };
  probe.replaceWith(kind === 'zgloszenie' ? torn(id, f) : kind === 'petla' ? loop(id, f) : hung(id, f));
}
