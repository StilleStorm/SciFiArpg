import { describe, expect, it } from 'vitest';
import { sameHand, splitStyle } from './look';

describe('the style of a piece in two', () => {
  it('keeps what the pen changes apart from how the piece is inked', () => {
    const s = splitStyle('stroke: var(--accent); stroke-width: 2.6; opacity: 0.35; stroke-dashoffset: 12.5; stroke-dasharray: 40, 2; fill: none;');
    expect(s.rest).toBe('stroke:var(--accent);fill:none;');
    expect(s.hand).toEqual({ alpha: 0.35, dash: [40, 2], dashAt: 12.5, visible: null, shown: null, width: 2.6 });
  });
  it('knows a piece hidden by hand and one put back', () => {
    expect(splitStyle('visibility: hidden;').hand?.visible).toBe(false);
    expect(splitStyle('display: none;').hand?.shown).toBe(false);
    expect(splitStyle('').hand).toBeNull();
    expect(splitStyle('fill: red').hand).toBeNull();
  });
  it('leaves to the sheet what only the sheet can work out', () => {
    expect(splitStyle('opacity: var(--faint); stroke-width: calc(2px * var(--k))')).toEqual({ rest: 'opacity:var(--faint);stroke-width:calc(2px * var(--k));', hand: null });
  });
  it('lets the pieces of a group inherit what is written on the group', () => {
    const s = splitStyle('opacity: 0.5; visibility: hidden; stroke-width: 3', true);
    expect(s.rest).toBe('visibility:hidden;stroke-width:3;');
    expect(s.hand?.alpha).toBe(0.5);
  });
  it('tells whether the hand moved', () => {
    const a = splitStyle('opacity: 0.5; stroke-dasharray: 4 2').hand;
    expect(sameHand(a, splitStyle('stroke-dasharray: 4 2; opacity: 0.5').hand)).toBe(true);
    expect(sameHand(a, splitStyle('opacity: 0.4; stroke-dasharray: 4 2').hand)).toBe(false);
    expect(sameHand(a, null)).toBe(false);
  });
});
