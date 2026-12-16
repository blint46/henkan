import { describe, expect, it } from 'vitest';
import { UNITS } from './registry';
import { UNIT_CATEGORIES } from './types';

describe('unit registry', () => {
  it('assigns every unit a unique stable ID', () => {
    const identifiers = UNITS.map((unit) => unit.id);

    expect(new Set(identifiers).size).toBe(identifiers.length);
  });

  it('does not assign the same alias spelling to different units', () => {
    const unitByExactAlias = new Map<string, string>();
    const unitByInsensitiveAlias = new Map<string, string>();

    for (const unit of UNITS) {
      for (const alias of unit.aliases) {
        expect(
          unitByExactAlias.get(alias.text),
          `alias "${alias.text}" is assigned to multiple units`,
        ).toBeUndefined();
        unitByExactAlias.set(alias.text, unit.id);

        if (!alias.caseSensitive) {
          const normalizedAlias = alias.text.toLowerCase();
          expect(
            unitByInsensitiveAlias.get(normalizedAlias),
            `case-insensitive alias "${alias.text}" is assigned to multiple units`,
          ).toBeUndefined();
          unitByInsensitiveAlias.set(normalizedAlias, unit.id);
        }
      }
    }
  });

  it('assigns every unit to a declared category', () => {
    const categories = new Set<string>(UNIT_CATEGORIES);

    expect(UNITS.every((unit) => categories.has(unit.category))).toBe(true);
  });
});
