export type PageSelectionState = {
  isCollapsed: boolean;
  rangeCount: number;
} | null;

export type SelectionChangeAction = 'ignore' | 'clear' | 'scan';

/** Decide whether a page selection change should keep, clear, or scan. */
export const getSelectionChangeAction = (
  selection: PageSelectionState,
  focusIsInsidePopover: boolean,
): SelectionChangeAction => {
  if (focusIsInsidePopover) return 'ignore';
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
    return 'clear';
  }
  return 'scan';
};
