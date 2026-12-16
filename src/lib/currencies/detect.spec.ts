import { describe, expect, it } from 'vitest';
import { detectCurrencies } from './detect';

describe('detectCurrencies', () => {
  it.each([
    ['$5', 'USD', [5]],
    ['€20', 'EUR', [20]],
    ['20 EUR', 'EUR', [20]],
    ['20 dollars', 'USD', [20]],
    ['20 pounds', 'GBP', [20]],
    ['20 pesos', 'MXN', [20]],
    ['10 Canadian dollars', 'CAD', [10]],
    ['10 Japanese yen', 'JPY', [10]],
    ['5000 forint', 'HUF', [5000]],
    ['5 Ft', 'HUF', [5]],
  ])('detects currency expression %s', (input, code, values) => {
    expect(detectCurrencies(input)).toMatchObject([{ code, values, raw: input }]);
  });

  it.each([
    ['$5–$10', [5, 10]],
    ['5–10 Ft', [5, 10]],
    ['5€–10€', [5, 10]],
    ['5–10 USD', [5, 10]],
    ['5 USD to 10 USD', [5, 10]],
    ['20 EUR through 25 EUR', [20, 25]],
  ])('detects currency range %s', (input, values) => {
    expect(detectCurrencies(input)).toMatchObject([{ values, raw: input }]);
  });

  it('does not merge a range with two different currency markers', () => {
    expect(detectCurrencies('$5–€10')).toMatchObject([
      { code: 'USD', values: [5] },
      { code: 'EUR', values: [10] },
    ]);
  });

  it('only treats valid ISO codes as currency aliases', () => {
    expect(detectCurrencies('5 ABC')).toEqual([]);
    expect(detectCurrencies('5 all')).toEqual([]);
    expect(detectCurrencies('5 HUF')).toMatchObject([{ code: 'HUF' }]);
  });

  it('distinguishes the currency symbol Ft from the unit abbreviation ft', () => {
    expect(detectCurrencies('5 Ft')).toMatchObject([{ code: 'HUF' }]);
    expect(detectCurrencies('5 ft')).toEqual([]);
  });

  it('does not partially match currency symbols with letter suffixes', () => {
    expect(detectCurrencies('$5m')).toEqual([]);
  });

  it('detects common pound and yen symbols with their default currencies', () => {
    expect(detectCurrencies('£5')).toMatchObject([{ code: 'GBP' }]);
    expect(detectCurrencies('¥5')).toMatchObject([{ code: 'JPY' }]);
  });

  it('does not treat pound-force or pound-foot measurements as currencies', () => {
    expect(detectCurrencies('5 pound-force')).toEqual([]);
    expect(detectCurrencies('5 pound-foot')).toEqual([]);
    expect(detectCurrencies('5 pounds per square inch')).toEqual([]);
  });

  it('detects currencies in a longer selection with correct offsets', () => {
    const input = 'Price: $5 today';
    expect(detectCurrencies(input)).toMatchObject([
      { raw: '$5', start: 7, end: 9, code: 'USD' },
    ]);
  });
});
