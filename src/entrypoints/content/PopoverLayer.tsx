import { formatValues } from '@/lib/conversion/format';
import type { ConvertedRow } from '@/lib/conversion/convert';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';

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

const CheckIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path pathLength={20} d="m3.5 8.5 3 3 6-7" />
  </svg>
);

const keepSelection = (event: ReactMouseEvent): void => {
  event.preventDefault();
};

const copyRow = async (
  row: ConvertedRow,
): Promise<{ copied: boolean; text: string }> => {
  const text = `${formatValues(row.values)} ${row.label}`;
  try {
    if (!navigator.clipboard?.writeText) {
      return { copied: false, text };
    }
    await navigator.clipboard.writeText(text);
    return { copied: true, text };
  } catch {
    return { copied: false, text };
  }
};

type CopyFeedback = {
  rowKey: string;
  status: 'copied' | 'failed';
};

export const PopoverLayer = ({ items }: PopoverLayerProps) => {
  const [feedback, setFeedback] = useState<CopyFeedback | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [pressedRowKey, setPressedRowKey] = useState<string | null>(null);
  const latestAttempt = useRef(0);
  const activeRowKey = useRef<string | null>(null);
  const feedbackTimer = useRef<number | null>(null);
  const announcementTimer = useRef<number | null>(null);

  const clearFeedbackTimer = (): void => {
    if (feedbackTimer.current === null) return;
    window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = null;
  };

  const clearAnnouncementTimer = (): void => {
    if (announcementTimer.current === null) return;
    window.clearTimeout(announcementTimer.current);
    announcementTimer.current = null;
  };

  useEffect(() => {
    const clearTransientState = (): void => {
      latestAttempt.current += 1;
      activeRowKey.current = null;
      clearFeedbackTimer();
      clearAnnouncementTimer();
      setFeedback(null);
      setAnnouncement('');
      setPressedRowKey(null);
    };

    if (items.length === 0) {
      clearTransientState();
      return;
    }

    const currentRowKey = feedback?.rowKey ?? activeRowKey.current;
    if (
      currentRowKey &&
      !items.some((item) =>
        item.rows.some(
          (row) => `${item.id}:${row.label}` === currentRowKey,
        ),
      )
    ) {
      clearTransientState();
    }
  }, [items, feedback]);

  useEffect(
    () => () => {
      clearFeedbackTimer();
      clearAnnouncementTimer();
    },
    [],
  );

  const handleCopy = async (rowKey: string, row: ConvertedRow): Promise<void> => {
    const attempt = ++latestAttempt.current;
    activeRowKey.current = rowKey;
    clearFeedbackTimer();
    clearAnnouncementTimer();
    setFeedback(null);
    setAnnouncement('');

    const result = await copyRow(row);
    if (attempt !== latestAttempt.current) return;

    const status = result.copied ? 'copied' : 'failed';
    setFeedback({ rowKey, status });
    announcementTimer.current = window.setTimeout(() => {
      announcementTimer.current = null;
      if (attempt === latestAttempt.current) {
        setAnnouncement(
          result.copied ? `Copied: ${result.text}` : 'Copy failed',
        );
      }
    }, 100);
    feedbackTimer.current = window.setTimeout(
      () => {
        feedbackTimer.current = null;
        if (attempt === latestAttempt.current) {
          activeRowKey.current = null;
          setFeedback(null);
        }
      },
      result.copied ? 1000 : 500,
    );
  };

  return (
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
            const rowKey = `${item.id}:${row.label}`;
            const rowStatus =
              feedback?.rowKey === rowKey ? feedback.status : null;
            return (
              <div
                className={`row${rowStatus ? ` row--${rowStatus}` : ''}${
                  pressedRowKey === rowKey ? ' row--keyboard-pressed' : ''
                }`}
                key={row.label}
                role="button"
                tabIndex={0}
                title={`Copy ${text}`}
                onClick={() => void handleCopy(rowKey, row)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  if (event.repeat) return;
                  setPressedRowKey(rowKey);
                  void handleCopy(rowKey, row);
                }}
                onKeyUp={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    setPressedRowKey(null);
                  }
                }}
                onBlur={() => setPressedRowKey(null)}
              >
                <span className="value">{formatValues(row.values)}</span>
                <span className="unit">{row.label}</span>
                {rowStatus === 'copied' ? (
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
          })}
        </div>
      ))}
      <span
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {announcement}
      </span>
    </>
  );
};
