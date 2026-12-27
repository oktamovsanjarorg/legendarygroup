import { formatDate, miniappMessages as t } from '@lg/i18n';
import { ProgressChart } from '@lg/ui-tg';
import { useState } from 'react';
import { CHART_MIN, type ChildCharts, gradeMax, type LessonMark } from '../../data/child-charts.js';
import { atTashkent } from '../../data/time.js';

const r = t.results;
const st = t.staffStudentAttendance;
const STATUS: Record<string, { label: string; dot: string }> = {
  present: { label: st.present, dot: 'bg-success' },
  late: { label: st.late, dot: 'bg-warning' },
  absent: { label: st.absent, dot: 'bg-danger' },
  excused: { label: st.excused, dot: 'bg-text-muted' },
};
const statusOf = (s: string) => STATUS[s] ?? { label: s, dot: 'bg-text-muted' };
const day = (d: string) => formatDate(atTashkent(d, '12:00'), { withYear: false });
const Card = ({ children }: { children: React.ReactNode }) => (
  <section className="flex flex-col gap-3 rounded-2xl bg-bg p-4">{children}</section>
);
const Title = ({ children }: { children: React.ReactNode }) => (
  <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">{children}</h2>
);

/** Darsma-dars qator: har dars — rangli doira; bosilsa sana, holat va baho. */
function LessonStrip({ lessons }: { lessons: readonly LessonMark[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const cur = picked === null ? undefined : lessons[picked];
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-wrap gap-2">
        {lessons.map((l, i) => (
          <li key={l.date}>
            <button
              type="button"
              aria-label={`${day(l.date)}: ${statusOf(l.status).label}`}
              onClick={() => setPicked(i)}
              className={`flex size-9 items-center justify-center rounded-full text-sm font-semibold text-white ${statusOf(l.status).dot} ${picked === i ? 'ring-2 ring-text ring-offset-2' : ''}`}
            >
              {Number(l.date.slice(8, 10))}
            </button>
          </li>
        ))}
      </ul>
      {cur && (
        <p role="status" className="text-base text-text">
          {day(cur.date)}: <b>{statusOf(cur.status).label}</b>
          {cur.grade !== null && ` · ${r.homework} ${cur.grade}`}
          {cur.activity !== null && ` · ${r.activity} ${cur.activity}`}
        </p>
      )}
    </div>
  );
}

/** Davomat: «7 / 9 dars · 78%», ketma-ket kelmagan boʻlsa — ogohlantirish, darsma-dars qator. */
export function AttendanceCard({ c }: { c: ChildCharts }) {
  const pct = c.counted > 0 ? Math.round((c.came / c.counted) * 100) : null;
  return (
    <Card>
      <Title>{r.attendanceTitle}</Title>
      {c.counted === 0 ? (
        <p className="text-base text-text-muted">{r.noLessons}</p>
      ) : (
        <>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-2xl font-bold text-text">
              {r.cameOf.replace('{came}', String(c.came)).replace('{all}', String(c.counted))}
            </span>
            <span className="text-2xl font-bold tabular-nums text-text">{pct}%</span>
          </p>
          {c.missedInRow >= 2 && (
            <p className="rounded-xl bg-danger-bg px-3 py-2 text-base font-semibold text-danger">
              {r.missedInRow.replace('{n}', String(c.missedInRow))}
            </p>
          )}
          <LessonStrip lessons={c.lessons} />
          <p className="text-sm text-text-muted">{r.tapLesson}</p>
        </>
      )}
      {c.attendance.length >= CHART_MIN && <Title>{r.weeklyAttendance}</Title>}
      {c.attendance.length >= CHART_MIN && (
        <ProgressChart
          points={c.attendance}
          max={100}
          unit="%"
          emptyLabel={r.chartEmpty}
          summary={r.weeklyAttendance}
        />
      )}
    </Card>
  );
}

/** Bitta turdagi baholar: oʻrtacha, roʻyxat (oxirgi 5), ≥ 3 baho boʻlsa — grafik. */
function MarksCard({ title, points }: { title: string; points: ChildCharts['grades'] }) {
  const avg =
    points.length > 0 ? Math.round(points.reduce((a, g) => a + g.value, 0) / points.length) : null;
  return (
    <Card>
      <Title>{title}</Title>
      {avg === null ? (
        <p className="text-base text-text-muted">{r.noGrades}</p>
      ) : (
        <>
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-base text-text-muted">
              {r.gradesCount.replace('{n}', String(points.length))}
            </span>
            <span className="text-2xl font-bold tabular-nums text-text">
              {r.average} {avg}
            </span>
          </p>
          <ul className="flex flex-col">
            {[...points]
              .reverse()
              .slice(0, 5)
              .map((g, i) => (
                <li
                  key={`${g.label}-${i}`}
                  className="flex justify-between border-b border-border py-2 text-lg last:border-0"
                >
                  <span className="text-text">{g.label}</span>
                  <b className="tabular-nums text-text">{g.value}</b>
                </li>
              ))}
          </ul>
        </>
      )}
      {points.length >= CHART_MIN && (
        <ProgressChart
          points={points}
          max={gradeMax(points)}
          emptyLabel={r.chartEmpty}
          summary={title}
        />
      )}
    </Card>
  );
}

/** Uy vazifasi va faollik baholari alohida; faollik — faqat bahosi boʻlsa. */
export function GradesCard({ c }: { c: ChildCharts }) {
  return (
    <>
      <MarksCard title={r.gradesTitle} points={c.grades} />
      {c.activity.length > 0 && <MarksCard title={r.activityTitle} points={c.activity} />}
    </>
  );
}

/** Testlar — faqat test boʻlsa: oxirgi 5 tasi roʻyxatda, ≥ 3 boʻlsa grafik. */
export function TestsCard({ c }: { c: ChildCharts }) {
  if (c.tests.length === 0) return null;
  return (
    <Card>
      <Title>{r.testsChart}</Title>
      <ul className="flex flex-col">
        {[...c.tests]
          .reverse()
          .slice(0, 5)
          .map((x, i) => (
            <li
              key={`${x.label}-${i}`}
              className="flex items-baseline justify-between gap-3 border-b border-border py-2 last:border-0"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-lg text-text">{x.detail ?? x.label}</span>
                <span className="text-sm text-text-muted">{x.label}</span>
              </span>
              <b className="text-lg tabular-nums text-text">{x.value}%</b>
            </li>
          ))}
      </ul>
      {c.tests.length >= CHART_MIN && (
        <ProgressChart
          points={c.tests}
          max={100}
          unit="%"
          emptyLabel={r.chartEmpty}
          summary={r.testsChart}
        />
      )}
    </Card>
  );
}
