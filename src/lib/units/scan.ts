import { detectUnits } from './detect';
import { isInsideSkipped } from './dom-rules';
import {
  appendOriginal,
  appendSynthetic,
  BOUNDARY,
  createExtracted,
  mapRange,
  originalRange,
  type ExtractedText,
} from './text-map';
import type {
  DetectedUnit,
  ScanUnitResult,
  ScannedDiagnostic,
} from './types';

const BLOCK_TAGS = new Set([
  'address', 'article', 'aside', 'blockquote', 'body', 'caption', 'dd',
  'details', 'dialog', 'div', 'dl', 'dt', 'fieldset', 'figcaption', 'figure',
  'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'header', 'hgroup',
  'hr', 'li', 'main', 'nav', 'ol', 'p', 'pre', 'section', 'summary', 'table',
  'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
]);

const isBlockElement = (element: Element): boolean =>
  BLOCK_TAGS.has(element.tagName.toLowerCase());

const extractText = (root: Element): ExtractedText => {
  const extracted = createExtracted();

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node: Node): number {
        if (node instanceof Text) return NodeFilter.FILTER_ACCEPT;
        if (!(node instanceof Element)) return NodeFilter.FILTER_REJECT;

        if (isInsideSkipped(node)) {
          appendSynthetic(extracted, BOUNDARY);
          return NodeFilter.FILTER_REJECT;
        }

        const tag = node.tagName.toLowerCase();
        if (tag === 'br') {
          appendSynthetic(extracted, ' ');
          return NodeFilter.FILTER_ACCEPT;
        }
        if (tag === 'sup') {
          appendSynthetic(extracted, '^');
          return NodeFilter.FILTER_ACCEPT;
        }
        if (tag === 'sub') return NodeFilter.FILTER_ACCEPT;
        if (isBlockElement(node)) {
          appendSynthetic(extracted, BOUNDARY);
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      },
    },
  );

  let current = walker.nextNode();
  while (current) {
    if (current instanceof Text) {
      const data = current.data;
      for (let index = 0; index < data.length; index += 1) {
        const char = data[index];
        if (char !== undefined) appendOriginal(extracted, char, current, index);
      }
    }
    current = walker.nextNode();
  }

  return extracted;
};

export const scanElement = (element: Element): ScanUnitResult | null => {
  if (!isBlockElement(element) || isInsideSkipped(element)) return null;

  const extracted = extractText(element);
  if (extracted.text.replaceAll(BOUNDARY, '').trim().length === 0) return null;

  const { detections, diagnostics } = detectUnits(extracted.text);

  const mappedDetections: DetectedUnit[] = [];
  for (const detection of detections) {
    const range = mapRange(extracted, detection.start, detection.end);
    if (!range) continue;
    mappedDetections.push({
      ...detection,
      ...originalRange(extracted, detection.start, detection.end),
      range,
    });
  }

  const mappedDiagnostics: ScannedDiagnostic[] = [];
  for (const diagnostic of diagnostics) {
    const range = mapRange(extracted, diagnostic.start, diagnostic.end);
    if (!range) continue;
    mappedDiagnostics.push({
      ...diagnostic,
      ...originalRange(extracted, diagnostic.start, diagnostic.end),
      range,
    });
  }

  return { element, detections: mappedDetections, diagnostics: mappedDiagnostics };
};
