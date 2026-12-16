import type { ContentScriptContext } from 'wxt/utils/content-script-context';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getConversions } from '@/lib/conversion/convert';
import { layoutPopover, type PopoverPosition } from './popover-layout';
import { blocksForRange } from './blocks';
import {
  complementRanges,
  FALLBACK_SELECTION_COLOR,
  PAGE_SELECTION_HIGHLIGHT,
  selectionColorFor,
} from './page-selection';
import { PopoverLayer, type PopoverItem } from './PopoverLayer';
import { getSelectionChangeAction } from './selection-lifecycle';
import popoverStyles from './popover.css?inline';
import {
  detectInSelection,
  toDomRange,
  type DetectedSelectionItem,
} from './selection-detect';

const CARD_WIDTH = 220;
const CURRENCY_CARD_WIDTH = 300;
const ROW_HEIGHT = 34;
const CARD_CHROME = 18;
const MAX_CARD_HEIGHT = 320;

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
  detections: DetectedSelectionItem[];
  ranges: Range[];
};

const signatureOf = (detections: DetectedSelectionItem[]): string =>
  detections
    .map(({ kind, detection }) => {
      const identifier =
        kind === 'unit' ? detection.unit.id : detection.code;
      return `${kind}:${detection.start}:${detection.end}:${identifier}:${detection.raw}`;
    })
    .join('|');

const estimatedHeight = (rowCount: number): number =>
  Math.min(MAX_CARD_HEIGHT, CARD_CHROME + rowCount * ROW_HEIGHT);

const placeCard = (
  rect: DOMRect,
  rowCount: number,
  width = CARD_WIDTH,
): PopoverPosition => {
  return layoutPopover(
    rect,
    { width: window.innerWidth, height: window.innerHeight },
    { width, height: estimatedHeight(rowCount) },
  );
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
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        refetchOnWindowFocus: false,
        retry: false,
      },
    },
  });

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
    root.render(
      <QueryClientProvider client={queryClient}>
        <PopoverLayer items={items} />
      </QueryClientProvider>,
    );
  };

  /** Render only the card for the detection currently under the pointer. */
  const renderHovered = (): void => {
    if (!active || hoveredId === null) {
      paint([]);
      return;
    }

    const detected = active.detections[hoveredId];
    const range = active.ranges[hoveredId];
    if (!detected || !range) {
      paint([]);
      return;
    }

    const rect = range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      paint([]);
      return;
    }

    if (detected.kind === 'currency') {
      paint([
        {
          kind: 'currency',
          id: hoveredId,
          position: placeCard(rect, 9, CURRENCY_CARD_WIDTH),
          detection: detected.detection,
        },
      ]);
      return;
    }

    const rows = getConversions(detected.detection);
    if (rows.length === 0) {
      paint([]);
      return;
    }
    paint([
      {
        kind: 'unit',
        id: hoveredId,
        position: placeCard(rect, rows.length),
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

  /** Paint the browser's selection back around the detections we cover. */
  const paintPageSelection = (
    selection: Selection,
    detections: DetectedSelectionItem[],
  ): void => {
    if (!('highlights' in CSS)) return;
    CSS.highlights.set(
      PAGE_SELECTION_HIGHLIGHT,
      new Highlight(
        ...complementRanges(
          selection,
          detections.map(({ detection }) => ({ range: detection.range })),
        ),
      ),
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
    const action = getSelectionChangeAction(
      selection,
      shadow.activeElement !== null,
    );
    if (action === 'ignore') return;
    if (action === 'clear') {
      if (active) clear();
      return;
    }
    if (!selection) return;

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
    const ranges = detections.map((item) =>
      toDomRange(item.detection.range),
    );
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
    queryClient.clear();
    host.remove();
    blockHost.remove();
    popoverStyle.remove();
  });
};
