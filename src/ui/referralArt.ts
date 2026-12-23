/** The picture on each referral card: one thing that stands in that department, cut from flat colour on a ground of its own. */
import { el } from '../render/svg';
import type { ReferralId } from '../world/referrals';

type Shape = readonly [d: string, fill: string];
const CREAM = '#fbf4e1';
const DARK = '#38424a';
const rect = (x0: number, y0: number, x1: number, y1: number): string => `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
const file = (x: number, y: number, w: number, h: number, fill: string): Shape => [rect(x, y - h, x + w, y), fill];

const ART: Record<ReferralId, { ground: string; floor: string; shapes: readonly Shape[]; lines: string }> = {
  // a tureen with a ladle, and the steam that is served with it
  stolowka: {
    ground: '#a9c9a4', floor: '#8fb18b',
    shapes: [['M40-86L74-22L66-16L30-80Z', '#c9c2b2'], ['M-66-22H66C64 14 40 30 0 30C-40 30-64 14-66-22Z', CREAM], ['M-74-28H74V-18H-74Z', '#7f98a6'], ['M-30 30H30L36 40H-36Z', '#7f98a6']],
    lines: 'M-34-44C-42-54-26-60-34-72M-8-44C-16-54 0-62-8-76M18-44C10-54 26-60 18-72M-44-4C-40 8-30 16-18 19',
  },
  // a ladder set against a wall that has a door
  skrot: {
    ground: '#e0c79a', floor: '#c9ad7d',
    shapes: [[rect(-96, -50, 26, 40), '#b99a78'], [rect(-78, -30, -44, 40), DARK], ['M36 40L-6-84L6-88L50 36Z', '#8f7650'], ['M76 40L30-88L42-92L90 36Z', '#8f7650']],
    lines: 'M-96-20H-78M-44-20H26M-96 10H-78M-44 10H26M-10-50V-20M8-20V10M-24-20V-50M12-46L50-60M20-20L60-34M30 6L70-8M-52 6h.1',
  },
  // crates, one open, with a crank sticking out
  zaopatrzenie: {
    ground: '#9fb9c4', floor: '#85a1ad',
    shapes: [[rect(-78, -18, -4, 40), '#c49a6c'], [rect(8, -30, 88, 40), '#b18757'], [rect(-58, -62, 6, -18), '#d3ae80'], ['M8-30L22-52H106L88-30Z', '#d3ae80'], ['M34-46V-78H46V-46Z', DARK], ['M46-78H72V-66H46Z', DARK], ['M66-66H80V-86H66Z', '#7f98a6']],
    lines: 'M-78 10H-4M8 4H88M-30-62V-18M48-30V40M-42 24h16M62 24h14',
  },
  // a blackboard with a lesson and a pointer
  szkolenie: {
    ground: '#cbb3cf', floor: '#b299b8',
    shapes: [[rect(-88, -82, 62, 6), '#8f7650'], [rect(-80, -74, 54, -2), '#3d5a52'], ['M-64 6L-76 40H-66L-52 6ZM38 6L52 40H42L26 6Z', '#8f7650'], ['M96-60L58-34L62-28L100-54Z', '#c9a184']],
    lines: '',
  },
  // a safe with its door ajar and folders inside
  tajna: {
    ground: '#8c9aa8', floor: '#74838f',
    shapes: [[rect(-60, -84, 44, 36), '#5f6f7a'], [rect(-48, -72, 32, 24), DARK], file(-40, 20, 16, 66, '#d8c9a0'), file(-24, 20, 13, 58, '#a58bb0'), file(-11, 20, 17, 72, '#8fa67c'), file(6, 20, 14, 60, '#c79a7c'), ['M44-84L92-98V48L44 36Z', '#7f8f99']],
    lines: 'M68-36a11 12 0 1 0 .1 0M68-46V-14M58-26L78-34M-50 36V44M32 36V44',
  },
  // a till with its drawer out
  kasa: {
    ground: '#e3b9a0', floor: '#cb9f86',
    shapes: [['M-62-40H62L74 14H-74Z', '#7f98a6'], [rect(-34, -78, 34, -40), DARK], [rect(-26, -70, 26, -50), CREAM], [rect(-84, 14, 84, 40), '#6d7f8a'], ['M-70 40H70L78 54H-78Z', CREAM]],
    lines: 'M-44-26h10M-20-26h10M4-26h10M28-26h10M-48-10h10M-22-10h10M6-10h10M32-10h10M-14 27H14M-16-60H16M-40 47h.1M-10 47h.1M20 47h.1M48 47h.1',
  },
  // the table seen from its end, chairs and a carafe
  narada: {
    ground: '#b9a9d0', floor: '#a08fb9',
    shapes: [[rect(-96, -58, -70, 10), '#6d7689'], [rect(70, -58, 96, 10), '#6d7689'], [rect(-48, -84, -18, -30), '#8a93b3'], [rect(18, -84, 48, -30), '#8a93b3'], ['M-52-34H52L100 26H-100Z', '#a8794f'], [rect(-100, 26, 100, 38), '#8a6240'], ['M-8-46H8L13-10H-13Z', '#9fc6cf'], ['M-50-18L-24-18L-32 8L-62 8Z', CREAM], ['M30-18L54-18L66 8L38 8Z', CREAM]],
    lines: 'M-46-10H-32M-50-2H-36M38-10H50M44-2H56',
  },
  // a magnifying glass over a figure that would rather not
  kontrola: {
    ground: '#d9c48f', floor: '#c0ab77',
    shapes: [['M-92 40V4C-92-14-52-14-52 4V40Z', '#7f98a6'], ['M-72-44A17 17 0 1 0-71.9-44Z', '#f0c3a2'], ['M34-88A46 46 0 1 0 34.1-88Z', '#8f7650'], ['M34-76A34 34 0 1 0 34.1-76Z', '#cfe3e6'], ['M62-6L96 34L84 44L50 4Z', '#8f7650']],
    lines: 'M22-46a5 5 0 1 0 .1 0M46-46a5 5 0 1 0 .1 0M22-24Q34-32 46-24M-78-28h.1M-66-28h.1',
  },
  // a tower of files, leaning
  zaleglosci: {
    ground: '#dba78c', floor: '#c38f75',
    shapes: [[rect(-66, 20, 56, 40), '#c79a7c'], [rect(-58, 2, 62, 20), CREAM], [rect(-70, -16, 46, 2), '#a58bb0'], [rect(-52, -34, 60, -16), '#d8c9a0'], [rect(-64, -52, 40, -34), '#8fa67c'], [rect(-44, -70, 62, -52), CREAM], ['M-52-88L46-94L48-76L-50-70Z', '#7f98a6'], [rect(66, 16, 100, 40), '#d8c9a0']],
    lines: 'M-40 11H20M-54-7H10M-34-25H30M-48-43H6M-26-61H34M74 28h16',
  },
};

export function referralArt(id: ReferralId): SVGSVGElement {
  const a = ART[id];
  const svg = el('svg', { viewBox: '-132 -104 264 152', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  const rim = el('g', { style: 'fill: var(--sheet); stroke: var(--sheet)', 'stroke-width': 11 }, a.shapes.map(([d]) => el('path', { d })));
  svg.append(
    el('path', { d: 'M-400-200H400V200H-400Z', style: `fill: ${a.ground}; stroke: none` }),
    el('path', { d: 'M-400 22H400V200H-400Z', style: `fill: ${a.floor}; stroke: none` }),
    rim,
    ...a.shapes.map(([d, fill]) => el('path', { d, style: `fill: ${fill}` })),
    el('path', { d: a.lines, 'stroke-width': 2.4 }),
  );
  // the lesson on the blackboard is written in chalk
  if (id === 'szkolenie') svg.append(el('path', { d: 'M-66-58H-20M-66-44H-34M-66-30H-26M-4-58L18-18L38-58M4-44H32', style: `stroke: ${CREAM}`, 'stroke-width': 2.6 }));
  return svg;
}
