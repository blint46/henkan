import { describe, expect, it } from 'vitest';
import {
  isBoundary,
  nextWord,
  previousWord,
  skipSpaceBackwards,
} from './text';

describe('text boundary helpers', () => {
  it('recognizes the ends of words as boundaries', () => {
    expect(isBoundary('5 km', 1)).toBe(true);
    expect(isBoundary('5km', 1)).toBe(false);
    expect(isBoundary('5km', 3)).toBe(true);
  });

  it('skips whitespace backwards', () => {
    expect(skipSpaceBackwards('5 km   ', 7)).toBe(4);
  });

  it('reads the next and previous words around an offset', () => {
    expect(nextWord('5   kilometers long', 1)).toBe('kilometers');
    expect(previousWord('about 5 kilometers', 6)).toBe('about');
    expect(nextWord('5 ²', 1)).toBeNull();
    expect(previousWord('5 km', 1)).toBeNull();
  });
});
