import type { SourceRange } from '../units/types';

export type CurrencyMatch = {
  raw: string;
  values: number[];
  code: string;
  start: number;
  end: number;
};

export type DetectedCurrency = CurrencyMatch & {
  range: SourceRange;
};

export type CurrencyOption = {
  code: string;
  name: string;
  symbol: string | null;
};

export type CurrencyRateSet = {
  base: string;
  date: string;
  rates: Record<string, number>;
  fetchedAt: number;
};
