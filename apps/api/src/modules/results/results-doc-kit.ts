import type { AttentionReason, JournalCell, ResultsSummary, ResultsToneKind } from '@lg/contracts';
import { ATTENTION_RULES, RESULTS_TONES } from '@lg/contracts';
import { formatYmd, reportMessages, resultsMessages as t } from '@lg/i18n';
import {
  type Cell,
  type Column,
  decimalText,
  type Kpi,
  type LegendItem,
  percentTone,
  type Tone,
} from '../../common/export/export-doc.js';

/** «Natijalar» fayllari uchun umumiy bo'laklar (T-212). */

export const c = t.cols;

type Period = { from: string; to: string };

/** Kunlik hisobotda (T-238) bitta sana, aks holda oraliq. */
export const periodText = (p: Period): string =>
  p.from === p.to
    ? reportMessages.day.replace('{date}', formatYmd(p.from))
    : reportMessages.period.replace('{from}', formatYmd(p.from)).replace('{to}', formatYmd(p.to));

/** Fayl nomidagi davr: `2026-12-10` yoki `2026-12-01_2026-12-31`. */
export const periodSlug = (p: Period): string => (p.from === p.to ? p.from : `${p.from}_${p.to}`);

export const pctText = (v: number | null): string => (v === null ? '—' : `${decimalText(v)}%`);

/** Rang — `RESULTS_TONES` (ekran bilan bir xil). */
export const toneOfPct = (v: number | null, kind: ResultsToneKind = 'score'): Tone | undefined =>
  percentTone(v, RESULTS_TONES[kind].good, RESULTS_TONES[kind].warn);

/**
 * Maʼlumot yoʻq — boʻsh katak emas, «—» (T-228, egasi: Excel'da «chala maʼlumot» koʻrinardi).
 * PDF ham shu hujjatdan chiziladi.
 */
export const NONE: Cell = { v: t.none, tone: 'muted' };

/** Son yoki matn; yoʻq boʻlsa — «—». */
export const orNone = (v: number | string | null | undefined): Cell =>
  v === null || v === undefined || v === '' ? NONE : v;

/** Test yozilmagan — «yozmagan». */
export const scoreCell = (v: number | null | undefined): Cell =>
  v === null || v === undefined ? { v: t.notWritten, tone: 'muted' } : v;

/** Foiz katagi: rang — yaxshi/o'rta/past; yoʻq — «—». */
export const pctCell = (v: number | null, kind: ResultsToneKind = 'score'): Cell =>
  v === null ? NONE : { v, tone: toneOfPct(v, kind) };

export const attendanceCell = (v: number | null): Cell => pctCell(v, 'attendance');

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
  orNone(s.homework.avg),
  pctCell(s.homework.pct),
  missingCell(s.homework.missing),
  orNone(s.activity.avg),
  pctCell(s.tests.avgPct, 'tests'),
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
    kpi(t.kpi.attendance, s.attendancePct, toneOfPct(s.attendancePct, 'attendance')),
    kpi(t.kpi.homework, s.homeworkPct, toneOfPct(s.homeworkPct)),
    kpi(t.kpi.activity, s.activityPct),
    kpi(t.kpi.tests, s.testPct, toneOfPct(s.testPct, 'tests')),
  ];
}

export const dayMonth = (ymd: string): string => `${ymd.slice(8, 10)}.${ymd.slice(5, 7)}`;
