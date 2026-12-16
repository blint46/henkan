import { describe, expect, it } from 'vitest';
import { formatValue, formatValues } from './format';

describe('conversion formatting', () => {
  it('formats a single value with grouping and significant digits', () => {
    expect(formatValue(12345.6789)).toBe('12,345.679');
  });

  it('joins range values with an en dash', () => {
    expect(formatValues([5, 10])).toBe('5 – 10');
  });
});
