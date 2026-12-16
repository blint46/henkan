const formatterFor = (code: string): Intl.NumberFormat => {
  const currencyFormatter = new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: code,
  });
  const { minimumFractionDigits, maximumFractionDigits } =
    currencyFormatter.resolvedOptions();
  return new Intl.NumberFormat(undefined, {
    minimumFractionDigits,
    maximumFractionDigits,
    useGrouping: true,
  });
};

export const formatCurrencyValues = (
  values: number[],
  code: string,
): string => {
  const formatter = formatterFor(code);
  return values.map((value) => formatter.format(value)).join(' – ');
};

const rateFormatter = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 6,
  useGrouping: true,
});

export const formatRate = (rate: number): string => rateFormatter.format(rate);
