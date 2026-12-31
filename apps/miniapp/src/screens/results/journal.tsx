import type { JournalResponse } from '@lg/contracts';
import { formatYmd, resultsMessages as t, scoreText } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import { fill } from '../../data/results-format.js';
import { useDeskList } from '../../desk/pane.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import { JournalDesk } from './journal-desk.js';
import { StudentTable, Totals } from './journal-table.js';
import { FileMenu, type FileProps, PeriodSwitch, type PeriodProps, SpanTabs } from './kit.js';

const u = t.ui;
type Row = JournalResponse['students'][number];

const count = (
  j: JournalResponse,
  i: number,
  f: (c: NonNullable<Row['cells'][number]>) => boolean,
) =>
  j.students.filter((s) => {
    const c = s.cells[i];
    return c != null && f(c);
  }).length;

export interface JournalViewProps {
  data: JournalResponse;
  period: PeriodProps;
  file: FileProps;
  onStudent: (id: string) => void;
  onTest: (id: string) => void;
}

/** Darslar kesimi: nechta keldi / kelmadi / uyga vazifa baholandi. */
function LessonsSection({ j }: { j: JournalResponse }) {
  return (
    <Section title={u.lessons}>
      {j.lessons.length === 0 && <EmptyRow text={u.empty} />}
      {j.lessons.map((l, i) => (
        <ListItem
          key={l.id}
          title={l.topic ? `${formatYmd(l.date)} · ${l.topic}` : formatYmd(l.date)}
          subtitle={fill(u.rowLesson, {
            p: count(j, i, (c) => c.att === 'present' || c.att === 'late'),
            a: count(j, i, (c) => c.att === 'absent'),
            h: count(j, i, (c) => c.hw !== null),
          })}
        />
      ))}
    </Section>
  );
}

/** T-319 savol-javoblar: mavzu, sana va «o'tdi / belgilangan». */
function OralSection({ j }: { j: JournalResponse }) {
  if (j.orals.length === 0) return null;
  return (
    <Section title={u.oral}>
      {j.orals.map((o, i) => {
        const marks = j.students.flatMap((s) => (s.orals[i] ? [s.orals[i]] : []));
        return (
          <ListItem
            key={o.id}
            title={o.topic}
            subtitle={formatYmd(o.date)}
            after={
              <span className="font-medium tabular-nums text-text">
                {fill(u.rowOral, { p: marks.filter((m) => m.passed).length, n: marks.length })}
              </span>
            }
          />
        );
      })}
    </Section>
  );
}

/** Guruh jurnali (T-214): oy, uch raqam, oʻquvchilar jadvali; ostida testlar va darslar. */
export function JournalView(p: JournalViewProps) {
  return useDeskList() ? <JournalDesk {...p} /> : <JournalList {...p} />;
}

function JournalList(p: JournalViewProps) {
  const j = p.data;
  return (
    <Screen
      title={fill(u.groupResults, { g: j.group.name })}
      subtitle={`${j.group.courseName} · ${j.group.teacherName ?? t.noTeacher}`}
      action={<PeriodSwitch {...p.period} />}
    >
      <SpanTabs span={p.period.span} onSpan={p.period.onSpan} />
      <Totals totals={j.totals} />
      <StudentTable students={j.students} onStudent={p.onStudent} />
      {j.tests.length > 0 && (
        <Section title={u.tests}>
          {j.tests.map((x) => (
            <ListItem
              key={x.id}
              title={x.title}
              subtitle={fill(u.rowTest, { d: formatYmd(x.date), m: scoreText(x.maxScore) })}
              chevron
              onClick={() => p.onTest(x.id)}
            />
          ))}
        </Section>
      )}
      <OralSection j={j} />
      <LessonsSection j={j} />
      <FileMenu {...p.file} />
    </Screen>
  );
}
