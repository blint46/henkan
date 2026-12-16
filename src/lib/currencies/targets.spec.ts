import { describe, expect, it } from 'vitest';
import {
  createTargetCurrencyStore,
  DEFAULT_TARGET_CURRENCIES,
} from './targets';

describe('target currency store', () => {
  it('keeps additions for this page session and resets with a new page context', async () => {
    const currentPage = createTargetCurrencyStore();

    await expect(currentPage.get()).resolves.toEqual(DEFAULT_TARGET_CURRENCIES);
    await expect(currentPage.add('EUR')).resolves.toEqual(['HUF', 'EUR']);
    await expect(currentPage.get()).resolves.toEqual(['HUF', 'EUR']);

    const refreshedPage = createTargetCurrencyStore();
    await expect(refreshedPage.get()).resolves.toEqual(DEFAULT_TARGET_CURRENCIES);
  });
});
