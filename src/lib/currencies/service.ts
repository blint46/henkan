import type { CurrencyOption, CurrencyRateSet } from './types';
import { currencyRegistry } from './registry';

const API_ORIGIN = 'https://api.frankfurter.dev';
const RATE_CACHE_PREFIX = 'henkan:fx:rates:';
const CURRENCY_CACHE_KEY = 'henkan:fx:currencies';

type AsyncStorage = {
  get(key: string): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
};

type FrankfurterRate = {
  date: string;
  base: string;
  quote: string;
  rate: number;
};

type FrankfurterCurrency = {
  iso_code: string;
  name: string;
  symbol: string | null;
  type: string;
};

type CurrencyCache = {
  fetchedAt: number;
  items: CurrencyOption[];
};

const isSameUtcDay = (first: number, second: number): boolean =>
  Number.isFinite(first) &&
  Number.isFinite(second) &&
  new Date(first).toISOString().slice(0, 10) ===
    new Date(second).toISOString().slice(0, 10);

const isRateSet = (value: unknown, base: string): value is CurrencyRateSet =>
  Boolean(
    value &&
      typeof value === 'object' &&
      'base' in value &&
      value.base === base &&
      'fetchedAt' in value &&
      typeof value.fetchedAt === 'number' &&
      'date' in value &&
      typeof value.date === 'string' &&
      'rates' in value &&
      value.rates &&
      typeof value.rates === 'object',
  );

const isCurrencyCache = (value: unknown): value is CurrencyCache =>
  Boolean(
    value &&
      typeof value === 'object' &&
      'fetchedAt' in value &&
      typeof value.fetchedAt === 'number' &&
      'items' in value &&
      Array.isArray(value.items),
  );

const fetchJson = async <T>(fetcher: typeof fetch, url: string): Promise<T> => {
  const response = await fetcher(url);
  if (!response.ok) {
    throw new Error(`Frankfurter request failed (${response.status})`);
  }
  return (await response.json()) as T;
};

export const createCurrencyDataService = (
  storage: AsyncStorage,
  fetcher: typeof fetch = fetch,
  now: () => number = Date.now,
) => {
  const inFlightRates = new Map<string, Promise<CurrencyRateSet>>();
  let inFlightCurrencies: Promise<CurrencyOption[]> | null = null;

  const getRates = async (inputBase: string): Promise<CurrencyRateSet> => {
    const base = currencyRegistry.normalizeCode(inputBase);
    const cacheKey = `${RATE_CACHE_PREFIX}${base}`;
    const cachedData = (await storage.get(cacheKey))[cacheKey];
    const currentTime = now();

    if (
      isRateSet(cachedData, base) &&
      isSameUtcDay(cachedData.fetchedAt, currentTime)
    ) {
      return cachedData;
    }

    const pending = inFlightRates.get(base);
    if (pending) return pending;

    const request = (async (): Promise<CurrencyRateSet> => {
      const rows = await fetchJson<FrankfurterRate[]>(
        fetcher,
        `${API_ORIGIN}/v2/rates?base=${encodeURIComponent(base)}`,
      );
      if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error('Frankfurter returned no rates');
      }

      const rates: Record<string, number> = {};
      let latestDate = '';
      for (const row of rows) {
        if (
          currencyRegistry.normalizeCode(row.base) !== base ||
          !Number.isFinite(row.rate) ||
          row.rate <= 0
        ) {
          continue;
        }
        rates[currencyRegistry.normalizeCode(row.quote)] = row.rate;
        if (row.date > latestDate) latestDate = row.date;
      }

      if (Object.keys(rates).length === 0) {
        throw new Error('Frankfurter returned invalid rates');
      }

      const result: CurrencyRateSet = {
        base,
        date: latestDate,
        rates,
        fetchedAt: now(),
      };
      await storage.set({ [cacheKey]: result });
      return result;
    })();

    inFlightRates.set(base, request);
    try {
      return await request;
    } finally {
      inFlightRates.delete(base);
    }
  };

  const getCurrencies = async (): Promise<CurrencyOption[]> => {
    const cachedData = (await storage.get(CURRENCY_CACHE_KEY))[
      CURRENCY_CACHE_KEY
    ];
    const currentTime = now();
    if (
      isCurrencyCache(cachedData) &&
      isSameUtcDay(cachedData.fetchedAt, currentTime)
    ) {
      return cachedData.items;
    }

    if (inFlightCurrencies) return inFlightCurrencies;

    inFlightCurrencies = (async (): Promise<CurrencyOption[]> => {
      const data = await fetchJson<FrankfurterCurrency[]>(
        fetcher,
        `${API_ORIGIN}/v2/currencies`,
      );
      const items = data
        .filter((currency) => currency.type === 'currency')
        .map((currency) => ({
          code: currencyRegistry.normalizeCode(currency.iso_code),
          name: currency.name,
          symbol: currency.symbol,
        }))
        .sort((first, second) => first.name.localeCompare(second.name));
      if (items.length === 0) {
        throw new Error('Frankfurter returned no currencies');
      }

      await storage.set({
        [CURRENCY_CACHE_KEY]: { fetchedAt: now(), items } satisfies CurrencyCache,
      });
      return items;
    })();

    try {
      return await inFlightCurrencies;
    } finally {
      inFlightCurrencies = null;
    }
  };

  return { getRates, getCurrencies };
};
