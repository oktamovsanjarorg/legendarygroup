import type {
  AttendanceReportResponse,
  CohortReportResponse,
  DebtAgingResponse,
  LeadsConversionReportResponse,
  RevenueReportResponse,
  TeacherPerformanceReportResponse,
} from '@lg/contracts';
import { miniappMessages as t, reportMessages as r } from '@lg/i18n';
import type { ColumnFrom, SortState } from '@lg/ui-tg';

const d = t.deskPages.report;

/**
 * `bp` — bazis punkt (foiz), `share` — summa va jamiga nisbatan ulushi (chiziq),
 * `period` — `YYYY-MM`, `days` — muddati oʻtgan kunlar (0 — muddati kelmagan).
 */
export type CellKind = 'text' | 'int' | 'money' | 'bp' | 'share' | 'period' | 'days';
export type CellValue = string | number | bigint | null;

export interface ReportColumn {
  /** Qator katagining kaliti. */
  key: string;
  head: string;
  kind: CellKind;
  /** Boshqa katakdan hisoblanadigan ustun (ulush — summadan). */
  of?: string;
  from?: ColumnFrom;
}

export interface ReportTableRow {
  id: string;
  studentId?: string;
  cells: Readonly<Record<string, CellValue>>;
}

export interface ReportTable {
  columns: readonly ReportColumn[];
  rows: readonly ReportTableRow[];
  /** Boshlangʻich tartib; yoʻq — kelgan tartibda. */
  sort?: SortState;
}

const col = (
  key: string,
  head: string,
  kind: CellKind,
  more: Partial<ReportColumn> = {},
): ReportColumn => ({ key, head, kind, ...more });

type RevenueItem = RevenueReportResponse['items'][number];

/** Tushum kesimi; oy kesimida — oylar tartibida, ulushsiz. */
export function revenueTable(
  items: readonly RevenueItem[],
  name: (i: RevenueItem) => string,
  by: keyof typeof d.withRevenue,
): ReportTable {
  const month = by === 'month';
  const head = month ? d.month : t.staffReports.by[by];
  return {
    columns: [
      col('name', head, month ? 'period' : 'text'),
      col('payments', d.payments, 'text', { from: 'sm' }),
      col('share', d.share, 'share', { of: 'sum', from: 'sm' }),
      col('sum', d.revenue, 'money'),
    ],
    sort: month ? { key: 'name', dir: 'desc' } : { key: 'sum', dir: 'desc' },
    rows: items.map((i) => ({
      id: i.id,
      cells: {
        name: month && /^\d{4}-\d{2}$/.test(i.name) ? i.name : name(i),
        payments:
          i.paymentCount > 0
            ? d.paymentsOf
                .replace('{n}', String(i.paymentCount))
                .replace('{m}', String(i.studentCount))
            : null,
        sum: BigInt(i.totalRevenue),
      },
    })),
  };
}

export const debtTable = (x: DebtAgingResponse): ReportTable => ({
  columns: [
    col('name', d.student, 'text'),
    col('group', d.group, 'text', { from: 'sm' }),
    col('late', d.late, 'days', { from: 'md' }),
    col('sum', d.debt, 'money'),
  ],
  sort: { key: 'sum', dir: 'desc' },
  rows: x.debtors.map((i) => ({
    id: i.studentId,
    studentId: i.studentId,
    cells: {
      name: i.studentName,
      group: i.groupName || null,
      late: i.daysOverdue,
      sum: BigInt(i.debt),
    },
  })),
});

export const attendanceTable = (
  x: AttendanceReportResponse,
  by: 'group' | 'teacher',
): ReportTable => ({
  columns: [
    col('name', by === 'teacher' ? d.teacher : d.group, 'text'),
    col('lessons', d.lessons, 'int', { from: 'sm' }),
    col('present', d.present, 'int', { from: 'lg' }),
    col('late', d.lateMark, 'int', { from: 'lg' }),
    col('absent', d.absent, 'int', { from: 'sm' }),
    col('excused', d.excused, 'int', { from: 'lg' }),
    col('rate', d.attendance, 'bp'),
  ],
  sort: { key: 'rate', dir: 'asc' },
  rows: x.items.map((i) => ({
    id: i.id,
    cells: {
      name: i.name,
      lessons: i.totalLessons,
      present: i.presentCount,
      late: i.lateCount,
      absent: i.absentCount,
      excused: i.excusedCount,
      rate: i.attendancePercentBp,
    },
  })),
});

export function cohortTable(x: CohortReportResponse): ReportTable {
  const months = [
    ...new Set(x.cohorts.flatMap((c) => c.retention.slice(0, -1).map((p) => p.monthIndex))),
  ].sort((a, b) => a - b);
  return {
    columns: [
      col('name', d.month, 'period'),
      col('start', d.started, 'int', { from: 'sm' }),
      // Koʻp oy boʻlsa oxirgi toʻrttasi — jadval yonga surilmaydi.
      ...months
        .slice(-4)
        .map((n) => col(`m${n}`, d.monthNo.replace('{n}', String(n)), 'bp', { from: 'lg' })),
      col('now', d.retention, 'bp'),
    ],
    rows: x.cohorts.map((c) => ({
      id: c.cohortMonth,
      cells: {
        name: c.cohortMonth,
        start: c.initialCount,
        ...Object.fromEntries(
          c.retention.slice(0, -1).map((p) => [`m${p.monthIndex}`, p.retentionPercentBp]),
        ),
        now: c.retention.at(-1)?.retentionPercentBp ?? 0,
      },
    })),
  };
}

const sources: Record<string, string> = t.leads.sources;

export const leadsTable = (x: LeadsConversionReportResponse): ReportTable => ({
  columns: [
    col('name', d.source, 'text'),
    col('leads', d.leads, 'int'),
    col('contacted', d.contacted, 'int', { from: 'md' }),
    col('trial', d.trial, 'int', { from: 'md' }),
    col('won', d.won, 'int', { from: 'sm' }),
    col('rate', d.conversion, 'bp'),
  ],
  sort: { key: 'leads', dir: 'desc' },
  rows: x.bySource.map((s) => ({
    id: s.source,
    cells: {
      name: sources[s.source] ?? s.source,
      leads: s.totalLeads,
      contacted: s.contactedCount,
      trial: s.trialCount,
      won: s.wonCount,
      rate: s.conversionPercentBp,
    },
  })),
});

export const teacherTable = (x: TeacherPerformanceReportResponse): ReportTable => ({
  columns: [
    col('name', d.teacher, 'text'),
    col('groups', d.groups, 'int', { from: 'md' }),
    col('students', d.students, 'int', { from: 'md' }),
    col('stays', d.stays, 'bp', { from: 'sm' }),
    col('grade', d.grade, 'bp', { from: 'lg' }),
    col('rate', d.attendance, 'bp'),
  ],
  rows: x.items.map((i) => ({
    id: i.teacherId,
    cells: {
      name: i.teacherName,
      groups: i.groupCount,
      students: i.studentCount,
      stays: i.retentionPercentBp,
      grade: i.averageGradeScoreBp,
      rate: i.attendancePercentBp,
    },
  })),
});

export const reportTitle = (type: keyof typeof r.titles): string =>
  d.title.replace('{name}', r.titles[type]);
