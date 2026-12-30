import type {
  AttendanceReportResponse,
  CohortReportResponse,
  LeadsConversionReportResponse,
  RevenueReportResponse,
  TeacherPerformanceReportResponse,
} from '@lg/contracts';
import { miniappMessages as t, monthName } from '@lg/i18n';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { periodRange, shiftPeriod } from './staff-finance.js';
import type { RevenueScopeState } from './staff-reports.js';

/** Telefondagi hisobot ichi (T-602): har turning oʻz shakli. */
export type PhoneReport =
  | {
      kind: 'revenue';
      total: bigint;
      payments: number;
      rows: { id: string; title: string; amount: bigint }[];
    }
  | {
      kind: 'attendance';
      bp: number;
      absent: number;
      rows: { id: string; title: string; bp: number; absent: number }[];
    }
  | {
      kind: 'cohort';
      total: number;
      retained: number;
      rows: { id: string; month: string; initial: number; retained: number; points: number[] }[];
    }
  | {
      kind: 'leads';
      sources: LeadsConversionReportResponse['bySource'];
      total: number;
      won: number;
    }
  | { kind: 'teachers'; rows: TeacherPerformanceReportResponse['items'] };

export const phoneRevenue = (
  d: RevenueReportResponse,
  name: (i: RevenueReportResponse['items'][number]) => string,
): PhoneReport => ({
  kind: 'revenue',
  total: BigInt(d.totalRevenue),
  payments: d.totalPayments,
  rows: d.items
    .map((i) => ({ id: i.id, title: name(i), amount: BigInt(i.totalRevenue) }))
    .sort((a, b) => (a.amount < b.amount ? 1 : a.amount > b.amount ? -1 : 0)),
});

export const phoneAttendance = (d: AttendanceReportResponse): PhoneReport => ({
  kind: 'attendance',
  bp: d.overallAttendancePercentBp,
  absent: d.items.reduce((s, i) => s + i.absentCount, 0),
  rows: [...d.items]
    .sort((a, b) => b.attendancePercentBp - a.attendancePercentBp)
    .map((i) => ({ id: i.id, title: i.name, bp: i.attendancePercentBp, absent: i.absentCount })),
});

export function phoneCohort(d: CohortReportResponse): PhoneReport {
  const rows = d.cohorts.map((x) => ({
    id: x.cohortMonth,
    month: x.cohortMonth,
    initial: x.initialCount,
    retained: x.retention.at(-1)?.activeCount ?? 0,
    points: x.retention.slice(0, -1).map((p) => p.retentionPercentBp),
  }));
  return {
    kind: 'cohort',
    total: rows.reduce((s, x) => s + x.initial, 0),
    retained: rows.reduce((s, x) => s + x.retained, 0),
    rows,
  };
}

export const phoneLeads = (d: LeadsConversionReportResponse): PhoneReport => ({
  kind: 'leads',
  sources: [...d.bySource].sort((a, b) => b.totalLeads - a.totalLeads),
  total: d.totalLeads,
  won: d.totalWon,
});

/** Millionda, bitta kasr bilan: «24,5». Faqat koʻrsatish uchun. */
export const millions = (v: bigint): string => {
  const tenths = (v + 50_000n) / 100_000n;
  return `${tenths / 10n},${tenths % 10n}`;
};

export interface TrendMonth {
  period: string;
  total: bigint;
}

/** Tanlangan oy va undan oldingi ikki oy (ustunlar va oldingi oyga nisbat). */
export function useRevenueTrend(enabled: boolean, period: string, scope: RevenueScopeState) {
  const api = useApi();
  const periods = [-2, -1, 0].map((n) => shiftPeriod(period, n));
  const q = new URLSearchParams({
    groupBy: 'month',
    from: periodRange(periods[0] ?? period).from,
    to: periodRange(period).to,
  });
  for (const key of ['place', 'subject', 'teacherId'] as const) {
    if (scope[key]) q.set(key, scope[key]);
  }
  return useQuery({
    queryKey: ['staff', 'reports', 'trend', q.toString()],
    enabled,
    queryFn: async (): Promise<TrendMonth[]> => {
      const d = await api.request<RevenueReportResponse>(`/reports/revenue?${q.toString()}`);
      return periods.map((p) => ({
        period: p,
        total: BigInt(d.items.find((i) => i.id === p || i.name === p)?.totalRevenue ?? '0'),
      }));
    },
  });
}

/** «noyabr» — sarlavhada; boshqa yil boʻlsa ham oy nomi yetadi (yonida almashtirgich). */
export const versus = (period: string): string =>
  t.staffReports.phone.versus.replace('{m}', monthName(period));
