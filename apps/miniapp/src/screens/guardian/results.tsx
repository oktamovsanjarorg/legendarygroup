import type { ChildCharts } from '../../data/child-charts.js';
import type { ChildStanding } from '../../data/child-standing.js';
import { formatDateShort, miniappMessages as t } from '@lg/i18n';
import {
  AttendanceCalendar,
  ChildSwitcher,
  type ChartPoint,
  type ChildTab,
  ListItem,
  Section,
} from '@lg/ui-tg';
import { FileText } from 'lucide-react';
import type { StudentProfile } from '../teacher/student.js';
import { OralCard } from './oral-card.js';
import { AttendanceCard, GradesCard, TestsCard } from './results-cards.js';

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
  /** 42-band: shu oy davomati, testlar (progress boʻlmasa — `null`); oʻrin yoʻq (Q-42). */
  standing?: ChildStanding | null;
  /** 42-band: darsma-dars davomat, baholar va testlar. */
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

/** MG-02 Natijalar (42-band): davomat (darsma-dars), uy vazifasi baholari, testlar, ustoz izohlari. */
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
      {data.charts && <AttendanceCard c={data.charts} />}
      {data.charts && <GradesCard c={data.charts} />}
      {data.charts && <TestsCard c={data.charts} />}
      {data.charts && <OralCard items={data.charts.oral} />}
      {p.details && <DetailSections data={data} onTest={p.onTest} />}
      <CommentsSection comments={data.comments} />
    </main>
  );
}
