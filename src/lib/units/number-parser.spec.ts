import { describe, expect, it } from 'vitest';
import { parseNumberBefore, parseNumericString } from './number-parser';

describe('parseNumericString', () => {
  it('parses grouped decimals and scientific notation', () => {
    expect(parseNumericString('1,234.5e2')).toBe(123450);
    expect(parseNumericString('1 234,5')).toBe(1234.5);
  });

  it('supports powers and signs', () => {
    expect(parseNumericString('-2^3')).toBe(-8);
    expect(parseNumericString('+2E-3')).toBe(0.002);
  });
});

describe('parseNumberBefore', () => {
  it.each([
    ['about 5½ kg', [5.5]],
    ['weight 1 1/4 kg', [1.25]],
    ['length 5–10 km', [5, 10]],
    ['height 5 ft', [5]],
  ])('parses values before a unit in %s', (input, expectedValues) => {
    const unitStart = input.lastIndexOf(' ');
    expect(parseNumberBefore(input, unitStart)?.values).toEqual(expectedValues);
  });

  it('does not parse a number embedded in a word', () => {
    expect(parseNumberBefore('abc5 kg', 5)).toBeNull();
  });
});
