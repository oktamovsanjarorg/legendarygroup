import type { JournalResponse } from '@lg/contracts';
import { attentionReasons } from '@lg/domain';
import { formatYmd, resultsMessages as t } from '@lg/i18n';
import { cellText } from '../../common/export/export-doc.js';
import type { ExportDoc, Kpi, Sheet } from '../../common/export/export-doc.js';
import {
  attendanceCell,
  c,
  dayMonth,
  JOURNAL_LEGEND,
  journalCell,
  orNone,
  pctCell,
  periodText,
  scoreCell,
  reasonsText,
  SUMMARY_COLUMNS,
  summaryCells,
  summaryKpis,
} from './results-doc-kit.js';

type Row = JournalResponse['students'][number];

function summarySheet(j: JournalResponse): Sheet {
  return {
    name: t.sheets.summary,
    fixed: 2,
    columns: [
      { label: c.n, kind: 'int' },
      { label: c.student },
      { label: c.code, kind: 'int' },
      ...SUMMARY_COLUMNS,
      { label: c.reasons },
    ],
    rows: j.students.map((s, i) => {
      const reasons = attentionReasons(s.summary);
      return [
        i + 1,
        s.fullName,
        s.code,
        ...summaryCells(s.summary),
        reasons.length ? { v: reasonsText(reasons), tone: 'bad' } : null,
      ];
    }),
    note: t.notes.journal,
  };
}

function journalSheet(j: JournalResponse): Sheet {
  return {
    name: t.sheets.journal,
    fixed: 2,
    columns: [
      { label: c.n, kind: 'int' },
      { label: c.student },
      ...j.lessons.map((l) => ({ label: dayMonth(l.date), kind: 'mark' as const })),
      { label: c.attendance, kind: 'percent' },
    ],
    rows: j.students.map((s, i) => [
      i + 1,
      s.fullName,
      ...s.cells.map(journalCell),
      attendanceCell(s.summary.attendancePct),
    ]),
  };
}

/** Darslar kesimi: har dars — nechta keldi/kelmadi, nechta uyga vazifa baholandi. */
function lessonsSheet(j: JournalResponse): Sheet {
  const count = (i: number, f: (cell: NonNullable<Row['cells'][number]>) => boolean) =>
    j.students.filter((s) => {
      const cell = s.cells[i];
      return cell != null && f(cell);
    }).length;
  return {
    name: t.sheets.lessons,
    columns: [
      { label: c.date },
      { label: c.topic },
      { label: c.present, kind: 'int' },
      { label: c.late, kind: 'int' },
      { label: c.absent, kind: 'int' },
      { label: c.homework, kind: 'int' },
    ],
    rows: j.lessons.map((l, i) => [
      formatYmd(l.date),
      orNone(l.topic),
      count(i, (x) => x.att === 'present'),
      count(i, (x) => x.att === 'late'),
      count(i, (x) => x.att === 'absent'),
      count(i, (x) => x.hw !== null),
    ]),
  };
}

function testsSheet(j: JournalResponse): Sheet {
  return {
    name: t.sheets.tests,
    fixed: 2,
    columns: [
      { label: c.n, kind: 'int' },
      { label: c.student },
      ...j.tests.map((x) => ({
        label: `${x.title} (${cellText(x.maxScore, 'score')})`,
        kind: 'score' as const,
      })),
      { label: c.average, kind: 'percent' },
    ],
    rows: j.students.map((s, i) => [
      i + 1,
      s.fullName,
      ...j.tests.map((_, k) => scoreCell(s.scores[k])),
      pctCell(s.summary.tests.avgPct, 'tests'),
    ]),
  };
}

/** Guruh jurnali fayli (T-212): xulosa, jurnal, testlar, darslar. */
export function journalDoc(j: JournalResponse): ExportDoc {
  const g = j.group;
  const attention = j.students.filter((s) => attentionReasons(s.summary).length > 0).length;
  const kpis: Kpi[] = [
    { label: t.kpi.lessons, value: String(j.totals.lessons) },
    { label: t.kpi.students, value: String(j.students.length) },
    ...summaryKpis(j.totals),
    { label: t.kpi.attention, value: String(attention), tone: attention ? 'bad' : 'good' },
  ];
  const sub = t.subtitle.group
    .replace('{course}', g.courseName)
    .replace('{teacher}', g.teacherName ?? t.noTeacher);
  return {
    title: `${t.titles.journal} — ${g.name}`,
    subtitle: `${sub} · ${periodText(j)}`,
    kpis,
    sheets: [
      summarySheet(j),
      journalSheet(j),
      ...(j.tests.length ? [testsSheet(j)] : []),
      lessonsSheet(j),
    ],
    legend: JOURNAL_LEGEND,
    orientation: 'landscape',
  };
}
