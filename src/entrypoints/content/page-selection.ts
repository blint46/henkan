import type { SourceRange } from '@/lib/units/types';
import { toDomRange } from './selection-detect';

/** Name of the CSS highlight that re-paints the selection outside detections. */
export const PAGE_SELECTION_HIGHLIGHT = 'henkan-page-selection';

/** Chrome's default light selection wash, used when the page doesn't set one. */
export const FALLBACK_SELECTION_COLOR = '#b1d4fd';

const colorFromRule = (rule: CSSStyleRule, element: Element): string | null => {
  if (!rule.selectorText.includes('::selection')) return null;

  const matches = rule.selectorText.split(',').some((part) => {
    const selector = part.trim().replace(/::selection$/, '').trim();
    if (selector === '') return true;
    try {
      return element.matches(selector);
    } catch {
      return false;
    }
  });

  return matches ? rule.style.backgroundColor || null : null;
};

const colorFromRules = (
  rules: CSSRuleList,
  element: Element,
): string | null => {
  let color: string | null = null;

  for (const rule of rules) {
    if (rule instanceof CSSStyleRule) {
      color = colorFromRule(rule, element) ?? color;
      continue;
    }

    const nested = (rule as CSSGroupingRule).cssRules;
    if (!nested) continue;
    try {
      color = colorFromRules(nested, element) ?? color;
    } catch {
      // Inaccessible nested rules.
    }
  }

  return color;
};

/** The page's own selection color, if it declares one in a readable sheet. */
export const selectionColorFor = (element: Element): string | null => {
  let color: string | null = null;

  for (const sheet of document.styleSheets) {
    try {
      color = colorFromRules(sheet.cssRules, element) ?? color;
    } catch {
      // Cross-origin stylesheet.
    }
  }

  return color;
};

const isPointBefore = (
  node: Node,
  offset: number,
  otherNode: Node,
  otherOffset: number,
): boolean => {
  const point = document.createRange();
  point.setStart(node, offset);
  point.collapse(true);

  const other = document.createRange();
  other.setStart(otherNode, otherOffset);
  other.collapse(true);

  return point.compareBoundaryPoints(Range.START_TO_START, other) < 0;
};

const rangeBetween = (
  startNode: Node,
  startOffset: number,
  endNode: Node,
  endOffset: number,
): Range | null => {
  const range = document.createRange();
  range.setStart(startNode, startOffset);
  range.setEnd(endNode, endOffset);
  return range.collapsed ? null : range;
};

/**
 * Everything in the current selection that is not a detected measurement. The native
 * selection is hidden while the highlight block is showing (its wash would tint
 * the block), so these ranges are painted back as a CSS highlight to keep the
 * browser's selection visible around the units.
 */
export const complementRanges = (
  selection: Selection,
  detections: Array<{ range: SourceRange }>,
): Range[] => {
  const detected = detections.map((detection) => toDomRange(detection.range));
  const complement: Range[] = [];

  for (let index = 0; index < selection.rangeCount; index += 1) {
    const selected = selection.getRangeAt(index);
    const inside = detected
      .filter(
        (range) =>
          selected.compareBoundaryPoints(Range.START_TO_START, range) <= 0 &&
          selected.compareBoundaryPoints(Range.END_TO_END, range) >= 0,
      )
      .sort((a, b) => a.compareBoundaryPoints(Range.START_TO_START, b));

    let cursorNode: Node = selected.startContainer;
    let cursorOffset = selected.startOffset;

    for (const range of inside) {
      if (
        isPointBefore(
          cursorNode,
          cursorOffset,
          range.startContainer,
          range.startOffset,
        )
      ) {
        const piece = rangeBetween(
          cursorNode,
          cursorOffset,
          range.startContainer,
          range.startOffset,
        );
        if (piece) complement.push(piece);
      }

      if (
        isPointBefore(
          cursorNode,
          cursorOffset,
          range.endContainer,
          range.endOffset,
        )
      ) {
        cursorNode = range.endContainer;
        cursorOffset = range.endOffset;
      }
    }

    if (
      isPointBefore(
        cursorNode,
        cursorOffset,
        selected.endContainer,
        selected.endOffset,
      )
    ) {
      const piece = rangeBetween(
        cursorNode,
        cursorOffset,
        selected.endContainer,
        selected.endOffset,
      );
      if (piece) complement.push(piece);
    }
  }

  return complement;
};
