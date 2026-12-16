import { describe, expect, it } from 'vitest';
import { layoutPopover } from './popover-layout';

describe('layoutPopover', () => {
  it('anchors a short popover to the selection instead of reserving unused height', () => {
    const result = layoutPopover(
      { left: 100, right: 180, top: 350, bottom: 370 },
      { width: 900, height: 600 },
      { width: 300, height: 320 },
    );

    expect(result.placement).toBe('above');
    expect(result.top).toBe(351);
  });

  it('uses the larger available side when neither side fits the preferred height', () => {
    const result = layoutPopover(
      { left: 100, right: 180, top: 300, bottom: 320 },
      { width: 900, height: 600 },
      { width: 300, height: 320 },
    );

    expect(result.placement).toBe('above');
    expect(result.top).toBe(301);
    expect(result.maxHeight).toBe(293);
  });

  it('uses the space below when the popover fits there', () => {
    const result = layoutPopover(
      { left: 100, right: 180, top: 100, bottom: 120 },
      { width: 900, height: 600 },
      { width: 300, height: 320 },
    );

    expect(result.placement).toBe('below');
    expect(result.top).toBe(119);
    expect(result.maxHeight).toBe(320);
  });
});
