import { describe, expect, it } from 'vitest';
import { findingOf } from './closing';

describe('the finding of a closed ticket', () => {
  it('goes by the share of answers to the point and the longest row', () => {
    expect(findingOf(40, 38, 14)).toBe('bezsporna');
    expect(findingOf(40, 38, 5)).toBe('uzasadniona');
    expect(findingOf(40, 14, 5)).toBe('wiekszosciowa');
    expect(findingOf(40, 2, 1)).toBe('rozped');
    expect(findingOf(0, 0, 0)).toBe('rozped');
  });
});
