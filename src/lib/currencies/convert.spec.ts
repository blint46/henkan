import { describe, expect, it } from 'vitest';
import { getCurrencyConversions } from './convert';
import type { CurrencyMatch, CurrencyRateSet } from './types';

const match: CurrencyMatch = {
  raw: '$5',
  values: [5],
  code: 'USD',
  start: 0,
  end: 2,
};

const rateSet: CurrencyRateSet = {
  base: 'USD',
  date: '2026-12-16',
  fetchedAt: 0,
  rates: { HUF: 360, EUR: 0.9 },
};

describe('getCurrencyConversions', () => {
  it('converts source values and shows target-per-source rates', () => {
    expect(getCurrencyConversions(match, ['HUF'], rateSet)).toEqual([
      {
        key: 'HUF',
        valueText: '1,800 HUF',
        rateText: '360 HUF/USD',
        copyText: '1,800 HUF',
      },
    ]);
  });

  it('converts both values in a range', () => {
    expect(
      getCurrencyConversions({ ...match, values: [5, 10] }, ['HUF'], rateSet)[0]
        ?.valueText,
    ).toBe('1,800 – 3,600 HUF');
  });

  it('uses a unit rate when the target and source are the same', () => {
    expect(
      getCurrencyConversions(
        { ...match, code: 'HUF' },
        ['HUF'],
        { ...rateSet, base: 'HUF', rates: {} },
      )[0]?.rateText,
    ).toBe('1 HUF/HUF');
  });

  it('skips missing quotes', () => {
    expect(getCurrencyConversions(match, ['CAD'], rateSet)).toEqual([]);
  });
});
