import { gradeMax, type ChildCharts } from '../../data/child-charts.js';
import type { ChildStanding } from '../../data/child-standing.js';
import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import {
  AttendanceCalendar,
  ChildSwitcher,
  type ChartPoint,
  type ChildTab,
  ListItem,
  ProgressChart,
  Section,
} from '@lg/ui-tg';
import { FileText } from 'lucide-react';
import type { StudentProfile } from '../teacher/student.js';

export interface ResultTest {
  id: string;
  name: string;
  date: Date;
  percent: number;
}

export interface ChildResults {
  month: StudentProfile['month'];
  grades: StudentProfile['grades'];
  /** Faqat `parent` ko'rinishdagi izohlar (02 §3 — ichki izoh ota-onaga yo'q). */
  comments: readonly { id: string; date: Date; text: string; teacher: string }[];
  tests: readonly ResultTest[];
  progress: readonly ChartPoint[];
  /** 42-band: guruhdagi oʻrni, shu oy davomati, testlar (progress boʻlmasa — `null`). */
  standing?: ChildStanding | null;
  /** 42-band: oylik davomat va testlar grafiklari. */
  charts?: ChildCharts;
}

interface Props {
  childTabs: readonly ChildTab[];
  selected: string;
  onSelect: (id: string) => void;
  data: ChildResults;
  onTest?: (test: ResultTest) => void;
  /** T-214: to'liq hisobot — darsma-dars, testlar, PDF/Excel/bot (42-band: ota-onaga berilmaydi). */
  onReport?: () => void;
  /** Kalendar va baho/test roʻyxatlari (42-band: ota-onada yashirin, oʻchirilmagan). */
  details?: boolean;
}

/** Bitta katta grafik: sarlavha + bosiladigan nuqtalar. */
function ChartBlock(p: {
  title: string;
  points: readonly ChartPoint[];
  max: number;
  unit?: string;
}) {
  const last = p.points.at(-1)?.value;
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="px-4 text-sm uppercase tracking-wide text-text-muted">{p.title}</h2>
      <ProgressChart
        points={p.points}
        max={p.max}
        unit={p.unit}
        emptyLabel={t.results.chartEmpty}
        summary={`${p.title}: ${last ?? '—'}${last === undefined ? '' : (p.unit ?? '')}`}
      />
    </section>
  );
}

/** Eski batafsil koʻrinish: oy kalendari, testlar va baholar roʻyxati. */
function DetailSections({ data, onTest }: Pick<Props, 'data' | 'onTest'>) {
  return (
    <>
      <section className="flex flex-col gap-1.5">
        <h2 className="px-4 text-sm uppercase tracking-wide text-text-muted">
          {t.student.attendance} · {data.month.title}
        </h2>
        <AttendanceCalendar {...data.month} />
      </section>
      <MarksSections data={data} onTest={onTest} />
    </>
  );
}

/** Faqat ota-onaga ko'rinadigan ustoz izohlari. */
function CommentsSection({ comments }: { comments: ChildResults['comments'] }) {
  if (comments.length === 0) return null;
  return (
    <Section title={t.results.teacherComments}>
      {comments.map((c) => (
        <li
          key={c.id}
          className="flex flex-col gap-1 border-b border-border px-4 py-3 last:border-0"
        >
          <p className="text-base text-text">{c.text}</p>
          <span className="text-sm text-text-muted">
            {c.teacher} · {formatDateShort(c.date)}
          </span>
        </li>
      ))}
    </Section>
  );
}

/** Testlar va baholar (bo'sh bo'lsa — bo'lim ko'rinmaydi). */
function MarksSections({ data, onTest }: Pick<Props, 'data' | 'onTest'>) {
  return (
    <>
      {data.tests.length > 0 && (
        <Section title={t.results.tests}>
          {data.tests.map((x) => (
            <ListItem
              key={x.id}
              title={x.name}
              subtitle={formatDateShort(x.date)}
              after={
                <span className="text-base font-semibold tabular-nums text-text">{x.percent}%</span>
              }
              chevron={!!onTest}
              onClick={onTest && (() => onTest(x))}
            />
          ))}
        </Section>
      )}
      {data.grades.length > 0 && (
        <Section title={t.student.grades}>
          {data.grades.map((g) => (
            <ListItem
              key={g.id}
              title={t.student.gradeKinds[g.kind]}
              subtitle={formatDateShort(g.date)}
              after={
                <span className="text-lg font-semibold tabular-nums text-text">{g.value}</span>
              }
            />
          ))}
        </Section>
      )}
    </>
  );
}

/** MG-02 Natijalar (42-band): 3 ta katta grafik — davomat, baho, testlar — va ustoz izohlari. */
export function ResultsView(p: Props) {
  const { data } = p;
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-6">
      <ChildSwitcher
        items={p.childTabs}
        selected={p.selected}
        onSelect={p.onSelect}
        label={t.results.title}
      />
      <h1 className="px-2 text-2xl font-bold text-text">{t.results.title}</h1>
      <p className="px-2 text-sm text-text-muted">{t.results.tapHint}</p>
      {p.onReport && (
        <Section>
          <ListItem
            before={<FileText className="size-5" aria-hidden />}
            title={t.results.fullReport}
            subtitle={t.results.fullReportHint}
            chevron
            onClick={p.onReport}
          />
        </Section>
      )}
      <ChartBlock
        title={t.results.attendanceChart}
        points={data.charts?.attendance ?? []}
        max={100}
        unit="%"
      />
      <ChartBlock title={t.results.progress} points={data.progress} max={gradeMax(data.progress)} />
      <ChartBlock
        title={t.results.testsChart}
        points={data.charts?.tests ?? []}
        max={100}
        unit="%"
      />
      {p.details && <DetailSections data={data} onTest={p.onTest} />}
      <CommentsSection comments={data.comments} />
    </main>
  );
}
