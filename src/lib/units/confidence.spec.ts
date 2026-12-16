import { describe, expect, it } from 'vitest';
import { computeConfidence } from './confidence';
import type { AliasOptions } from './types';

const ambiguousAlias: AliasOptions = {
  text: 'm',
  requireSpace: true,
  rejectIfPrecededByCurrency: true,
};

describe('computeConfidence', () => {
  it('starts ambiguous aliases at low confidence', () => {
    expect(computeConfidence('It is 5 m.', ambiguousAlias, 9, 6)).toBe('low');
  });

  it('raises confidence when measurement context is present', () => {
    expect(computeConfidence('The length is 5 m.', ambiguousAlias, 17, 14)).toBe(
      'high',
    );
  });

  it('lowers confidence for version-like context and currency', () => {
    expect(computeConfidence('version 5 m', ambiguousAlias, 11, 8)).toBe('low');
    expect(computeConfidence('$5 m', ambiguousAlias, 4, 1)).toBe('low');
  });

  it('keeps unambiguous aliases high without contextual cues', () => {
    expect(computeConfidence('5 km', { text: 'km' }, 4, 0)).toBe('high');
  });
});
