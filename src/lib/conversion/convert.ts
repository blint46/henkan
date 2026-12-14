import convert, { type Unit } from 'convert';
import type { UnitMatch } from '@/lib/units/types';
import { getConvertUnit, PEERS_BY_CATEGORY } from './unit-map';

export type ConvertedRow = {
  label: string;
  values: number[];
};

type NumericConverter = { to(unit: Unit): number };

/**
 * `convert` is typed on literal unit strings; our IDs resolve to literals at
 * runtime, so the dynamic call needs one localized cast.
 */
const convertValue = (value: number, from: Unit, to: Unit): number =>
  (convert(value, from) as unknown as NumericConverter).to(to);

/**
 * Convert one detection into every peer unit `convert` supports. Returns an
 * empty list when our unit or its category has no `convert` equivalent.
 */
export const getConversions = (match: UnitMatch): ConvertedRow[] => {
  const from = getConvertUnit(match.unit.id);
  const peers = PEERS_BY_CATEGORY[match.category];
  if (!from || !peers) return [];

  const rows: ConvertedRow[] = [];
  for (const peer of peers) {
    if (peer.label === match.unit.symbol) continue;

    try {
      const values = match.values.map((value) =>
        convertValue(value, from, peer.unit),
      );
      if (values.every(Number.isFinite)) rows.push({ label: peer.label, values });
    } catch {
      // Some aliases are ambiguous (`m`), and `convert` rejects them.
    }
  }

  return rows;
};
