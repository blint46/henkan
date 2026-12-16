import { describe, expect, it, vi } from 'vitest';
import { createCurrencyDataService } from './service';

const createStorage = () => {
  const values = new Map<string, unknown>();
  return {
    get: vi.fn(async (key: string) => ({
      ...(values.has(key) ? { [key]: values.get(key) } : {}),
    })),
    set: vi.fn(async (items: Record<string, unknown>) => {
      for (const [key, value] of Object.entries(items)) values.set(key, value);
    }),
    values,
  };
};

const jsonResponse = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200 });

describe('currency data service', () => {
  it('fetches and stores the latest rates once per UTC day', async () => {
    const storage = createStorage();
    const fetcher = vi.fn(async () =>
      jsonResponse([
        { date: '2026-12-16', base: 'USD', quote: 'HUF', rate: 342.85 },
        { date: '2026-12-16', base: 'USD', quote: 'EUR', rate: 0.93 },
      ]),
    );
    const now = () => Date.parse('2026-12-16T13:00:00Z');
    const service = createCurrencyDataService(storage, fetcher, now);

    const first = await service.getRates('usd');
    const second = await service.getRates('USD');

    expect(first).toEqual(second);
    expect(first.rates.HUF).toBe(342.85);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      'https://api.frankfurter.dev/v2/rates?base=USD',
    );
  });

  it('does not use a previous day cache when the latest request fails', async () => {
    const storage = createStorage();
    storage.values.set('henkan:fx:rates:USD', {
      base: 'USD',
      date: '2026-12-15',
      fetchedAt: Date.parse('2026-12-15T13:00:00Z'),
      rates: { HUF: 340 },
    });
    const service = createCurrencyDataService(
      storage,
      vi.fn(async () => new Response('', { status: 503 })),
      () => Date.parse('2026-12-16T13:00:00Z'),
    );

    await expect(service.getRates('USD')).rejects.toThrow(
      'Frankfurter request failed (503)',
    );
  });

  it('only exposes fiat currency options from the provider', async () => {
    const storage = createStorage();
    const fetcher = vi.fn(async () =>
      jsonResponse([
        {
          iso_code: 'USD',
          name: 'United States Dollar',
          symbol: '$',
          type: 'currency',
        },
        { iso_code: 'BTC', name: 'Bitcoin', symbol: '₿', type: 'crypto' },
        { iso_code: 'XAU', name: 'Gold', symbol: 'oz t', type: 'metal' },
      ]),
    );
    const service = createCurrencyDataService(
      storage,
      fetcher,
      () => Date.parse('2026-12-16T13:00:00Z'),
    );

    await expect(service.getCurrencies()).resolves.toEqual([
      { code: 'USD', name: 'United States Dollar', symbol: '$' },
    ]);
  });
});
