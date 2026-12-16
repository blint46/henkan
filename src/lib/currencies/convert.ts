import type { CurrencyMatch, CurrencyRateSet } from './types';
import { formatCurrencyValues, formatRate } from './format';

export type CurrencyConversionRow = {
  key: string;
  valueText: string;
  rateText: string;
  copyText: string;
};

export const getCurrencyConversions = (
  match: CurrencyMatch,
  targets: string[],
  rateSet: CurrencyRateSet,
): CurrencyConversionRow[] =>
  targets.flatMap((target) => {
    const rate =
      target === match.code
        ? 1
        : rateSet.base === match.code
          ? rateSet.rates[target]
          : undefined;
    if (!rate || !Number.isFinite(rate)) return [];

    const values = match.values.map((value) => value * rate);
    if (!values.every(Number.isFinite)) return [];

    const valueText = `${formatCurrencyValues(values, target)} ${target}`;
    return [
      {
        key: target,
        valueText,
        rateText: `${formatRate(rate)} ${target}/${match.code}`,
        copyText: valueText,
      },
    ];
  });
