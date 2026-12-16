import { describe, expect, it } from 'vitest';
import { getSelectionChangeAction } from './selection-lifecycle';

describe('getSelectionChangeAction', () => {
  it('ignores a collapsed page selection while the popover search is focused', () => {
    expect(
      getSelectionChangeAction(
        { isCollapsed: true, rangeCount: 0 },
        true,
      ),
    ).toBe('ignore');
  });

  it('clears the popover when the page selection is collapsed outside it', () => {
    expect(
      getSelectionChangeAction(
        { isCollapsed: true, rangeCount: 0 },
        false,
      ),
    ).toBe('clear');
  });

  it('keeps processing non-collapsed page selections outside the popover', () => {
    expect(
      getSelectionChangeAction(
        { isCollapsed: false, rangeCount: 1 },
        false,
      ),
    ).toBe('scan');
  });
});
