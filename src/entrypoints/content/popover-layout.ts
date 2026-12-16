export type PopoverAnchor = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type ViewportSize = {
  width: number;
  height: number;
};

export type PopoverSize = {
  width: number;
  height: number;
};

export type PopoverPosition = {
  placement: 'below' | 'above';
  left: number;
  top: number;
  maxHeight: number;
};

const EDGE = 8;
const GAP = -1;
const MAX_POPOVER_HEIGHT = 320;

/** Keep the popover anchored even when its contents are shorter than the estimate. */
export const layoutPopover = (
  anchor: PopoverAnchor,
  viewport: ViewportSize,
  preferredSize: PopoverSize,
): PopoverPosition => {
  const height = Math.min(MAX_POPOVER_HEIGHT, preferredSize.height);
  const left = Math.min(
    Math.max(EDGE, anchor.left),
    Math.max(EDGE, viewport.width - preferredSize.width - EDGE),
  );
  const below = anchor.bottom + GAP;
  const above = anchor.top - GAP;
  const availableBelow = Math.max(0, viewport.height - EDGE - below);
  const availableAbove = Math.max(0, above - EDGE);
  const fitsBelow = availableBelow >= height;
  const fitsAbove = availableAbove >= height;
  const placement =
    fitsBelow || (!fitsAbove && availableBelow >= availableAbove)
      ? 'below'
      : 'above';
  const maxHeight =
    placement === 'below'
      ? fitsBelow
        ? height
        : availableBelow
      : fitsAbove
        ? height
        : availableAbove;

  return {
    placement,
    left,
    top: placement === 'below' ? below : above,
    maxHeight,
  };
};
