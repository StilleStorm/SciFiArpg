/** The picture on an update's card: the skill as on its pad, a shield of the resisted argument, the hero for a trait, an object for a number. */
import { heroById } from '../heroes/registry';
import type { EntryView } from '../progression/update';
import { buildHeroFigure } from '../render/heroFigures';
import { ARG_CLASS, ARG_SIGN } from '../render/palette';
import { el } from '../render/svg';
import { drawGlyph } from './pads';
import { heroHue } from './profile';

export type EntryArt = EntryView['art'];

const STAT: Record<string, readonly string[]> = {
  // the bar of racja with a piece added
  racja: ['M-19 -7H19V7H-19Z', '#M-15 -3H3V3H-15Z', 'M9 -3V3M6 0H12'],
  // a raised thumb
  pewnosc: ['M-16 -2H-8V14H-16Z', 'M-8 0L-1 -15Q5 -15 4 -5H13Q17 -4 15 0L11 13H-8'],
  // a post one leans on
  upor: ['M-5 -16H5V16H-5Z', 'M-19 0H-8M-12 -4L-8 0L-12 4M19 0H8M12 -4L8 0L12 4'],
  // an hourglass
  trial: ['M-11 -16H11M-11 16H11M-9 -16Q-9 -5 0 0Q9 5 9 16M9 -16Q9 -5 0 0Q-9 5 -9 16', '#M-6 15L0 8L6 15Z'],
  gwiazdki: ['M0 -16L4.6 -5L16 -4L7.4 3.6L10 15L0 9L-10 15L-7.4 3.6L-16 -4L-4.6 -5Z'],
};
const SHIELD = 'M0 -21Q9 -15 19 -16Q20 12 0 22Q-20 12 -19 -16Q-9 -15 0 -21Z';

export function entryArt(a: EntryArt): SVGSVGElement {
  const svg = el('svg', { class: `entry-art ${a.type ? ARG_CLASS[a.type] : ''}`, viewBox: '-26 -26 52 52', 'aria-hidden': 'true' });
  if (a.passive) {
    svg.style.background = heroHue(a.hero);
    svg.append(el('g', { transform: 'translate(0 14) scale(0.72)' }, [buildHeroFigure(a.hero)]));
    return svg;
  }
  const g = el('g', { 'stroke-width': 2.4 });
  if (a.skill !== undefined) {
    drawGlyph(g, heroById(a.hero).pads[a.skill] ?? []);
    g.setAttribute('transform', 'scale(1.25)');
  } else if (a.type) g.append(el('path', { d: SHIELD, style: 'fill: var(--sheet)' }), el('path', { d: ARG_SIGN[a.type], class: 'arg-sign', transform: 'scale(1.3)' }));
  else drawGlyph(g, STAT[a.stat ?? ''] ?? []);
  svg.append(g);
  return svg;
}
