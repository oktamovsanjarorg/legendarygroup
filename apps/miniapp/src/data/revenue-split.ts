import type { RevenueGroupBy, RevenueReportResponse } from '@lg/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi, useClock } from './deps.js';
import { periodRange } from './staff-finance.js';
import { revenueName } from './staff-reports.js';

/** «Bugun» kesimlari (T-521): «Guruh» — birinchi va ochiq (T-530); kalitlar hisobotdagi bilan bir xil. */
export const SPLITS = ['group', 'teacher', 'subject', 'place'] as const;
export type Split = (typeof SPLITS)[number] & RevenueGroupBy;

export interface SplitRow {
  id: string;
  title: string;
  month: bigint;
  today: bigint;
}

/** Shu oy qatorlari + bugungisi; egasining oʻz guruhlari — birinchi. */
export function splitRows(month: RevenueReportResponse, today: RevenueReportResponse): SplitRow[] {
  const now = new Map(today.items.map((i) => [i.id, BigInt(i.totalRevenue)]));
  const rows = month.items.map((i) => ({
    own: i.own === true,
    id: i.id,
    title: revenueName(i),
    month: BigInt(i.totalRevenue),
    today: now.get(i.id) ?? 0n,
  }));
  return [...rows.filter((r) => r.own), ...rows.filter((r) => !r.own)].map(
    ({ id, title, month: m, today: d }) => ({ id, title, month: m, today: d }),
  );
}

export function useRevenueSplit(split: Split) {
  const api = useApi();
  const today = useClock().today();
  const get = (from: string, to: string) =>
    api.request<RevenueReportResponse>(`/reports/revenue?groupBy=${split}&from=${from}&to=${to}`);
  return useQuery({
    queryKey: ['staff', 'reports', 'split', split, today],
    queryFn: async () => {
      const { from, to } = periodRange(today.slice(0, 7));
      const [month, day] = await Promise.all([get(from, to), get(today, today)]);
      return splitRows(month, day);
    },
    placeholderData: keepPreviousData,
  });
}

/** Ustozning oʻz guruhlari tushumi, shu oy — server faqat oʻzinikini beradi (BR-49). */
export function useOwnRevenue() {
  const api = useApi();
  const period = useClock().today().slice(0, 7);
  return useQuery({
    queryKey: ['teacher', 'revenue', period],
    queryFn: async () => {
      const { from, to } = periodRange(period);
      const d = await api.request<RevenueReportResponse>(
        `/reports/revenue/my?from=${from}&to=${to}`,
      );
      return {
        period,
        rows: d.items.map((i) => ({
          id: i.id,
          title: revenueName(i),
          amount: BigInt(i.totalRevenue),
        })),
      };
    },
  });
}
