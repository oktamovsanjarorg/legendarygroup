import type {
  AttentionResponse,
  OverviewResponse,
  OverviewRow,
  TestResultsResponse,
} from '@lg/contracts';
import { ATTENTION_REASONS } from '@lg/contracts';
import { formatYmd, resultsMessages as t } from '@lg/i18n';
import { cellText } from '../../common/export/export-doc.js';
import type { Cell, Column, ExportDoc } from '../../common/export/export-doc.js';
import {
  attendanceCell,
  c,
  missingCell,
  pctCell,
  pctText,
  periodText,
  reasonsText,
  summaryKpis,
} from './results-doc-kit.js';

const overviewCells = (r: OverviewRow, by: OverviewResponse['by']): Cell[] => [
  r.name,
  ...(by === 'group' ? [r.hint] : [r.groups]),
  r.students,
  r.lessons,
  attendanceCell(r.attendancePct),
  pctCell(r.homeworkPct),
  missingCell(r.homeworkMissing),
  pctCell(r.activityPct),
  pctCell(r.testPct, 'tests'),
  r.attention ? { v: r.attention, tone: 'bad' } : 0,
];

/** Umumiy natijalar fayli (T-212): guruh / ustoz / kurs kesimi va jami. */
export function overviewDoc(o: OverviewResponse): ExportDoc {
  const first: Column = {
    label: o.by === 'group' ? c.group : o.by === 'teacher' ? c.teacher : c.name,
  };
  const columns: Column[] = [
    first,
    o.by === 'group' ? { label: c.teacher } : { label: c.groups, kind: 'int' },
    { label: c.students, kind: 'int' },
    { label: c.lessons, kind: 'int' },
    { label: c.attendance, kind: 'percent' },
    { label: c.homeworkPct, kind: 'percent' },
    { label: c.homeworkMissing, kind: 'int' },
    { label: c.activityPct, kind: 'percent' },
    { label: c.testPct, kind: 'percent' },
    { label: c.attention, kind: 'int' },
  ];
  const total = o.total;
  return {
    title: `${t.titles.overview} — ${t.by[o.by].toLowerCase()}`,
    subtitle: periodText(o),
    kpis: [
      { label: t.kpi.groups, value: String(total.groups) },
      { label: t.kpi.students, value: String(total.students) },
      ...summaryKpis(total),
      {
        label: t.kpi.attention,
        value: String(total.attention),
        tone: total.attention ? 'bad' : 'good',
      },
    ],
    sheets: [
      {
        name: t.by[o.by],
        fixed: 1,
        columns,
        rows: o.rows.map((r) => overviewCells(r, o.by)),
        total: overviewCells({ ...total, hint: null }, o.by),
      },
    ],
    orientation: 'auto',
  };
}

/** Test natijalari fayli (T-212): o'rin, bo'limlar, yozmaganlar. */
export function testDoc(r: TestResultsResponse): ExportDoc {
  const x = r.test;
  const sub = t.subtitle.test
    .replace('{group}', x.groupName)
    .replace('{date}', formatYmd(x.date))
    .replace('{max}', cellText(x.maxScore, 'score'));
  return {
    title: `${t.titles.test} — ${x.title}`,
    subtitle: sub,
    kpis: [
      { label: t.kpi.wrote, value: String(r.stats.count) },
      { label: c.average, value: pctText(r.stats.avgPct) },
      { label: t.kpi.median, value: pctText(r.stats.medianPct) },
      { label: t.kpi.best, value: pctText(r.stats.maxPct), tone: 'good' },
      { label: t.kpi.worst, value: pctText(r.stats.minPct) },
      {
        label: t.kpi.missing,
        value: String(r.missing.length),
        tone: r.missing.length ? 'warn' : undefined,
      },
    ],
    sheets: [
      {
        name: t.sheets.results,
        fixed: 2,
        columns: [
          { label: c.rank, kind: 'int' },
          { label: c.student },
          { label: c.code, kind: 'int' },
          { label: c.score, kind: 'score' },
          { label: c.pct, kind: 'percent' },
          ...(x.questionCount ? [{ label: c.correct, kind: 'int' as const }] : []),
          ...(x.rasch ? [{ label: c.rasch, kind: 'score' as const }, { label: c.level }] : []),
          ...x.sections.map((s) => ({ label: `${s.name} (${s.maxScore})`, kind: 'int' as const })),
        ],
        rows: r.rows.map((row) => [
          row.rank <= 3 ? { v: row.rank, bold: true, tone: 'accent' } : row.rank,
          row.fullName,
          row.code,
          row.score,
          pctCell(row.pct, 'tests'),
          ...(x.questionCount ? [row.correct ?? 0] : []),
          ...(x.rasch ? [row.rasch ?? null, row.level ?? null] : []),
          ...row.sections,
        ]),
      },
      ...(r.missing.length
        ? [
            {
              name: t.sheets.missing,
              columns: [{ label: c.student }, { label: c.code, kind: 'int' as const }],
              rows: r.missing.map((m) => [m.fullName, m.code]),
            },
          ]
        : []),
    ],
    orientation: x.sections.length > 4 ? 'landscape' : 'portrait',
  };
}

/** E'tibor talab qiladiganlar fayli (T-212). */
export function attentionDoc(a: AttentionResponse): ExportDoc {
  const by = (reason: (typeof ATTENTION_REASONS)[number]) =>
    a.rows.filter((r) => r.reasons.includes(reason)).length;
  return {
    title: t.titles.attention,
    subtitle: periodText(a),
    kpis: [
      { label: t.kpi.students, value: String(a.rows.length), tone: a.rows.length ? 'bad' : 'good' },
      ...ATTENTION_REASONS.map((r) => ({ label: t.reasons[r], value: String(by(r)) })),
    ],
    sheets: [
      {
        name: t.titles.attention,
        fixed: 2,
        columns: [
          { label: c.n, kind: 'int' },
          { label: c.student },
          { label: c.group },
          { label: c.teacher },
          { label: c.attendance, kind: 'percent' },
          { label: c.absent, kind: 'int' },
          { label: c.homeworkMissing, kind: 'int' },
          { label: c.testPct, kind: 'percent' },
          { label: c.reasons },
        ],
        rows: a.rows.map((r, i) => [
          i + 1,
          r.fullName,
          r.groupName,
          r.teacherName,
          attendanceCell(r.summary.attendancePct),
          r.summary.absent,
          missingCell(r.summary.homework.missing),
          pctCell(r.summary.tests.avgPct, 'tests'),
          reasonsText(r.reasons),
        ]),
        note: t.notes.attention,
      },
    ],
    orientation: 'landscape',
  };
}
