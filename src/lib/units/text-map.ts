import type { SourceRange } from './types';

/** Synthetic separator between text from different blocks/skipped regions. */
export const BOUNDARY = '\u0000';

export type CharSource = {
  node: Text;
  offset: number;
};

export type ExtractedText = {
  /** NFKC-normalized text used for matching. */
  text: string;
  /** Source for every character in `text`; `null` for synthetic separators. */
  sources: Array<CharSource | null>;
  /** Original text with synthetic separators removed. */
  original: string;
  /** Original offset for every character in `text`. */
  originalIndex: number[];
};

const UNICODE_FRACTION_CHAR = /^[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]$/;

export const normalizeChar = (char: string): string => {
  const normalized = char
    .normalize('NFKC')
    .replaceAll('⁄', '/')
    .replaceAll('∕', '/')
    .replaceAll('′′', '″')
    .replaceAll('−', '-')
    .replace(/[‐‑]/g, '-');

  // Keep a boundary between a whole number and a vulgar fraction so `1½`
  // normalizes to `1 1/2` instead of `11/2`.
  return UNICODE_FRACTION_CHAR.test(char) ? ` ${normalized}` : normalized;
};

export const createExtracted = (): ExtractedText => ({
  text: '',
  sources: [],
  original: '',
  originalIndex: [],
});

export const appendOriginal = (
  extracted: ExtractedText,
  char: string,
  node: Text,
  offset: number,
): void => {
  const base = extracted.original.length;
  extracted.original += char;

  for (const normalized of normalizeChar(char)) {
    extracted.text += normalized;
    extracted.sources.push({ node, offset });
    extracted.originalIndex.push(base);
  }
};

export const appendSynthetic = (extracted: ExtractedText, char: string): void => {
  const base = extracted.original.length;
  extracted.text += char;
  extracted.sources.push(null);
  extracted.originalIndex.push(base);
};

export const sourceAt = (
  extracted: ExtractedText,
  index: number,
  direction: 1 | -1,
): CharSource | null => {
  if (direction === 1) {
    for (let cursor = index; cursor < extracted.sources.length; cursor += 1) {
      const source = extracted.sources[cursor];
      if (source) return source;
    }
    return null;
  }

  for (let cursor = index; cursor >= 0; cursor -= 1) {
    const source = extracted.sources[cursor];
    if (source) return source;
  }
  return null;
};

export const mapRange = (
  extracted: ExtractedText,
  start: number,
  end: number,
): SourceRange | null => {
  const startSource = sourceAt(extracted, start, 1);
  const endSource = sourceAt(extracted, end - 1, -1);
  if (!startSource || !endSource) return null;

  return {
    startNode: startSource.node,
    startOffset: startSource.offset,
    endNode: endSource.node,
    endOffset: endSource.offset + 1,
  };
};

export const originalRange = (
  extracted: ExtractedText,
  start: number,
  end: number,
): { raw: string; start: number; end: number } => {
  const startOffset =
    start < extracted.originalIndex.length
      ? (extracted.originalIndex[start] ?? extracted.original.length)
      : extracted.original.length;
  const endOffset =
    end < extracted.originalIndex.length
      ? (extracted.originalIndex[end] ?? extracted.original.length)
      : extracted.original.length;

  return {
    raw: extracted.original.slice(startOffset, endOffset),
    start: startOffset,
    end: endOffset,
  };
};
