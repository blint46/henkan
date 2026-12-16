import { currencyRegistry } from './registry';

export const DEFAULT_TARGET_CURRENCIES = ['HUF'];

const isCurrencyCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z]{3}$/.test(value);

/** Holds target choices in this content-script page context only. */
export const createTargetCurrencyStore = () => {
  let targets = [...DEFAULT_TARGET_CURRENCIES];

  return {
    async get(): Promise<string[]> {
      return [...targets];
    },

    async add(code: string): Promise<string[]> {
      const normalized = currencyRegistry.normalizeCode(code);
      if (!isCurrencyCode(normalized)) {
        throw new Error(`Unsupported target currency: ${code}`);
      }

      if (!targets.includes(normalized)) targets = [...targets, normalized];
      return [...targets];
    },
  };
};
