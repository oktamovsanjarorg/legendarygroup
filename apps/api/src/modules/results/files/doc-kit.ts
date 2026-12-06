import type { AttentionReason, JournalCell, ResultsSummary } from '@lg/contracts';
import { ATTENTION_RULES } from '@lg/contracts';
import { formatYmd, reportMessages, resultsMessages as t } from '@lg/i18n';
import {
  type Cell,
  type Column,
  decimalText,
  type Kpi,
  type LegendItem,
  percentTone,
  type Tone,
} from '../../../common/export/export-doc.js';

/** «Natijalar» fayllari uchun umumiy bo'laklar (T-212). */

export const c = t.cols;

export const periodText = (p: { from: string; to: string }): string =>
  reportMessages.period.replace('{from}', formatYmd(p.from)).replace('{to}', formatYmd(p.to));

export const pctText = (v: number | null): string => (v === null ? '—' : `${decimalText(v)}%`);

/** Foiz katagi: rang — yaxshi/o'rta/past. */
export const pctCell = (v: number | null, good = 85, warn = 60): Cell =>
  v === null ? null : { v, tone: percentTone(v, good, warn) };

export const attendanceCell = (v: number | null): Cell =>
  pctCell(v, 90, ATTENTION_RULES.attendancePct);

export const missingCell = (n: number): Cell =>
  n === 0 ? 0 : { v: n, tone: n >= ATTENTION_RULES.homeworkMissing ? 'bad' : 'warn' };

export const reasonsText = (rs: readonly AttentionReason[]): string =>
  rs.map((r) => t.reasons[r]).join(', ');

const MARK_TONE: Record<NonNullable<NonNullable<JournalCell>['att']>, Tone | undefined> = {
  present: undefined,
  late: 'warn',
  absent: 'bad',
  excused: 'muted',
};

/** Jurnal katagi: «✓ 5 (4)» — davomat, uyga vazifa, qavsda faollik; guruhda emas — bo'sh. */
export function journalCell(cell: JournalCell): Cell {
  if (cell === null) return { v: '·', tone: 'muted' };
  const parts: string[] = [];
  if (cell.att) parts.push(t.marks[cell.att]);
  if (cell.hw !== null) parts.push(String(cell.hw));
  if (cell.act !== null) parts.push(`(${cell.act})`);
  const v = parts.join(' ');
  return v === '' ? null : { v, tone: cell.att ? MARK_TONE[cell.att] : undefined };
}

export const JOURNAL_LEGEND: LegendItem[] = [
  { mark: t.marks.present, label: t.legend.present },
  { mark: t.marks.late, label: t.legend.late, tone: 'warn' },
  { mark: t.marks.absent, label: t.legend.absent, tone: 'bad' },
  { mark: t.marks.excused, label: t.legend.excused, tone: 'muted' },
  { mark: '5', label: t.legend.homework },
  { mark: '(4)', label: t.legend.activity },
];

/** O'rtacha baho (guruh shkalasida) — `4,5`. */
export const avgCell = (v: number | null): Cell => v;

/** Xulosa ustunlari (jurnal va o'quvchi hisobotida bir xil tartib). */
export const SUMMARY_COLUMNS: Column[] = [
  { label: c.lessons, kind: 'int' },
  { label: c.present, kind: 'int' },
  { label: c.late, kind: 'int' },
  { label: c.absent, kind: 'int' },
  { label: c.excused, kind: 'int' },
  { label: c.attendance, kind: 'percent' },
  { label: c.homework, kind: 'decimal' },
  { label: c.homeworkPct, kind: 'percent' },
  { label: c.homeworkMissing, kind: 'int' },
  { label: c.activity, kind: 'decimal' },
  { label: c.testPct, kind: 'percent' },
];

export const summaryCells = (s: ResultsSummary): Cell[] => [
  s.lessons,
  s.present,
  s.late,
  s.absent ? { v: s.absent, tone: 'bad' } : 0,
  s.excused,
  attendanceCell(s.attendancePct),
  avgCell(s.homework.avg),
  pctCell(s.homework.pct),
  missingCell(s.homework.missing),
  avgCell(s.activity.avg),
  pctCell(s.tests.avgPct, 80, ATTENTION_RULES.testPct),
];

/** Asosiy ko'rsatkichlar plitkasi (PDF tepasi, Excel «Xulosa», bot kartochkasi). */
export function summaryKpis(s: {
  attendancePct: number | null;
  homeworkPct: number | null;
  activityPct: number | null;
  testPct: number | null;
}): Kpi[] {
  const kpi = (label: string, v: number | null, tone?: Tone): Kpi => ({
    label,
    value: pctText(v),
    tone: v === null ? undefined : tone,
  });
  return [
    kpi(
      t.kpi.attendance,
      s.attendancePct,
      percentTone(s.attendancePct, 90, ATTENTION_RULES.attendancePct),
    ),
    kpi(t.kpi.homework, s.homeworkPct, percentTone(s.homeworkPct)),
    kpi(t.kpi.activity, s.activityPct),
    kpi(t.kpi.tests, s.testPct, percentTone(s.testPct, 80, ATTENTION_RULES.testPct)),
  ];
}

export const dayMonth = (ymd: string): string => `${ymd.slice(8, 10)}.${ymd.slice(5, 7)}`;
