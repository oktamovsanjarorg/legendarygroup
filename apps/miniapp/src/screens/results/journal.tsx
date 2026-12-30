import type { JournalResponse } from '@lg/contracts';
import { formatYmd, resultsMessages as t, scoreText } from '@lg/i18n';
import { ListItem, Section } from '@lg/ui-tg';
import {
  attendanceTone,
  pctTone,
  testTone,
  decimalText,
  fill,
  pctText,
  reasonsText,
  attentionReasons,
} from '../../data/results-format.js';
import { EmptyRow, Screen } from '../staff/form-kit.js';
import {
  FileMenu,
  type FileProps,
  KpiGrid,
  PctChip,
  PeriodControls,
  type PeriodProps,
} from './kit.js';

const u = t.ui;
type Row = JournalResponse['students'][number];

function studentSubtitle(s: Row): string {
  const m = s.summary;
  // E'tibor sababi birinchi — qator qisqarsa ham ko'rinadi; davomat — o'ngdagi chipda.
  const reasons = attentionReasons(m);
  const parts = reasons.length ? [fill(u.flagged, { r: reasonsText(reasons) })] : [];
  parts.push(
    fill(u.rowStudent, {
      h: m.homework.avg === null ? '—' : decimalText(m.homework.avg),
      t: pctText(m.tests.avgPct),
    }),
  );
  if (m.homework.missing > 0) parts.push(fill(u.missingHomework, { n: m.homework.missing }));
  if (m.oral.total > 0) parts.push(fill(u.rowOral, { p: m.oral.passed, n: m.oral.total }));
  return parts.join(' · ');
}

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

function journalKpis(j: JournalResponse) {
  return [
    { label: t.kpi.lessons, value: String(j.totals.lessons) },
    {
      label: t.kpi.attendance,
      value: pctText(j.totals.attendancePct),
      tone: attendanceTone(j.totals.attendancePct),
    },
    {
      label: t.kpi.homework,
      value: pctText(j.totals.homeworkPct),
      tone: pctTone(j.totals.homeworkPct),
    },
    { label: t.kpi.tests, value: pctText(j.totals.testPct), tone: testTone(j.totals.testPct) },
  ];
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

/** Guruh jurnali (T-214): o'quvchilar xulosasi, darslar kesimi, testlar. */
export function JournalView(p: JournalViewProps) {
  const j = p.data;
  const tone = (v: number | null) => attendanceTone(v);
  return (
    <Screen
      title={`${u.journal} — ${j.group.name}`}
      subtitle={`${j.group.courseName} · ${j.group.teacherName ?? t.noTeacher}`}
    >
      <PeriodControls {...p.period} />
      <FileMenu {...p.file} inline />
      <KpiGrid items={journalKpis(j)} />
      <Section title={u.students} footer={u.chipHint}>
        {j.students.length === 0 && <EmptyRow text={u.empty} />}
        {j.students.map((s) => (
          <ListItem
            key={s.id}
            title={s.fullName}
            subtitle={studentSubtitle(s)}
            after={<PctChip value={s.summary.attendancePct} tone={tone(s.summary.attendancePct)} />}
            chevron
            onClick={() => p.onStudent(s.id)}
          />
        ))}
      </Section>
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
    </Screen>
  );
}
