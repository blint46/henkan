import {
  NUMBER_PATTERN,
  parseNumberBefore,
  parseNumericString,
} from '../units/number-parser';
import type { CurrencyMatch } from './types';
import {
  currencyRegistry,
} from './registry';

const RANGE_SEPARATOR = String.raw`(?:[-–—~]|[tT][oO]|[tT][hH][rR][oO][uU][gG][hH]|[tT][hH][rR][uU])`;

const suffixAliasRegex = new RegExp(
  `(?<![A-Za-z0-9])(?:${currencyRegistry.aliasPatternSource})(?![A-Za-z0-9])`,
  'gi',
);

const parseSuffixAmount = (
  input: string,
  aliasStart: number,
  aliasEnd: number,
  code: string,
): CurrencyMatch | null => {
  const number = parseNumberBefore(input, aliasStart);
  if (!number || !number.values.every(Number.isFinite)) return null;

  return {
    raw: input.slice(number.start, aliasEnd),
    values: number.values,
    code,
    start: number.start,
    end: aliasEnd,
  };
};

const detectSuffixCurrencies = (input: string): CurrencyMatch[] => {
  const matches: CurrencyMatch[] = [];
  suffixAliasRegex.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = suffixAliasRegex.exec(input)) !== null) {
    const aliasText = currencyRegistry.normalizeAlias(match[0]);
    const code = currencyRegistry.getCodeForAlias(match[0]);
    if (!code) continue;
    const normalizedCode = currencyRegistry.normalizeCode(match[0]);
    if (
      currencyRegistry.codes.has(normalizedCode) &&
      match[0] !== normalizedCode
    ) {
      continue;
    }

    const aliasStart = match.index;
    const aliasEnd = aliasStart + match[0].length;
    const followingText = currencyRegistry.normalizeAlias(
      input.slice(aliasEnd),
    );
    if (
      code === 'GBP' &&
      (aliasText === 'pound' || aliasText === 'pounds') &&
      /^(?:-(?:force|foot)\b|per\s+square\s+inch\b)/.test(followingText)
    ) {
      continue;
    }
    const detection = parseSuffixAmount(input, aliasStart, aliasEnd, code);
    if (detection) matches.push(detection);
  }

  return matches;
};

const symbolPattern = Object.keys(currencyRegistry.symbols)
  .sort((first, second) => second.length - first.length)
  .map((symbol) => symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .join('|');
const prefixSymbolRegex = new RegExp(
  `(?<![A-Za-z0-9])(${symbolPattern})\\s*(${NUMBER_PATTERN})(?:\\s*${RANGE_SEPARATOR}\\s*(?:\\1\\s*)?(${NUMBER_PATTERN}))?(?![A-Za-z0-9])`,
  'gu',
);
const suffixSymbolRangeRegex = new RegExp(
  `(${NUMBER_PATTERN})(?:\\s*(${symbolPattern})\\s*)?\\s*${RANGE_SEPARATOR}\\s*(${NUMBER_PATTERN})\\s*(${symbolPattern})(?![A-Za-z])`,
  'gu',
);
const suffixSymbolRegex = new RegExp(
  `(${NUMBER_PATTERN})\\s*(${symbolPattern})(?![A-Za-z])`,
  'gu',
);

const detectSymbolCurrencies = (input: string): CurrencyMatch[] => {
  const matches: CurrencyMatch[] = [];

  prefixSymbolRegex.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = prefixSymbolRegex.exec(input)) !== null) {
    const symbol = match[1] ?? '';
    const firstValue = parseNumericString(match[2] ?? '');
    const secondRaw = match[3];
    const values = secondRaw
      ? [firstValue, parseNumericString(secondRaw)]
      : [firstValue];
    if (!values.every(Number.isFinite)) continue;

    matches.push({
      raw: match[0],
      values,
      code: currencyRegistry.symbols[symbol] ?? '',
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  suffixSymbolRangeRegex.lastIndex = 0;
  while ((match = suffixSymbolRangeRegex.exec(input)) !== null) {
    const symbol = match[4] ?? '';
    const code = currencyRegistry.symbols[symbol];
    const firstSymbol = match[2];
    if (firstSymbol && currencyRegistry.symbols[firstSymbol] !== code) {
      continue;
    }
    const values = [
      parseNumericString(match[1] ?? ''),
      parseNumericString(match[3] ?? ''),
    ];
    if (!code || !values.every(Number.isFinite)) continue;

    matches.push({
      raw: match[0],
      values,
      code,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  suffixSymbolRegex.lastIndex = 0;
  while ((match = suffixSymbolRegex.exec(input)) !== null) {
    const symbol = match[2] ?? '';
    const code = currencyRegistry.symbols[symbol];
    const value = parseNumericString(match[1] ?? '');
    if (!code || !Number.isFinite(value)) continue;

    matches.push({
      raw: match[0],
      values: [value],
      code,
      start: match.index,
      end: match.index + match[0].length,
    });
  }

  return matches;
};

const isRangeSeparator = (text: string): boolean =>
  new RegExp(`^\\s*${RANGE_SEPARATOR}\\s*$`, 'i').test(text);

const mergeRanges = (input: string, matches: CurrencyMatch[]): CurrencyMatch[] => {
  const sorted = matches
    .filter((match) => match.code)
    .sort(
      (first, second) =>
        first.start - second.start || second.end - first.end,
    );
  const merged: CurrencyMatch[] = [];

  for (const match of sorted) {
    const previous = merged.at(-1);
    if (!previous) {
      merged.push(match);
      continue;
    }

    const between = input.slice(previous.end, match.start);
    if (
      previous.code === match.code &&
      previous.start <= match.start &&
      previous.end >= match.end &&
      match.values.length === 1 &&
      previous.values.includes(match.values[0] ?? Number.NaN)
    ) {
      continue;
    }

    if (
      previous.code === match.code &&
      isRangeSeparator(between) &&
      previous.values.length === 1 &&
      match.values.length === 1
    ) {
      previous.end = match.end;
      previous.raw = input.slice(previous.start, previous.end);
      previous.values.push(match.values[0] ?? Number.NaN);
      continue;
    }

    // A symbol and a code may both mark the same amount (`€5 EUR`).
    if (
      previous.code === match.code &&
      previous.start <= match.end &&
      match.start <= previous.end &&
      previous.values.length === match.values.length &&
      previous.values.every((value, index) => value === match.values[index])
    ) {
      previous.start = Math.min(previous.start, match.start);
      previous.end = Math.max(previous.end, match.end);
      previous.raw = input.slice(previous.start, previous.end);
      continue;
    }

    merged.push(match);
  }

  return merged;
};

/** Detect currency amounts with an ISO code, common name, or common symbol. */
export const detectCurrencies = (input: string): CurrencyMatch[] =>
  mergeRanges(input, [
    ...detectSuffixCurrencies(input),
    ...detectSymbolCurrencies(input),
  ]);
