import type { StudentResultsResponse, TestResultsResponse } from '@lg/contracts';
import { formatYmd, resultsMessages as t, scoreText } from '@lg/i18n';
import { ListItem, MarkDot, markLabel, Section } from '@lg/ui-tg';
import {
  attendanceTone,
  fill,
  gradesText,
  pctText,
  reasonsText,
  missingTone,
  pctTone,
  testTone,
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
type Part = StudentResultsResponse['groups'][number];

/** T-319 savol-javob: mavzu, sana, izoh va natija. */
function OralList({ part }: { part: Part }) {
  if (part.orals.length === 0) return null;
  const s = part.summary;
  return (
    <Section title={fill(u.rowOral, { p: s.oral.passed, n: s.oral.total })}>
      {part.orals.map((o, i) => (
        <ListItem
          key={i}
          title={o.topic}
          subtitle={[formatYmd(o.date), o.note].filter(Boolean).join(' · ')}
          after={
            <span className={`font-medium ${o.passed ? 'text-success' : 'text-danger'}`}>
              {o.passed ? u.oralPassed : u.oralFailed}
            </span>
          }
        />
      ))}
    </Section>
  );
}

/** Dars qatorining oʻngi: baholar va dumaloq davomat belgisi. */
function LessonMark({ cell }: { cell: Part['lessons'][number]['cell'] }) {
  const kind = cell.att ?? 'none';
  return (
    <span className="flex items-center gap-2.5 font-medium tabular-nums text-text">
      {gradesText(cell)}
      <MarkDot kind={kind} size="sm" label={markLabel(kind)} />
    </span>
  );
}

function GroupPart({ part }: { part: Part }) {
  const s = part.summary;
  return (
    <div className="desk:@container">
      <div className="flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5">
        <Section
          title={`${part.group.name} · ${part.group.teacherName ?? t.noTeacher}`}
          footer={fill(u.rowStudent, {
            a: pctText(s.attendancePct),
            h: pctText(s.homework.pct),
            t: pctText(s.tests.avgPct),
          })}
        >
          {part.lessons.length === 0 && <EmptyRow text={u.empty} />}
          {part.lessons.map((l) => (
            <ListItem
              key={l.date}
              title={formatYmd(l.date)}
              subtitle={l.topic ?? undefined}
              after={<LessonMark cell={l.cell} />}
            />
          ))}
        </Section>
        <div className="flex min-w-0 flex-col gap-4 empty:hidden">
          {part.tests.length > 0 && (
            <Section title={u.tests}>
              {part.tests.map((x) => (
                <ListItem
                  key={x.id}
                  title={x.title}
                  subtitle={[
                    formatYmd(x.date),
                    x.score === null ? null : `${scoreText(x.score)}/${scoreText(x.maxScore)}`,
                    x.rank === null ? null : fill(u.rank, { n: x.rank }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                  after={<PctChip value={x.pct} tone={testTone(x.pct)} />}
                />
              ))}
            </Section>
          )}
          <OralList part={part} />
          {part.comments.length > 0 && (
            <Section title={u.comments}>
              {part.comments.map((c, i) => (
                <ListItem key={i} title={c.text} subtitle={`${formatYmd(c.date)} · ${c.author}`} />
              ))}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}

export interface StudentViewProps {
  data: StudentResultsResponse;
  period: PeriodProps;
  file: FileProps;
  /** Oʻquvchi kartasining boʻlagi (T-552): ismi va kodi tepada yozilgan. */
  inCard?: boolean;
}

/** O'quvchi hisoboti (T-214): jami ko'rsatkichlar va har guruh — darsma-dars, test, izoh. */
export function StudentResultsView(p: StudentViewProps) {
  const o = p.data.overall;
  const reasons = reasonsText(attentionReasons(o));
  const code = t.subtitle.student.replace('{code}', String(p.data.student.code));
  return (
    <Screen
      title={p.inCard ? undefined : p.data.student.fullName}
      subtitle={reasons || (p.inCard ? undefined : code)}
    >
      <PeriodControls {...p.period} />
      <KpiGrid
        items={[
          {
            label: t.kpi.attendance,
            value: pctText(o.attendancePct),
            tone: attendanceTone(o.attendancePct),
          },
          {
            label: t.kpi.homework,
            value: pctText(o.homework.pct),
            tone: pctTone(o.homework.pct),
          },
          {
            label: t.kpi.homeworkMissing,
            value: String(o.homework.missing),
            tone: missingTone(o.homework.missing),
          },
          { label: t.kpi.tests, value: pctText(o.tests.avgPct), tone: testTone(o.tests.avgPct) },
        ]}
      />
      {p.data.groups.length === 0 && (
        <Section>
          <EmptyRow text={u.empty} />
        </Section>
      )}
      {p.data.groups.map((g) => (
        <GroupPart key={g.group.id} part={g} />
      ))}
      <FileMenu {...p.file} />
    </Screen>
  );
}

export interface TestViewProps {
  data: TestResultsResponse;
  file: FileProps;
  onStudent: (id: string) => void;
}

/** Test natijalari (T-214): statistika, o'rinlar, yozmaganlar. */
export function TestResultsView(p: TestViewProps) {
  const { test, stats } = p.data;
  return (
    <Screen
      title={test.title}
      subtitle={t.subtitle.test
        .replace('{group}', test.groupName)
        .replace('{date}', formatYmd(test.date))
        .replace('{max}', String(test.maxScore))}
    >
      <KpiGrid
        items={[
          { label: t.kpi.wrote, value: String(stats.count) },
          { label: t.cols.average, value: pctText(stats.avgPct), tone: testTone(stats.avgPct) },
          { label: t.kpi.median, value: pctText(stats.medianPct) },
          {
            label: t.kpi.missing,
            value: String(p.data.missing.length),
            tone: p.data.missing.length ? 'warning' : 'default',
          },
        ]}
      />
      <Section title={t.sheets.results}>
        {p.data.rows.length === 0 && <EmptyRow text={u.empty} />}
        {p.data.rows.map((r) => (
          <ListItem
            key={r.studentId}
            before={<span className="w-6 text-center font-semibold tabular-nums">{r.rank}</span>}
            title={r.fullName}
            subtitle={`${scoreText(r.score)}/${scoreText(test.maxScore)}`}
            after={<PctChip value={r.pct} tone={testTone(r.pct)} />}
            onClick={() => p.onStudent(r.studentId)}
          />
        ))}
      </Section>
      {p.data.missing.length > 0 && (
        <Section title={t.sheets.missing}>
          {p.data.missing.map((m) => (
            <ListItem
              key={m.studentId}
              title={m.fullName}
              onClick={() => p.onStudent(m.studentId)}
            />
          ))}
        </Section>
      )}
      <FileMenu {...p.file} />
    </Screen>
  );
}
