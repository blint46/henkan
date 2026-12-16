import { describe, expect, it } from 'vitest';
import { detectUnits } from './detect';

describe('detectUnits', () => {
  it('detects a measurement and preserves its source text and offsets', () => {
    const result = detectUnits('The road is 5 km long.');

    expect(result.detections).toHaveLength(1);
    expect(result.detections[0]).toMatchObject({
      raw: '5 km',
      values: [5],
      unit: { id: 'length-kilometer' },
      category: 'length',
      start: 12,
      end: 16,
      confidence: 'high',
    });
    expect(result.diagnostics).toEqual([]);
  });

  it.each([
    ['5°C-10°C', [5, 10]],
    ['5 kg to 10 kg', [5, 10]],
    ['5–10 km', [5, 10]],
  ])('detects a range in %s as one match', (input, values) => {
    expect(detectUnits(input).detections).toMatchObject([
      { raw: input, values },
    ]);
  });

  it('reports an unknown compound instead of a partial detection', () => {
    const result = detectUnits('5 kg/xyz');

    expect(result.detections).toEqual([]);
    expect(result.diagnostics).toMatchObject([
      {
        raw: '5 kg/xyz',
        values: [5],
        unknownToken: 'xyz',
        reason: 'unknown-compound',
      },
    ]);
  });

  it('rejects aliases that are part of ordinary words or currency amounts', () => {
    expect(detectUnits('5 inches').detections).toHaveLength(1);
    expect(detectUnits('5 inside').detections).toEqual([]);
    expect(detectUnits('$5m').detections).toEqual([]);
  });
});
