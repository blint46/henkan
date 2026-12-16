import { getCurrencyConversions } from '@/lib/currencies/convert';
import { getCurrencyOptions, getCurrencyRates } from '@/lib/currencies/client';
import { createTargetCurrencyStore } from '@/lib/currencies/targets';
import type { CurrencyMatch, CurrencyRateSet } from '@/lib/currencies/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PopoverRow, type PopoverRowData } from './PopoverRow';
import {
  useMemo,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import type { PopoverPosition } from './popover-layout';

const TARGET_QUERY_KEY = ['currency-targets'] as const;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
const targetCurrencyStore = createTargetCurrencyStore();

const todayKey = (): string => new Date().toISOString().slice(0, 10);

const getTargets = (): Promise<string[]> => targetCurrencyStore.get();

const addTarget = (code: string): Promise<string[]> =>
  targetCurrencyStore.add(code);

type CurrencyCardProps = {
  id: number;
  position: PopoverPosition;
  detection: CurrencyMatch;
  onCopy: (rowKey: string, row: PopoverRowData) => void;
  onMouseDown: (event: ReactMouseEvent) => void;
  feedback: { rowKey: string; status: 'copied' | 'failed' } | null;
};

export const CurrencyCard = ({
  id,
  position,
  detection,
  onCopy,
  onMouseDown,
  feedback,
}: CurrencyCardProps) => {
  const queryClient = useQueryClient();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const day = todayKey();
  const targetsQuery = useQuery({
    queryKey: TARGET_QUERY_KEY,
    queryFn: getTargets,
    staleTime: Infinity,
    retry: false,
  });
  const targets = targetsQuery.data ?? [];
  const requiresRates = targets.some((target) => target !== detection.code);
  const ratesQuery = useQuery({
    queryKey: ['currency-rates', detection.code, day],
    queryFn: () => getCurrencyRates(detection.code),
    staleTime: DAY_IN_MILLISECONDS,
    retry: false,
    enabled: targetsQuery.isSuccess && requiresRates,
  });
  const currenciesQuery = useQuery({
    queryKey: ['currency-options', day],
    queryFn: getCurrencyOptions,
    staleTime: DAY_IN_MILLISECONDS,
    retry: false,
    enabled: pickerOpen,
  });

  const rateSet: CurrencyRateSet | undefined =
    ratesQuery.data ??
    (targetsQuery.isSuccess && !requiresRates
      ? {
          base: detection.code,
          date: day,
          rates: { [detection.code]: 1 },
          fetchedAt: Date.now(),
        }
      : undefined);
  const rows = useMemo(
    () =>
      rateSet
        ? getCurrencyConversions(detection, targets, rateSet)
        : [],
    [detection, rateSet, targets],
  );
  const filteredCurrencies = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return (currenciesQuery.data ?? []).filter((currency) => {
      if (targets.includes(currency.code)) return false;
      if (!normalizedSearch) return true;
      return (
        currency.code.toLocaleLowerCase().includes(normalizedSearch) ||
        currency.name.toLocaleLowerCase().includes(normalizedSearch)
      );
    });
  }, [currenciesQuery.data, search, targets]);

  const handleCurrencyChange = async (
    event: ChangeEvent<HTMLSelectElement>,
  ): Promise<void> => {
    const code = event.currentTarget.value;
    if (!code) return;
    const nextTargets = await addTarget(code);
    queryClient.setQueryData(TARGET_QUERY_KEY, nextTargets);
    setSearch('');
    setPickerOpen(false);
  };

  const ratesUnavailable =
    (requiresRates && ratesQuery.isError) ||
    targetsQuery.isError ||
    rows.length === 0;
  const isLoading =
    (requiresRates && ratesQuery.isPending) || targetsQuery.isPending;

  return (
    <div
      className={`card card--${position.placement} card--currency`}
      style={{
        left: position.left,
        top: position.top,
        maxHeight: position.maxHeight,
      }}
      onMouseDown={onMouseDown}
      data-popover-item={id}
    >
      {isLoading ? (
        <div className="message" role="status">
          Loading rates…
        </div>
      ) : ratesUnavailable ? (
        <div className="message message--error" role="status">
          <span>Rates unavailable.</span>
          <button
            type="button"
            className="retry"
            onClick={() => {
              void ratesQuery.refetch();
              void targetsQuery.refetch();
            }}
          >
            Retry
          </button>
        </div>
      ) : (
        rows.map((convertedRow) => {
          const row: PopoverRowData = {
            key: convertedRow.key,
            valueText: convertedRow.valueText,
            detailText: convertedRow.rateText,
            copyText: convertedRow.copyText,
            separator: true,
          };
          const rowKey = `${id}:${row.key}`;
          return (
            <PopoverRow
              key={row.key}
              row={row}
              rowKey={rowKey}
              status={feedback?.rowKey === rowKey ? feedback.status : null}
              onCopy={onCopy}
            />
          );
        })
      )}
      <div className="currency-actions">
        <button
          type="button"
          className="add-currency"
          aria-expanded={pickerOpen}
          onClick={() => setPickerOpen((open) => !open)}
        >
          + Add currency
        </button>
      </div>
      {pickerOpen && (
        <div className="currency-picker">
          <input
            type="search"
            value={search}
            placeholder="Search currencies"
            aria-label="Search currencies"
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
          {currenciesQuery.isPending ? (
            <div className="picker-message" role="status">
              Loading currencies…
            </div>
          ) : currenciesQuery.isError ? (
            <div className="picker-message picker-message--error" role="status">
              Could not load currencies.
              <button
                type="button"
                className="retry"
                onClick={() => void currenciesQuery.refetch()}
              >
                Retry
              </button>
            </div>
          ) : (
            filteredCurrencies.length === 0 ? (
              <div className="picker-message">No matching currencies.</div>
            ) : (
              <select
                aria-label="Add a target currency"
                size={Math.min(6, Math.max(2, filteredCurrencies.length))}
                value=""
                onChange={(event) => void handleCurrencyChange(event)}
              >
                <option value="" disabled>
                  Choose a currency…
                </option>
                {filteredCurrencies.map((currency) => (
                  <option key={currency.code} value={currency.code}>
                    {currency.code} — {currency.name}
                  </option>
                ))}
              </select>
            )
          )}
        </div>
      )}
    </div>
  );
};
