import type { StudentResultsResponse } from '@lg/contracts';
import { attentionReasons } from '@lg/domain';
import { formatYmd, resultsMessages as t } from '@lg/i18n';
import type { ExportDoc, Kpi, Sheet } from '../../common/export/export-doc.js';
import {
  c,
  journalCell,
  NONE,
  orNone,
  scoreCell,
  JOURNAL_LEGEND,
  pctCell,
  pctText,
  periodText,
  reasonsText,
  SUMMARY_COLUMNS,
  summaryCells,
  summaryKpis,
} from './results-doc-kit.js';

type Part = StudentResultsResponse['groups'][number];

function groupsSheet(r: StudentResultsResponse): Sheet {
  return {
    name: t.sheets.groups,
    fixed: 1,
    columns: [{ label: c.group }, { label: c.teacher }, ...SUMMARY_COLUMNS],
    rows: r.groups.map((p) => [p.group.name, p.group.teacherName, ...summaryCells(p.summary)]),
    total: r.groups.length > 1 ? [t.total, null, ...summaryCells(r.overall)] : undefined,
  };
}

function lessonsSheet(p: Part, many: boolean): Sheet {
  return {
    name: many ? `${t.sheets.lessons} ${p.group.name}` : t.sheets.lessons,
    title: `${t.sheets.lessons} — ${p.group.name}`,
    columns: [
      { label: c.date },
      { label: c.topic },
      { label: c.mark, kind: 'mark' },
      { label: c.homework, kind: 'int' },
      { label: c.activity, kind: 'int' },
    ],
    rows: p.lessons.map((l) => [
      formatYmd(l.date),
      orNone(l.topic),
      journalCell({ ...l.cell, hw: null, act: null }) ?? NONE,
      orNone(l.cell.hw),
      orNone(l.cell.act),
    ]),
  };
}

function testsSheet(r: StudentResultsResponse): Sheet {
  // Ota-ona uchun reyting yoʻq (rank hammasi null) — «Oʻrin» ustuni ham chiqmaydi.
  const hasRank = r.groups.some((p) => p.tests.some((x) => x.rank !== null));
  const rows = r.groups.flatMap((p) =>
    p.tests.map((x) => [
      formatYmd(x.date),
      x.title,
      p.group.name,
      scoreCell(x.score),
      x.maxScore,
      pctCell(x.pct, 'tests'),
      ...(hasRank ? [x.rank] : []),
    ]),
  );
  return {
    name: t.sheets.tests,
    columns: [
      { label: c.date },
      { label: c.name },
      { label: c.group },
      { label: c.score, kind: 'score' },
      { label: c.max, kind: 'score' },
      { label: c.pct, kind: 'percent' },
      ...(hasRank ? [{ label: c.rank, kind: 'int' as const }] : []),
    ],
    rows,
  };
}

function commentsSheet(r: StudentResultsResponse): Sheet {
  return {
    name: t.sheets.comments,
    columns: [{ label: c.date }, { label: c.group }, { label: c.text }, { label: c.author }],
    rows: r.groups.flatMap((p) =>
      p.comments.map((x) => [formatYmd(x.date), p.group.name, x.text, x.author]),
    ),
  };
}

/** O'quvchi hisoboti fayli (T-212): guruhlar xulosasi, darsma-dars, testlar, izohlar. */
export function studentDoc(r: StudentResultsResponse): ExportDoc {
  const o = r.overall;
  const reasons = attentionReasons(o);
  const kpis: Kpi[] = [
    { label: t.kpi.lessons, value: String(o.lessons) },
    ...summaryKpis({
      attendancePct: o.attendancePct,
      homeworkPct: o.homework.pct,
      activityPct: o.activity.pct,
      testPct: o.tests.avgPct,
    }),
    {
      label: t.kpi.homeworkMissing,
      value: String(o.homework.missing),
      tone: o.homework.missing ? 'warn' : undefined,
    },
  ];
  if (reasons.length)
    kpis.push({ label: t.kpi.attention, value: reasonsText(reasons), tone: 'bad' });
  const many = r.groups.length > 1;
  const hasComments = r.groups.some((p) => p.comments.length > 0);
  return {
    title: `${t.titles.student} — ${r.student.fullName}`,
    subtitle: `${t.subtitle.student.replace('{code}', String(r.student.code))} · ${periodText(r)}${o.tests.avgPct === null ? '' : ` · ${t.kpi.tests}: ${pctText(o.tests.avgPct)}`}`,
    kpis,
    sheets: [
      groupsSheet(r),
      ...r.groups.map((p) => lessonsSheet(p, many)),
      ...(r.groups.some((p) => p.tests.length) ? [testsSheet(r)] : []),
      ...(hasComments ? [commentsSheet(r)] : []),
    ],
    legend: JOURNAL_LEGEND.slice(0, 4),
    orientation: 'portrait',
  };
}
