import { capitalize, formatDate, miniappMessages as t, monthName } from '@lg/i18n';
import {
  LineChart,
  ListItem,
  MarkGrid,
  type MarkKind,
  markLabel,
  Section,
  SectionTitle,
  Segmented,
} from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import {
  axisPoints,
  cameRate,
  type ChildCharts,
  gradeAverage,
  gradeMax,
  type LessonMark,
  type MonthMarks,
  testAverage,
} from '../../data/child-charts.js';
import { decimalText, pctText } from '../../data/results-format.js';
import { atTashkent } from '../../data/time.js';

const r = t.results;
const KINDS: readonly MarkKind[] = ['present', 'late', 'absent', 'excused'];
const kindOf = (s: string): MarkKind => KINDS.find((k) => k === s) ?? 'none';
const LETTERS = ['late', 'excused'] as const;
const day = (d: string) => formatDate(atTashkent(d, '12:00'), { withYear: false });

/** Bosilgan dars: sanasi, holati va shu darsdagi baholari. */
function PickedDay({ l }: { l: LessonMark }) {
  return (
    <p role="status" className="text-center text-base text-text">
      {day(l.date)}: <b>{markLabel(kindOf(l.status))}</b>
      {!!l.grade && ` · ${r.homework} ${decimalText(l.grade)}`}
      {!!l.activity && ` · ${r.activity} ${decimalText(l.activity)}`}
    </p>
  );
}

function MarkDays({ days, quiet }: { days: readonly LessonMark[]; quiet: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const current = days.find((l) => l.id === picked);
  const letters = LETTERS.filter((k) => days.some((l) => l.status === k));
  return (
    <>
      <MarkGrid
        days={days.map((l) => ({
          id: l.id,
          day: Number(l.date.slice(8, 10)),
          kind: kindOf(l.status),
          date: day(l.date),
        }))}
        picked={picked}
        onPick={setPicked}
      />
      {current && <PickedDay l={current} />}
      {!quiet && (
        <p className="text-center text-sm text-balance text-text-muted">
          {[...letters.map((k) => t.attendanceMark.legend[k]), r.tapLesson].join(' ')}
        </p>
      )}
    </>
  );
}

const MISSED_WARN = 2;

/** Bir oylik davomat: dumaloq belgilar; tepasida (boʻlsa) xulosa va ketma-ket kelmagani. */
export function AttendanceSection(p: {
  title: string;
  /** Oʻngda oy nomi: «dekabr». */
  note?: string | undefined;
  month: MonthMarks | null;
  headline?: string | undefined;
  hint?: string | undefined;
  /** Oxirida ketma-ket sababsiz kelmagan darslar. */
  missedInRow: number;
  /** Harflar izohi `hint`da aytilgan boʻlsa — ostida takrorlanmaydi. */
  quiet?: boolean;
}) {
  if (!p.month)
    return (
      <Section title={p.title}>
        <ListItem title={<span className="font-normal text-text-muted">{r.noLessons}</span>} />
      </Section>
    );
  return (
    <Section title={p.title} note={p.note}>
      <li className="flex flex-col gap-3 p-3.5">
        {p.headline && (
          <div>
            <p className="text-[17px] leading-snug font-bold text-text">{p.headline}</p>
            {p.hint && <p className="text-[15px] text-text-muted">{p.hint}</p>}
          </div>
        )}
        {p.missedInRow >= MISSED_WARN && (
          <p className="rounded-xl bg-danger-bg px-3 py-2 text-[15px] font-semibold text-danger">
            {r.missedInRow.replace('{n}', String(p.missedInRow))}
          </p>
        )}
        <MarkDays days={p.month.days} quiet={p.quiet ?? false} />
      </li>
    </Section>
  );
}

/** «Oktabrdan beri». */
export function sinceMonth(c: ChildCharts): string | undefined {
  const first = c.lessons[0]?.date;
  return first && r.since.replace('{month}', capitalize(monthName(first)));
}

type Kind = 'grades' | 'activity' | 'tests' | 'attendance';

/** Tanlangan grafik: nuqtalari, izohi va oʻrtachasi. */
function chartOf(c: ChildCharts, kind: Kind) {
  const count = (text: string, n: number) => text.replace('{n}', String(n));
  if (kind === 'attendance')
    return {
      points: c.attendance,
      caption: r.byWeeks,
      total: pctText(cameRate(c)),
      unit: '%',
      emptyLabel: r.noLessons,
    };
  if (kind === 'tests')
    return {
      points: c.tests,
      caption: count(c.testCount > c.tests.length ? r.lastTests : r.averageTests, c.tests.length),
      total: pctText(testAverage(c.tests)),
      unit: '%',
      emptyLabel: r.noTests,
    };
  // Faqat 0 baholar — «baho yoʻq» koʻrinishi; aralashda nuqtalarning hammasi qoladi.
  const average = gradeAverage(c[kind]);
  const points = average === null ? [] : c[kind];
  return {
    points,
    caption: count(r.averageGrades, points.length),
    total: String(average ?? ''),
    max: gradeMax(points),
    emptyLabel: r.noGrades,
  };
}

const CHARTS: readonly { value: Kind; label: string }[] = [
  { value: 'grades', label: r.charts.grades },
  { value: 'activity', label: r.charts.activity },
  { value: 'tests', label: r.charts.tests },
  { value: 'attendance', label: r.charts.attendance },
];

/** «Grafik»: bitta grafik, nimaniki ekani tanlanadi. Oʻquvchi va ota-onada bir xil. */
export function ChartSection({ c }: { c: ChildCharts }) {
  const [kind, setKind] = useState<Kind>('grades');
  const { points, ...chart } = chartOf(c, kind);
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>{r.chartTitle}</SectionTitle>
      <Segmented label={r.chartTitle} value={kind} options={CHARTS} onChange={setKind} />
      {/* Tanlov almashsa — oldingi grafikda bosilgan nuqta qolmaydi. */}
      <LineChart key={kind} points={axisPoints(points)} {...chart} />
    </section>
  );
}

/**
 * Natijalar sahifasi: telefonda davomat → grafik → qolgani; kompyuterda chapda davomat va qolgani,
 * oʻngda grafik. Oʻquvchi va ota-onada bir xil.
 */
export function ResultsGrid(p: { attendance: ReactNode; chart: ReactNode; rest?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 @2xl:grid @2xl:grid-cols-2 @2xl:grid-rows-[auto_1fr] @2xl:items-start">
      <div className="min-w-0">{p.attendance}</div>
      <div className="min-w-0 @2xl:row-span-2">{p.chart}</div>
      <div className="flex min-w-0 flex-col gap-5 empty:hidden">{p.rest}</div>
    </div>
  );
}
