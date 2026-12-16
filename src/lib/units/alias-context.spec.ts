import { describe, expect, it } from 'vitest';
import { hasCurrencyBefore, matchesAliasContext } from './alias-context';

describe('alias context', () => {
  it('recognizes currency symbols and codes before a number', () => {
    expect(hasCurrencyBefore('$5 m', 1)).toBe(true);
    expect(hasCurrencyBefore('USD 5 m', 4)).toBe(true);
    expect(hasCurrencyBefore('about 5 m', 6)).toBe(false);
  });

  it('requires whitespace for aliases configured with requireSpace', () => {
    const alias = { text: 'K', requireSpace: true };

    expect(matchesAliasContext('5K', alias, 1, 2, 0)).toBe(false);
    expect(matchesAliasContext('5 K', alias, 2, 3, 0)).toBe(true);
  });

  it('rejects ordinary-word continuations but accepts connector words', () => {
    const alias = { text: 'in', rejectIfFollowedByWord: true };

    expect(matchesAliasContext('5 inches', alias, 2, 4, 0)).toBe(false);
    expect(matchesAliasContext('5 in per hour', alias, 2, 4, 0)).toBe(true);
  });
});
