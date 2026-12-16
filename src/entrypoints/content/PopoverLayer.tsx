import { formatValues } from '@/lib/conversion/format';
import { CurrencyCard } from './CurrencyCard';
import { PopoverRow, type PopoverRowData } from './PopoverRow';
import type { ConvertedRow } from '@/lib/conversion/convert';
import type { PopoverPosition } from './popover-layout';
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import type { CurrencyMatch } from '@/lib/currencies/types';

type PopoverItemBase = {
  id: number;
  position: PopoverPosition;
};

export type PopoverItem =
  | (PopoverItemBase & {
      kind: 'unit';
      rows: ConvertedRow[];
    })
  | (PopoverItemBase & {
      kind: 'currency';
      detection: CurrencyMatch;
    });

type PopoverLayerProps = {
  items: PopoverItem[];
};

const keepSelection = (event: ReactMouseEvent): void => {
  const target = event.target;
  if (
    target instanceof Element &&
    target.closest('button, input, select, textarea')
  ) {
    return;
  }
  event.preventDefault();
};

const copyRow = async (
  row: PopoverRowData,
): Promise<{ copied: boolean; text: string }> => {
  const text = row.copyText;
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
    };

    if (items.length === 0) {
      clearTransientState();
      return;
    }

    const currentRowKey = feedback?.rowKey ?? activeRowKey.current;
    if (
      currentRowKey &&
      !items.some((item) =>
        item.kind === 'unit'
          ? item.rows.some((row) => `${item.id}:${row.label}` === currentRowKey)
          : currentRowKey.startsWith(`${item.id}:`),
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

  const handleCopy = async (
    rowKey: string,
    row: PopoverRowData,
  ): Promise<void> => {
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
      {items.map((item) =>
        item.kind === 'currency' ? (
          <CurrencyCard
            key={item.id}
            id={item.id}
            position={item.position}
            detection={item.detection}
            onCopy={(rowKey, row) => void handleCopy(rowKey, row)}
            onMouseDown={keepSelection}
            feedback={
              feedback?.rowKey.startsWith(`${item.id}:`)
                ? feedback
                : null
            }
          />
        ) : (
          <div
            key={item.id}
            className={`card card--${item.position.placement}`}
            style={{
              left: item.position.left,
              top: item.position.top,
              maxHeight: item.position.maxHeight,
            }}
            onMouseDown={keepSelection}
          >
            {item.rows.map((convertedRow) => {
              const row: PopoverRowData = {
                key: convertedRow.label,
                valueText: formatValues(convertedRow.values),
                detailText: convertedRow.label,
                copyText: `${formatValues(convertedRow.values)} ${convertedRow.label}`,
              };
              const rowKey = `${item.id}:${row.key}`;
              const rowStatus =
                feedback?.rowKey === rowKey ? feedback.status : null;
              return (
                <PopoverRow
                  key={row.key}
                  row={row}
                  rowKey={rowKey}
                  status={rowStatus}
                  onCopy={(key, data) => void handleCopy(key, data)}
                />
              );
            })}
          </div>
        ),
      )}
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
