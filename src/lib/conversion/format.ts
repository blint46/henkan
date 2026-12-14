const numberFormatter = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 8,
  useGrouping: true,
});

export const formatValue = (value: number): string =>
  numberFormatter.format(value);

/** Range detections render as `5 – 10 km` on a single row. */
export const formatValues = (values: number[]): string =>
  values.map(formatValue).join(' – ');
