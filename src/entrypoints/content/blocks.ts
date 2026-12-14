export type HighlightBlock = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/**
 * How far the block grows past the text. Only vertical growth is used: growing
 * horizontally would overlap the repainted selection around the unit and tint
 * those pixels brown through the difference blend.
 */
const PADDING_Y = 1;

/**
 * One rectangle per visual line covering the whole detected expression,
 * including the spaces between fragments. Drawing it as a single block avoids
 * the per-fragment split that CSS Custom Highlight produces across elements.
 */
export const blocksForRange = (range: Range): HighlightBlock[] => {
  const rects = [...range.getClientRects()].filter(
    (rect) => rect.width > 0 && rect.height > 0,
  );

  const lines: DOMRect[][] = [];
  for (const rect of rects) {
    const line = lines.find(
      (candidate) => Math.abs(candidate[0]!.top - rect.top) < 3,
    );
    if (line) line.push(rect);
    else lines.push([rect]);
  }

  return lines.map((line) => {
    const left = Math.min(...line.map((rect) => rect.left));
    const right = Math.max(...line.map((rect) => rect.right));
    const top = Math.min(...line.map((rect) => rect.top)) - PADDING_Y;
    const bottom = Math.max(...line.map((rect) => rect.bottom)) + PADDING_Y;
    return { left, top, width: right - left, height: bottom - top };
  });
};
