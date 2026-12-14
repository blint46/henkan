import { formatValues } from '@/lib/conversion/format';
import type { ConvertedRow } from '@/lib/conversion/convert';
import type { MouseEvent as ReactMouseEvent } from 'react';

export type PopoverItem = {
  id: number;
  placement: 'below' | 'above';
  left: number;
  top: number;
  maxHeight: number;
  rows: ConvertedRow[];
};

type PopoverLayerProps = {
  items: PopoverItem[];
};

const CopyIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
    <path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" />
  </svg>
);

const keepSelection = (event: ReactMouseEvent): void => {
  event.preventDefault();
};

const copyRow = (row: ConvertedRow): void => {
  navigator.clipboard
    ?.writeText(`${formatValues(row.values)} ${row.label}`)
    ?.catch(() => undefined);
};

export const PopoverLayer = ({ items }: PopoverLayerProps) => (
  <>
    {items.map((item) => (
      <div
        key={item.id}
        className={`card card--${item.placement}`}
        style={{
          left: item.left,
          top: item.top,
          maxHeight: item.maxHeight,
        }}
        onMouseDown={keepSelection}
      >
        {item.rows.map((row) => {
          const text = `${formatValues(row.values)} ${row.label}`;
          return (
            <div
              className="row"
              key={row.label}
              role="button"
              tabIndex={0}
              title={`Copy ${text}`}
              onClick={() => copyRow(row)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                copyRow(row);
              }}
            >
              <span className="value">{formatValues(row.values)}</span>
              <span className="unit">{row.label}</span>
              <span className="copy" aria-hidden="true">
                <CopyIcon />
              </span>
            </div>
          );
        })}
      </div>
    ))}
  </>
);
