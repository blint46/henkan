import { describe, expect, it } from 'vitest';
import { currencyRegistry } from './registry';

describe('currency registry', () => {
  it('normalizes codes and aliases in one place', () => {
    expect(currencyRegistry.normalizeCode(' usd ')).toBe('USD');
    expect(currencyRegistry.normalizeAlias('  CANADIAN Dollar  ')).toBe(
      'canadian dollar',
    );
  });

  it('resolves ISO codes and common English aliases to codes', () => {
    expect(currencyRegistry.getCodeForAlias(' huf ')).toBe('HUF');
    expect(currencyRegistry.getCodeForAlias('Pounds')).toBe('GBP');
    expect(currencyRegistry.getCodeForAlias('Mexican Pesos')).toBe('MXN');
  });

  it('contains the configured supported currency codes and symbols', () => {
    expect(currencyRegistry.codes.has('HUF')).toBe(true);
    expect(currencyRegistry.symbols['£']).toBe('GBP');
    expect(currencyRegistry.symbols['¥']).toBe('JPY');
  });
});
