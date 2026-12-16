import { describe, expect, it } from 'vitest';
import { lookupAlias } from './alias-index';

describe('alias index', () => {
  it('looks up case-sensitive symbols with their registered casing', () => {
    expect(lookupAlias('km')?.unit.id).toBe('length-kilometer');
    expect(lookupAlias('Km')).toBeUndefined();
  });

  it('looks up case-insensitive word aliases regardless of casing', () => {
    expect(lookupAlias('Meter')?.unit.id).toBe('length-meter');
    expect(lookupAlias('METERS')?.unit.id).toBe('length-meter');
  });
});
