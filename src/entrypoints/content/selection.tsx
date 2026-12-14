import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createRoot } from 'react-dom/client';
import { getConversions } from '@/lib/conversion/convert';
import type { DetectedUnit } from '@/lib/units/types';
import { blocksForRange } from './blocks';
import {
  complementRanges,
  FALLBACK_SELECTION_COLOR,
  PAGE_SELECTION_HIGHLIGHT,
  selectionColorFor,
} from './page-selection';
import { PopoverLayer, type PopoverItem } from './PopoverLayer';
import popoverStyles from './popover.css?inline';
import { detectInSelection, toDomRange } from './selection-detect';

const CARD_WIDTH = 220;
const ROW_HEIGHT = 34;
const CARD_CHROME = 18;
const MAX_CARD_HEIGHT = 320;
// Slight overlap hides the sub-pixel seam between the highlight and the card.
const GAP = -1;
const EDGE = 8;

/**
 * The browser's native selection paints ABOVE page content, so the highlight
 * block cannot cover it, and its wash would tint the difference-blended block
 * brown. Hide the native wash while the highlight is showing, then paint the
 * selection back for everything that is not a detected unit. Restored as soon
 * as the selection is cleared.
 */
const selectionCss = (color: string): string => `
html body *::selection {
  background-color: transparent !important;
  color: inherit !important;
  text-shadow: none !important;
}
::highlight(${PAGE_SELECTION_HIGHLIGHT}) {
  background-color: ${color};
}
`;

/** Chrome's default light selection wash, used when the page doesn't set one. */
const pageSelectionColor = (selection: Selection): string => {
  const container = selection.getRangeAt(0).startContainer;
  const element =
    container instanceof Element ? container : container.parentElement;

  return (element && selectionColorFor(element)) || FALLBACK_SELECTION_COLOR;
};

type ActiveSelection = {
  signature: string;
  detections: DetectedUnit[];
  ranges: Range[];
};

const signatureOf = (detections: DetectedUnit[]): string =>
  detections
    .map((detection) => `${detection.start}:${detection.end}:${detection.unit.id}`)
    .join('|');

const estimatedHeight = (rowCount: number): number =>
  Math.min(MAX_CARD_HEIGHT, CARD_CHROME + rowCount * ROW_HEIGHT);

type CardPlacement = Pick<
  PopoverItem,
  'left' | 'top' | 'maxHeight' | 'placement'
>;

const placeCard = (rect: DOMRect, rowCount: number): CardPlacement => {
  const height = estimatedHeight(rowCount);
  const left = Math.min(
    Math.max(EDGE, rect.left),
    Math.max(EDGE, window.innerWidth - CARD_WIDTH - EDGE),
  );
  const below = rect.bottom + GAP;
  const fitsBelow = below + height <= window.innerHeight - EDGE;
  const top = fitsBelow
    ? below
    : Math.max(EDGE, rect.top - height - GAP);

  return {
    left,
    top,
    maxHeight: height,
    placement: fitsBelow ? ('below' as const) : ('above' as const),
  };
};

export const startSelectionConverter = (ctx: ContentScriptContext): void => {
  // A difference-blended layer inverts the page beneath it: dark text becomes
  // light on a dark block. It is absolutely positioned in the document (not
  // fixed to the viewport) so the browser scrolls it together with the text;
  // a fixed layer would trail the page by a frame while scrolling.
  const blockHost = document.createElement('div');
  blockHost.setAttribute('data-henkan-highlight', '');
  blockHost.style.cssText =
    'position:absolute;top:0;left:0;width:100%;height:100%;pointer-events:none;' +
    'z-index:2147482998;mix-blend-mode:difference;';
  document.body.appendChild(blockHost);

  const selectionStyle = document.createElement('style');
  selectionStyle.setAttribute('data-henkan-selection', '');

  const host = document.createElement('div');
  host.setAttribute('data-henkan-popovers', '');
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });
  const popoverStyle = document.createElement('style');
  popoverStyle.textContent = popoverStyles;
  shadow.appendChild(popoverStyle);

  const container = document.createElement('div');
  shadow.appendChild(container);
  const root = createRoot(container);

  let active: ActiveSelection | null = null;
  let hoveredId: number | null = null;
  let hideTimer: number | null = null;

  const paintBlocks = (): void => {
    const current = active;
    const blocks = current
      ? current.ranges.flatMap((range) => blocksForRange(range))
      : [];
    // Blocks come back in viewport coordinates; convert them to the host's
    // document coordinates so they stay glued to the text while scrolling.
    const origin = blockHost.getBoundingClientRect();

    blockHost.replaceChildren(
      ...blocks.map((block) => {
        const element = document.createElement('div');
        element.style.cssText =
          `position:absolute;left:${block.left - origin.left}px;` +
          `top:${block.top - origin.top}px;` +
          `width:${block.width}px;height:${block.height}px;` +
          `background:#eeeeee;border-radius:2px;`;
        return element;
      }),
    );
  };

  const paint = (items: PopoverItem[]): void => {
    paintBlocks();
    root.render(<PopoverLayer items={items} />);
  };

  /** Render only the card for the unit currently under the pointer. */
  const renderHovered = (): void => {
    if (!active || hoveredId === null) {
      paint([]);
      return;
    }

    const detection = active.detections[hoveredId];
    const range = active.ranges[hoveredId];
    if (!detection || !range) {
      paint([]);
      return;
    }

    const rows = getConversions(detection);
    const rect = range.getBoundingClientRect();
    if (rows.length === 0 || (rect.width === 0 && rect.height === 0)) {
      paint([]);
      return;
    }

    paint([
      {
        id: hoveredId,
        ...placeCard(rect, rows.length),
        rows,
      },
    ]);
  };

  const cancelHide = (): void => {
    if (hideTimer !== null) {
      window.clearTimeout(hideTimer);
      hideTimer = null;
    }
  };

  const scheduleHide = (): void => {
    if (hideTimer !== null) return;
    hideTimer = window.setTimeout(() => {
      hideTimer = null;
      hoveredId = null;
      renderHovered();
    }, 150);
  };

  /** Paint the browser's selection back around the units we cover. */
  const paintPageSelection = (
    selection: Selection,
    detections: DetectedUnit[],
  ): void => {
    if (!('highlights' in CSS)) return;
    CSS.highlights.set(
      PAGE_SELECTION_HIGHLIGHT,
      new Highlight(...complementRanges(selection, detections)),
    );
  };

  const clear = (): void => {
    cancelHide();
    active = null;
    hoveredId = null;
    selectionStyle.remove();
    if ('highlights' in CSS) CSS.highlights.delete(PAGE_SELECTION_HIGHLIGHT);
    paint([]);
  };

  const update = (): void => {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      if (active) clear();
      return;
    }

    const anchor = selection.anchorNode;
    if (
      anchor &&
      (anchor === host || host.contains(anchor) || shadow.contains(anchor))
    ) {
      return;
    }

    const detections = detectInSelection(selection);
    if (detections.length === 0) {
      if (active) clear();
      return;
    }

    const signature = signatureOf(detections);
    const ranges = detections.map((detection) => toDomRange(detection.range));
    // The rest of the selection can change without changing the detections.
    paintPageSelection(selection, detections);
    if (active?.signature === signature) return;

    active = { signature, detections, ranges };
    selectionStyle.textContent = selectionCss(pageSelectionColor(selection));
    // Keep the rules last so they win the cascade over page selection styles.
    document.body.appendChild(selectionStyle);
    hoveredId = null;
    paint([]);
  };

  const rangeContainsPoint = (range: Range, x: number, y: number): boolean =>
    [...range.getClientRects()].some(
      (rect) =>
        x >= rect.left - 2 &&
        x <= rect.right + 2 &&
        y >= rect.top - 2 &&
        y <= rect.bottom + 2,
    );

  const updateHover = (x: number, y: number): void => {
    const current = active;
    if (!current) return;

    const index = current.ranges.findIndex((range) =>
      rangeContainsPoint(range, x, y),
    );
    const next = index >= 0 ? index : null;

    if (next === null) {
      scheduleHide();
      return;
    }

    cancelHide();
    if (next === hoveredId) return;
    hoveredId = next;
    renderHovered();
  };

  const onMouseMove = (event: MouseEvent): void => {
    // Ignore the drag that creates the selection; only hover afterwards.
    if (event.buttons !== 0) return;
    // Keep the card open while the pointer is over it (to reach the copy button).
    if (event.composedPath().includes(host)) {
      cancelHide();
      return;
    }
    updateHover(event.clientX, event.clientY);
  };

  const onMouseUp = (event: MouseEvent): void => {
    if (event.composedPath().includes(host)) return;
    const { clientX, clientY } = event;
    // selectionchange may land just after mouseup; look again on the next task.
    window.setTimeout(() => updateHover(clientX, clientY), 0);
  };

  const onMouseDown = (event: MouseEvent): void => {
    if (event.composedPath().includes(host)) return;
    clear();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !active) return;
    clear();
    document.getSelection()?.removeAllRanges();
  };

  const onViewportChange = (): void => {
    if (!active) return;
    if (hoveredId !== null) renderHovered();
    else paint([]);
  };

  document.addEventListener('selectionchange', update);
  document.addEventListener('mousemove', onMouseMove);
  document.documentElement.addEventListener('mouseleave', scheduleHide);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('mousedown', onMouseDown, true);
  document.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', onViewportChange, true);
  window.addEventListener('resize', onViewportChange);

  ctx.onInvalidated(() => {
    document.removeEventListener('selectionchange', update);
    document.removeEventListener('mousemove', onMouseMove);
    document.documentElement.removeEventListener('mouseleave', scheduleHide);
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('mousedown', onMouseDown, true);
    document.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('scroll', onViewportChange, true);
    window.removeEventListener('resize', onViewportChange);

    clear();
    root.unmount();
    host.remove();
    blockHost.remove();
    popoverStyle.remove();
  });
};
