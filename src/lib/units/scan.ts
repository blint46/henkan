import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { detectUnits } from './detect';
import { isInsideSkipped, SKIP_SELECTOR } from './dom-rules';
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

const BLOCK_SELECTOR = [...BLOCK_TAGS].join(',');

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

export type ScanListener = (result: ScanUnitResult) => void;

const logScanResult = (result: ScanUnitResult): void => {
  if (result.detections.length === 0 && result.diagnostics.length === 0) return;

  console.groupCollapsed(
    `[Henkan] ${result.element.tagName.toLowerCase()} — ${result.detections.length} unit${result.detections.length === 1 ? '' : 's'}`,
  );

  if (result.detections.length > 0) {
    console.table(
      result.detections.map((detection) => ({
        raw: detection.raw,
        values: detection.values.join('–'),
        category: detection.category,
        unit: detection.unit.symbol,
        confidence: detection.confidence,
      })),
    );
  }

  if (result.diagnostics.length > 0) {
    console.table(
      result.diagnostics.map((diagnostic) => ({
        raw: diagnostic.raw,
        knownUnit: diagnostic.knownUnit.symbol,
        unknownToken: diagnostic.unknownToken,
        reason: diagnostic.reason,
      })),
    );
  }

  console.groupEnd();
};

const nearestBlock = (node: Node): Element | null => {
  const start = node instanceof Element ? node : node.parentElement;
  if (!start || isInsideSkipped(start)) return null;

  let element: Element | null = start;
  while (element) {
    if (isBlockElement(element)) return element;
    element = element.parentElement;
  }
  return null;
};

/** Every scannable block in `node`'s subtree, including `node` itself. */
const collectBlocks = (node: Node): Element[] => {
  if (!(node instanceof Element)) return [];

  const blocks: Element[] = [];
  if (isBlockElement(node) && !isInsideSkipped(node)) blocks.push(node);

  for (const element of node.querySelectorAll(BLOCK_SELECTOR)) {
    if (!isInsideSkipped(element)) blocks.push(element);
  }

  return blocks;
};

export type ScannerOptions = {
  /** Subtree to scan. Defaults to `document.body`. */
  root?: Element | null;
  /** Receives every result. Defaults to console logging. */
  listener?: ScanListener;
};

/**
 * Scans block-level elements and reports detections through `listener`.
 * Mutations are debounced; only affected blocks are rescanned.
 */
export const startUnitScanner = (
  ctx: ContentScriptContext,
  { root = document.body, listener = logScanResult }: ScannerOptions = {},
): void => {
  if (!root) return;

  const pending = new Set<Element>();
  const removed = new Set<Element>();
  /** Blocks that currently have reported results. */
  const reported = new WeakSet<Element>();
  let timer: number | undefined;

  const reportEmpty = (element: Element): void => {
    listener({ element, detections: [], diagnostics: [] });
  };

  /**
   * Reports a block's current results. A block that previously reported
   * results and now has none emits exactly one empty result, so listeners can
   * drop stale UI.
   */
  const emit = (element: Element): void => {
    const result = element.isConnected ? scanElement(element) : null;
    const hasResults =
      result !== null &&
      (result.detections.length > 0 || result.diagnostics.length > 0);

    if (hasResults) {
      reported.add(element);
      listener(result);
      return;
    }

    if (reported.delete(element)) reportEmpty(element);
  };

  /**
   * Drains queued blocks. Removals are cleared first: a block that was removed
   * and re-added before the flush is still connected, so it gets rescanned
   * instead of reported empty.
   */
  const flush = (): void => {
    timer = undefined;

    for (const element of removed) {
      if (element.isConnected) continue;
      if (reported.delete(element)) reportEmpty(element);
    }
    removed.clear();

    const elements = [...pending];
    pending.clear();
    for (const element of elements) emit(element);
  };

  const scheduleFlush = (): void => {
    if (timer === undefined) timer = ctx.setTimeout(flush, 100);
  };

  const enqueue = (element: Element | null): void => {
    if (!element) return;
    pending.add(element);
    scheduleFlush();
  };

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      enqueue(nearestBlock(mutation.target));
      if (mutation.type === 'characterData') continue;

      for (const added of mutation.addedNodes) {
        for (const element of collectBlocks(added)) enqueue(element);
        enqueue(nearestBlock(added));
      }

      for (const removedNode of mutation.removedNodes) {
        for (const element of collectBlocks(removedNode)) removed.add(element);
      }
    }

    if (removed.size > 0) scheduleFlush();
  });

  observer.observe(root, {
    childList: true,
    characterData: true,
    subtree: true,
  });

  ctx.onInvalidated(() => observer.disconnect());

  for (const element of collectBlocks(root)) emit(element);
};
