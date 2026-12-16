import {
  useState,
  type KeyboardEvent,
} from 'react';

export type PopoverRowData = {
  key: string;
  valueText: string;
  detailText: string;
  copyText: string;
  separator?: boolean;
};

type PopoverRowProps = {
  row: PopoverRowData;
  rowKey: string;
  status: 'copied' | 'failed' | null;
  onCopy: (rowKey: string, row: PopoverRowData) => void;
};

const CopyIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
    <path d="M10.5 5.5V4A1.5 1.5 0 0 0 9 2.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path pathLength={20} d="m3.5 8.5 3 3 6-7" />
  </svg>
);

export const PopoverRow = ({
  row,
  rowKey,
  status,
  onCopy,
}: PopoverRowProps) => {
  const [keyboardPressed, setKeyboardPressed] = useState(false);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (event.repeat) return;
    setKeyboardPressed(true);
    onCopy(rowKey, row);
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Enter' || event.key === ' ') setKeyboardPressed(false);
  };

  const className = [
    `row${row.separator ? ' row--currency' : ''}`,
    status ? `row--${status}` : '',
    keyboardPressed ? 'row--keyboard-pressed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={className}
      role="button"
      tabIndex={0}
      title={`Copy ${row.copyText}`}
      onClick={() => onCopy(rowKey, row)}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={() => setKeyboardPressed(false)}
    >
      <span className="value">{row.valueText}</span>
      <span className="unit">{row.detailText}</span>
      {status === 'copied' ? (
        <span className="copied" aria-hidden="true">
          <CheckIcon />
        </span>
      ) : (
        <span className="copy" aria-hidden="true">
          <CopyIcon />
        </span>
      )}
    </div>
  );
};
