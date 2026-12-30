import {
  type AttendanceReportResponse,
  type BacktestReportResponse,
  type ChurnRiskResponse,
  type CohortReportResponse,
  type DebtAgingResponse,
  type GroupOccupancyResponse,
  type LeadsConversionReportResponse,
  REPORT_TYPES,
  type ReportType,
  REVENUE_UNSET,
  type RevenueForecastResponse,
  type RevenueGroupBy,
  type RevenueReportResponse,
  type ReportFileFilter,
  type TeacherPerformanceReportResponse,
} from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t, reportMessages as r } from '@lg/i18n';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { useFileDelivery } from './file-delivery.js';
import {
  attendanceTable,
  cohortTable,
  debtTable,
  leadsTable,
  type ReportTable,
  revenueTable,
  teacherTable,
} from './report-tables.js';
import { periodRange, shiftPeriod } from './staff-finance.js';

const KEY = ['staff', 'reports'] as const;
const c = t.staffReports;

export type ReportGroupBy = RevenueGroupBy;

/** Moliyaviy hisobotlar — `finance.view` (FR-FIN-3). */
const FINANCE: readonly ReportType[] = ['revenue', 'debt-aging'];
export const reportTypesFor = (permissions: readonly string[]): ReportType[] =>
  REPORT_TYPES.filter((x) => !FINANCE.includes(x) || permissions.includes('finance.view'));

/** Kesimlar: birinchisi — standart. */
export const REPORT_GROUPS: Partial<Record<ReportType, readonly ReportGroupBy[]>> = {
  revenue: ['month', 'place', 'subject', 'teacher', 'group'],
  attendance: ['group', 'teacher'],
};

/** Davr tanlanadimi: qarz va saqlanish — bugungi holat; oylik tushum — 12 oy. */
export const hasPeriod = (type: ReportType, groupBy: ReportGroupBy | null): boolean =>
  type !== 'debt-aging' && type !== 'cohort' && groupBy !== 'month';

export interface ReportFilter {
  from?: string;
  to?: string;
  groupBy?: ReportGroupBy;
  place?: string;
  subject?: string;
  teacherId?: string;
}

/** Tushum ekrani toraytirishi (T-521): bo'sh — hammasi. */
export interface RevenueScopeState {
  place: string;
  subject: string;
  teacherId: string;
  /** Faqat bugungi tushum. */
  today: boolean;
}

export const ALL_REVENUE: RevenueScopeState = {
  place: '',
  subject: '',
  teacherId: '',
  today: false,
};

export function withRevenueScope(
  f: ReportFilter,
  s: RevenueScopeState,
  today: string,
): ReportFilter {
  return {
    ...f,
    ...(s.today ? { from: today, to: today } : {}),
    ...(s.place ? { place: s.place } : {}),
    ...(s.subject ? { subject: s.subject } : {}),
    ...(s.teacherId ? { teacherId: s.teacherId } : {}),
  };
}

export function reportFilter(
  type: ReportType,
  groupBy: ReportGroupBy | null,
  months: { period: string; current: string },
): ReportFilter {
  const by = groupBy ? { groupBy } : {};
  if (hasPeriod(type, groupBy)) return { ...periodRange(months.period), ...by };
  if (type !== 'revenue') return by;
  const from = periodRange(shiftPeriod(months.current, -11)).from;
  return { from, to: periodRange(months.current).to, ...by };
}

/** Ekran qatori: pul (`bigint`) yoki tayyor matn. */
export interface ReportRow {
  id: string;
  title: string;
  subtitle: string;
  value: bigint | string;
  /** Qatordan ochiladigan o'quvchi. */
  studentId?: string;
}

export interface ReportView {
  kpi: { label: string; value: bigint | string }[];
  rows: ReportRow[];
  /** Kompyuterdagi jadval: har son oʻz ustunida. */
  table?: ReportTable;
}

/** Bazis punkt → «85,3%». */
export const pct = (bp: number): string => `${String(Math.round(bp / 10) / 10).replace('.', ',')}%`;

/** `{a}` o'rinlariga qiymat. */
const fill = (text: string, v: Record<string, string | number>): string =>
  Object.entries(v).reduce((s, [k, x]) => s.replace(`{${k}}`, String(x)), text);

type RevenueItem = RevenueReportResponse['items'][number];

/** Kesim qatori nomi; egasining oʻz guruhlari — «Oʻzim (…)». */
export function revenueName({ id, name, own }: RevenueItem): string {
  if (own) return c.own.replace('{name}', name);
  if (/^\d{4}-\d{2}$/.test(name)) return formatPeriod(name);
  return name || (id === REVENUE_UNSET ? r.unset : r.unassigned);
}

/** Egasining oʻzi va boshqa ustozlar alohida — aralashmasin (Sanjar, 2026-12-18). */
function ownKpi(items: readonly RevenueItem[]): ReportView['kpi'] {
  const own = items.find((i) => i.own);
  if (!own) return [];
  const others = items
    .filter((i) => !i.own && i.name)
    .reduce((s, i) => s + BigInt(i.totalRevenue), 0n);
  return [
    { label: c.ownGroups, value: BigInt(own.totalRevenue) },
    { label: c.otherTeachers, value: others },
  ];
}

function revenueView(
  d: RevenueReportResponse,
  by: keyof typeof t.deskPages.report.withRevenue = 'group',
): ReportView {
  return {
    table: revenueTable(d.items, revenueName, by),
    kpi: [
      { label: r.cols.revenue, value: BigInt(d.totalRevenue) },
      { label: r.cols.payments, value: String(d.totalPayments) },
      ...ownKpi(d.items),
    ],
    rows: [...d.items.filter((i) => i.own), ...d.items.filter((i) => !i.own)].map((i) => ({
      id: i.id,
      title: revenueName(i),
      subtitle:
        i.paymentCount > 0 ? fill(c.payments, { n: i.paymentCount, m: i.studentCount }) : '',
      value: BigInt(i.totalRevenue),
    })),
  };
}

function debtView(d: DebtAgingResponse): ReportView {
  const sorted = [...d.debtors].sort((a, b) => b.daysOverdue - a.daysOverdue);
  return {
    table: debtTable(d),
    kpi: [
      { label: r.total, value: BigInt(d.totalDebt) },
      ...(['fresh', 'overdue', 'critical'] as const).map((b) => ({
        label: `${r.buckets[b]} (${d.buckets[b].studentCount})`,
        value: BigInt(d.buckets[b].totalDebt),
      })),
    ],
    rows: sorted.map((x) => ({
      id: x.studentId,
      studentId: x.studentId,
      title: x.studentName,
      subtitle: [x.groupName, x.daysOverdue > 0 ? fill(c.daysLate, { n: x.daysOverdue }) : c.notDue]
        .filter(Boolean)
        .join(' · '),
      value: BigInt(x.debt),
    })),
  };
}

const attendanceView = (
  d: AttendanceReportResponse,
  by: 'group' | 'teacher' = 'group',
): ReportView => ({
  table: attendanceTable(d, by),
  kpi: [{ label: c.overall, value: pct(d.overallAttendancePercentBp) }],
  rows: [...d.items]
    .sort((a, b) => a.attendancePercentBp - b.attendancePercentBp)
    .map((i) => ({
      id: i.id,
      title: i.name,
      subtitle: fill(c.attendance, {
        n: i.totalLessons,
        p: i.presentCount,
        l: i.lateCount,
        a: i.absentCount,
        e: i.excusedCount,
      }),
      value: pct(i.attendancePercentBp),
    })),
});

const cohortView = (d: CohortReportResponse): ReportView => ({
  table: cohortTable(d),
  kpi: [],
  rows: d.cohorts.map((x) => ({
    id: x.cohortMonth,
    title: formatPeriod(x.cohortMonth),
    subtitle: [
      fill(c.cohortStart, { n: x.initialCount }),
      ...x.retention
        .slice(0, -1)
        .map((p) => fill(c.cohortPoint, { n: p.monthIndex, p: pct(p.retentionPercentBp) })),
    ].join(' · '),
    value: pct(x.retention.at(-1)?.retentionPercentBp ?? 0),
  })),
});

const sources: Record<string, string> = t.leads.sources;

const leadsView = (d: LeadsConversionReportResponse): ReportView => ({
  table: leadsTable(d),
  kpi: [
    { label: r.cols.leads, value: String(d.totalLeads) },
    { label: r.cols.won, value: `${d.totalWon} · ${pct(d.overallConversionPercentBp)}` },
  ],
  rows: d.bySource.map((s) => ({
    id: s.source,
    title: sources[s.source] ?? s.source,
    subtitle: fill(c.leads, {
      n: s.totalLeads,
      c: s.contactedCount,
      t: s.trialCount,
      w: s.wonCount,
    }),
    value: pct(s.conversionPercentBp),
  })),
});

const teacherView = (d: TeacherPerformanceReportResponse): ReportView => ({
  table: teacherTable(d),
  kpi: [],
  rows: d.items.map((i) => ({
    id: i.teacherId,
    title: i.teacherName,
    subtitle: [
      fill(c.teacher, { g: i.groupCount, s: i.studentCount, r: pct(i.retentionPercentBp) }),
      i.averageGradeScoreBp !== null && fill(c.grade, { n: pct(i.averageGradeScoreBp) }),
    ]
      .filter(Boolean)
      .join(' · '),
    value: i.attendancePercentBp === null ? c.noTeacherLessons : pct(i.attendancePercentBp),
  })),
});

const query = (f: ReportFilter): string => {
  const q = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => !!e[1]));
  return q.size > 0 ? `?${q.toString()}` : '';
};

export function useReport(type: ReportType, f: ReportFilter) {
  const api = useApi();
  const get = <T>(path: string) => api.request<T>(`/reports/${path}${query(f)}`);
  const load: Record<ReportType, () => Promise<ReportView>> = {
    revenue: async () => revenueView(await get('revenue'), f.groupBy ?? 'group'),
    'debt-aging': async () => debtView(await get('debt-aging')),
    attendance: async () =>
      attendanceView(await get('attendance'), f.groupBy === 'teacher' ? 'teacher' : 'group'),
    cohort: async () => cohortView(await get('cohort')),
    leads: async () => leadsView(await get('leads')),
    'teacher-performance': async () => teacherView(await get('teacher-performance')),
  };
  return useQuery({
    queryKey: [...KEY, type, f],
    queryFn: () => load[type](),
    placeholderData: keepPreviousData,
  });
}

/** T-215: MS-29 fayli — botga kartochka (T-224) (ADR 0011). */
export function useReportFile(type: ReportType, filter: ReportFileFilter) {
  return useFileDelivery({
    send: `/reports/${type}/send`,
    sendBody: filter,
  });
}

export interface Forecasts {
  /** `finance.view` yo'q — `null`. */
  revenue: RevenueForecastResponse | null;
  backtest: BacktestReportResponse | null;
  churn: ChurnRiskResponse;
  occupancy: GroupOccupancyResponse;
}

export function useForecasts(finance: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'forecasts', finance],
    queryFn: async (): Promise<Forecasts> => {
      const [revenue, backtest, churn, occupancy] = await Promise.all([
        finance ? api.request<RevenueForecastResponse>('/forecasts/revenue') : null,
        finance ? api.request<BacktestReportResponse>('/forecasts/backtest') : null,
        api.request<ChurnRiskResponse>('/forecasts/churn'),
        api.request<GroupOccupancyResponse>('/forecasts/occupancy'),
      ]);
      return { revenue, backtest, churn, occupancy };
    },
  });
}

/** Ball bergan sabablar («nega»), kuchlisidan. */
export const churnReasons = (factors: ChurnRiskResponse['items'][number]['factors']): string =>
  factors
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.reason)
    .join(' · ');

export const moneyRange = (from: string, to: string): string =>
  fill(t.staffForecasts.range, {
    from: formatMoney(BigInt(from), { withCurrency: false }),
    to: formatMoney(BigInt(to)),
  });

export const reportViews = {
  revenueView,
  debtView,
  attendanceView,
  cohortView,
  leadsView,
  teacherView,
};
