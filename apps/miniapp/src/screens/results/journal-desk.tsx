import type { JournalResponse } from '@lg/contracts';
import { formatYmd, miniappMessages as m, resultsMessages as t, scoreText } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskBlock,
  DeskButton,
  DeskHeader,
  DeskPage,
  EmptyState,
  useClientSort,
} from '@lg/ui-tg';
import { Send } from 'lucide-react';
import {
  attendanceTone,
  fill,
  pctText,
  pctTone,
  testTone,
  type Tone,
} from '../../data/results-format.js';
import { Who } from '../staff/payments-unpaid.js';
import { Totals } from './journal-table.js';
import type { JournalViewProps } from './journal.js';
import { PeriodSwitch, SpanTabs } from './kit.js';

const u = t.ui;
const h = m.deskPages.lists;
type Student = JournalResponse['students'][number];
type Test = JournalResponse['tests'][number];

const TEXT: Record<Tone, string> = {
  default: 'text-text-muted',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
};
const pct = (value: number | null, tone: Tone) => (
  <b className={`tabular-nums ${TEXT[tone]}`}>{pctText(value)}</b>
);

const columns: DeskColumn<Student>[] = [
  { key: 'name', head: t.cols.student, sort: 'asc', cell: (s) => <Who name={s.fullName} /> },
  {
    key: 'att',
    head: u.totalAttendance,
    sort: 'asc',
    align: 'right',
    cell: (s) => pct(s.summary.attendancePct, attendanceTone(s.summary.attendancePct)),
  },
  {
    key: 'hw',
    head: u.totalHomework,
    sort: 'asc',
    align: 'right',
    cell: (s) => pct(s.summary.homework.pct, pctTone(s.summary.homework.pct)),
  },
  {
    key: 'test',
    head: u.totalTests,
    sort: 'asc',
    align: 'right',
    cell: (s) => pct(s.summary.tests.avgPct, testTone(s.summary.tests.avgPct)),
  },
];

const valueOf = (s: Student, key: string) => {
  if (key === 'att') return s.summary.attendancePct ?? -1;
  if (key === 'hw') return s.summary.homework.pct ?? -1;
  return key === 'test' ? (s.summary.tests.avgPct ?? -1) : s.fullName;
};

const testColumns: DeskColumn<Test>[] = [
  { key: 'title', head: h.topic, wrap: true, cell: (x) => <b>{x.title}</b> },
  { key: 'date', head: h.date, cell: (x) => formatYmd(x.date) },
  { key: 'max', head: h.maxScore, align: 'right', cell: (x) => scoreText(x.maxScore) },
];

type Lesson = JournalResponse['lessons'][number] & { i: number };

function lessonColumns(j: JournalResponse): DeskColumn<Lesson>[] {
  const count = (i: number, f: (c: NonNullable<Student['cells'][number]>) => boolean) =>
    j.students.filter((s) => {
      const c = s.cells[i];
      return c != null && f(c);
    }).length;
  return [
    { key: 'date', head: h.date, cell: (l) => <b>{formatYmd(l.date)}</b> },
    { key: 'topic', head: h.topic, from: 'sm', wrap: true, cell: (l) => l.topic ?? '—' },
    {
      key: 'came',
      head: h.came,
      align: 'right',
      cell: (l) => count(l.i, (c) => c.att === 'present' || c.att === 'late'),
    },
    {
      key: 'absent',
      head: m.deskPages.report.absent,
      align: 'right',
      cell: (l) => count(l.i, (c) => c.att === 'absent'),
    },
    { key: 'hw', head: h.marked, align: 'right', cell: (l) => count(l.i, (c) => c.hw !== null) },
  ];
}

type Oral = JournalResponse['orals'][number] & { i: number };

function oralColumns(j: JournalResponse): DeskColumn<Oral>[] {
  return [
    { key: 'topic', head: h.topic, wrap: true, cell: (o) => <b>{o.topic}</b> },
    { key: 'date', head: h.date, cell: (o) => formatYmd(o.date) },
    {
      key: 'passed',
      head: h.passed,
      align: 'right',
      cell: (o) => {
        const marks = j.students.flatMap((s) => (s.orals[o.i] ? [s.orals[o.i]] : []));
        return fill(u.rowOral, { p: marks.filter((x) => x?.passed).length, n: marks.length });
      },
    },
  ];
}

/** Testlar, savol-javoblar va darslar — yonma-yon jadvallarda. */
function Extra({ j, onTest }: { j: JournalResponse; onTest: (id: string) => void }) {
  const lessons = j.lessons.map((l, i) => ({ ...l, i }));
  return (
    <div className="@container">
      <div className="grid items-start gap-4 @4xl:grid-cols-2">
        <DeskBlock title={u.lessons}>
          <DataTable
            label={u.lessons}
            columns={lessonColumns(j)}
            rows={lessons}
            rowKey={(l) => l.id}
            empty={<EmptyState title={u.empty} />}
            flush
          />
        </DeskBlock>
        <div className="flex min-w-0 flex-col gap-4">
          {j.tests.length > 0 && (
            <DeskBlock title={u.tests}>
              <DataTable
                label={u.tests}
                columns={testColumns}
                rows={j.tests}
                rowKey={(x) => x.id}
                onOpen={(x) => onTest(x.id)}
                flush
              />
            </DeskBlock>
          )}
          {j.orals.length > 0 && (
            <DeskBlock title={u.oral}>
              <DataTable
                label={u.oral}
                columns={oralColumns(j)}
                rows={j.orals.map((o, i) => ({ ...o, i }))}
                rowKey={(o) => o.id}
                flush
              />
            </DeskBlock>
          )}
        </div>
      </div>
    </div>
  );
}

/** Guruh jurnali kompyuterda (T-214): jadvallar, «Botga yuborish» sarlavha qatorida. */
export function JournalDesk(p: JournalViewProps) {
  const j = p.data;
  const table = useClientSort(j.students, valueOf);
  return (
    <DeskPage>
      <DeskHeader
        title={fill(u.groupResults, { g: j.group.name })}
        sub={`${j.group.courseName} · ${j.group.teacherName ?? t.noTeacher}`}
      >
        <PeriodSwitch {...p.period} />
        <DeskButton icon={Send} soft onClick={() => !p.file.busy && p.file.onSend()}>
          {u.botSoft}
        </DeskButton>
      </DeskHeader>
      <SpanTabs span={p.period.span} onSpan={p.period.onSpan} />
      <Totals totals={j.totals} />
      <DataTable
        label={t.cols.student}
        columns={columns}
        rows={table.rows}
        rowKey={(s) => s.id}
        sort={table.sort}
        onSort={table.onSort}
        onOpen={(s) => p.onStudent(s.id)}
        empty={<EmptyState title={u.empty} />}
      />
      <Extra j={j} onTest={p.onTest} />
    </DeskPage>
  );
}
