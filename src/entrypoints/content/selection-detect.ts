import { detectCurrencies } from '@/lib/currencies/detect';
import type { CurrencyMatch, DetectedCurrency } from '@/lib/currencies/types';
import { detectUnits } from '@/lib/units/detect';
import { isInsideSkipped } from '@/lib/units/dom-rules';
import {
  appendOriginal,
  appendSynthetic,
  createExtracted,
  mapRange,
  originalRange,
  type ExtractedText,
} from '@/lib/units/text-map';
import type { DetectedUnit, SourceRange, UnitMatch } from '@/lib/units/types';

export type DetectedSelectionItem =
  | { kind: 'unit'; detection: DetectedUnit }
  | { kind: 'currency'; detection: DetectedCurrency };

/**
 * Extract the selected text with a per-character source map. The detector
 * works on normalized text, so offsets must be mapped back to real DOM text
 * nodes before they can be highlighted or used to anchor a popover.
 */
const extractRange = (range: Range): ExtractedText | null => {
  const root = range.commonAncestorContainer;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];

  if (root instanceof Text) nodes.push(root);

  let current = walker.nextNode();
  while (current) {
    if (current instanceof Text) nodes.push(current);
    current = walker.nextNode();
  }

  const extracted = createExtracted();
  let previous: Text | null = null;

  for (const node of nodes) {
    if (!range.intersectsNode(node)) continue;
    if (node.parentElement && isInsideSkipped(node.parentElement)) continue;

    let from = 0;
    let to = node.data.length;
    if (node === range.startContainer) from = range.startOffset;
    if (node === range.endContainer) to = range.endOffset;
    if (from >= to) continue;

    // Keep text from adjacent blocks from joining into a bogus word.
    if (previous && previous.parentElement !== node.parentElement) {
      appendSynthetic(extracted, ' ');
    }

    for (let index = from; index < to; index += 1) {
      const char = node.data[index];
      if (char !== undefined) appendOriginal(extracted, char, node, index);
    }
    previous = node;
  }

  return extracted.text.trim().length > 0 ? extracted : null;
};

/** Detect units and currencies in the current selection only. */
export const detectInSelection = (
  selection: Selection,
): DetectedSelectionItem[] => {
  const results: DetectedSelectionItem[] = [];

  for (let index = 0; index < selection.rangeCount; index += 1) {
    const extracted = extractRange(selection.getRangeAt(index));
    if (!extracted) continue;

    const currencyMatches = detectCurrencies(extracted.text);
    const { detections: unitMatches } = detectUnits(extracted.text);
    const nonOverlappingUnitMatches = unitMatches.filter(
      (unitMatch) =>
        !currencyMatches.some(
          (currencyMatch) =>
            unitMatch.start < currencyMatch.end &&
            currencyMatch.start < unitMatch.end,
        ),
    );
    const detections: Array<
      | { kind: 'unit'; match: UnitMatch }
      | { kind: 'currency'; match: CurrencyMatch }
    > = [
      ...nonOverlappingUnitMatches.map((match) => ({ kind: 'unit' as const, match })),
      ...currencyMatches.map((match) => ({ kind: 'currency' as const, match })),
    ].sort((first, second) => first.match.start - second.match.start);

    for (const entry of detections) {
      if (entry.kind === 'unit') {
        const detection = entry.match;
        const range = mapRange(extracted, detection.start, detection.end);
        if (!range) continue;
        results.push({
          kind: 'unit',
          detection: {
            ...detection,
            ...originalRange(extracted, detection.start, detection.end),
            range,
          },
        });
      } else {
        const detection = entry.match;
        const range = mapRange(extracted, detection.start, detection.end);
        if (!range) continue;
        results.push({
          kind: 'currency',
          detection: {
            ...detection,
            ...originalRange(extracted, detection.start, detection.end),
            range,
          },
        });
      }
    }
  }

  return results;
};

export const toDomRange = (source: SourceRange): Range => {
  const range = document.createRange();
  range.setStart(source.startNode, source.startOffset);
  range.setEnd(source.endNode, source.endOffset);
  return range;
};
