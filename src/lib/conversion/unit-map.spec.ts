import { describe, expect, it } from 'vitest';
import { getConvertUnit, PEERS_BY_CATEGORY } from './unit-map';

describe('conversion unit map', () => {
  it('maps supported unit IDs and rejects unknown IDs', () => {
    expect(getConvertUnit('length-kilometer')).toBe('km');
    expect(getConvertUnit('not-a-unit')).toBeUndefined();
    expect(getConvertUnit('toString')).toBeUndefined();
  });

  it('provides unique labels for each category of peer conversions', () => {
    for (const peers of Object.values(PEERS_BY_CATEGORY)) {
      if (!peers) continue;

      const labels = peers.map((peer) => peer.label);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });
});
