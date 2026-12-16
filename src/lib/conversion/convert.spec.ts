import { describe, expect, it } from 'vitest';
import { getConversions } from './convert';
import { detectUnits } from '../units/detect';

describe('getConversions', () => {
  it('converts a detected measurement into peer units', () => {
    const match = detectUnits('100 cm').detections[0];
    expect(match).toBeDefined();

    const conversions = getConversions(match!);
    const meters = conversions.find((conversion) => conversion.label === 'm');

    expect(meters?.values[0]).toBeCloseTo(1);
    expect(conversions.some((conversion) => conversion.label === 'cm')).toBe(
      false,
    );
  });

  it('returns no conversions for a unit without conversion support', () => {
    const match = detectUnits('5 kg/m²').detections[0];
    expect(match).toBeDefined();
    expect(getConversions(match!)).toEqual([]);
  });

  it('converts both values in a range', () => {
    const match = detectUnits('0°C to 100°C').detections[0];
    expect(match).toBeDefined();

    const fahrenheit = getConversions(match!).find(
      (conversion) => conversion.label === '°F',
    );

    expect(fahrenheit?.values[0]).toBeCloseTo(32);
    expect(fahrenheit?.values[1]).toBeCloseTo(212);
  });
});
