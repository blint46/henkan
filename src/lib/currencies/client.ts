import type { CurrencyOption, CurrencyRateSet } from './types';
import { currencyRegistry } from './registry';

type CurrencyRequest =
  | { type: 'henkan:currency-rates'; base: string }
  | { type: 'henkan:currency-options' };

export const getCurrencyRates = async (
  base: string,
): Promise<CurrencyRateSet> => {
  const result = await browser.runtime.sendMessage({
    type: 'henkan:currency-rates',
    base: currencyRegistry.normalizeCode(base),
  } satisfies CurrencyRequest);
  if (result && typeof result === 'object' && 'error' in result) {
    throw new Error(String(result.error));
  }
  if (!result || typeof result !== 'object' || !('rates' in result)) {
    throw new Error('Could not load exchange rates');
  }
  return result as CurrencyRateSet;
};

export const getCurrencyOptions = async (): Promise<CurrencyOption[]> => {
  const result = await browser.runtime.sendMessage({
    type: 'henkan:currency-options',
  } satisfies CurrencyRequest);
  if (result && typeof result === 'object' && 'error' in result) {
    throw new Error(String(result.error));
  }
  if (!Array.isArray(result)) throw new Error('Could not load currencies');
  return result as CurrencyOption[];
};
