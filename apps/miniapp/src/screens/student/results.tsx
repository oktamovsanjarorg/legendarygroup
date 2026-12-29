import type { StudentProgressResponse, TestResultItem } from '@lg/contracts';
import { formatDate, miniappMessages as t } from '@lg/i18n';
import { type ChartPoint, ListItem, Section } from '@lg/ui-tg';
import { childCharts, type ChildCharts } from '../../data/child-charts.js';
import { OralCard } from '../guardian/oral-card.js';
import { AttendanceCard, GradesCard, TestsCard } from '../guardian/results-cards.js';

interface Props {
  tests: readonly TestResultItem[];
  progress: StudentProgressResponse | null;
  /** T-214: o'z hisoboti — PDF/Excel (41-band: sahifadan olingan, ekran qoladi). */
  onReport?: () => void;
  /** T-275: onlayn testlar (41-band: endi pastki menyuda «Testlar»). */
  onTests?: () => void;
}

const sp = t.studentPanel;

/** Progress yoʻq boʻlsa — eski `/tests/student` natijalari (qogʻoz testlar). */
function fallbackTests(tests: readonly TestResultItem[]): ChartPoint[] {
  return [...tests]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-6)
    .map((x) => ({
      label: formatDate(new Date(x.createdAt), { withYear: false }),
      detail: sp.testFallback,
      value: x.percentage,
    }));
}

/** 41-band: progress → darsma-dars davomat, baholar, testlar (ota-ona sahifasi bilan bir xil). */
export function studentCharts(
  progress: StudentProgressResponse | null,
  tests: readonly TestResultItem[],
): ChildCharts {
  const grades = (progress?.gradesTrend ?? []).map((g) => ({
    id: g.lessonId,
    date: g.date.slice(0, 10),
    kind: g.kind === 'activity' ? ('activity' as const) : ('homework' as const),
    value: g.value,
  }));
  const c = childCharts(progress, grades);
  return c.tests.length > 0 ? c : { ...c, tests: fallbackTests(tests) };
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-2xl bg-bg p-3">
      <span className="text-sm text-text-muted">{label}</span>
      <span className="text-2xl font-bold tabular-nums text-text">{value}</span>
    </div>
  );
}

const avg = (xs: readonly ChartPoint[]) =>
  xs.length > 0 ? Math.round(xs.reduce((a, x) => a + x.value, 0) / xs.length) : null;

/** Test foizi bir xona aniqlikda — roʻyxatdagi va natija ekranidagi bilan bir xil (BR-41). */
const testAvg = (xs: readonly ChartPoint[]) =>
  xs.length > 0 ? Math.round((xs.reduce((a, x) => a + x.value, 0) / xs.length) * 10) / 10 : null;

/** 3–4 aniq raqam: oʻrni, davomat, uy vazifasi, testlar (maʼlumot boʻlmasa — «—»). */
function Numbers({ c, progress }: { c: ChildCharts; progress: StudentProgressResponse | null }) {
  const pct = (n: number | null) => (n === null ? '—' : `${n}%`);
  const rank = progress?.rank;
  const total = progress?.totalStudents;
  const tests = testAvg(c.tests);
  return (
    <div className="grid grid-cols-2 gap-2">
      <Tile
        label={sp.tileRank}
        value={
          rank && total
            ? sp.rankShort.replace('{rank}', String(rank)).replace('{total}', String(total))
            : '—'
        }
      />
      <Tile
        label={sp.tileAttendance}
        value={pct(c.counted > 0 ? Math.round((c.came / c.counted) * 100) : null)}
      />
      <Tile label={sp.tileHomework} value={String(avg(c.grades) ?? '—')} />
      <Tile label={sp.tileTests} value={pct(tests)} />
    </div>
  );
}

/** M-STU-03 Natijalarim (41-band): raqamlar, darsma-dars davomat, baholar, testlar. */
export function StudentResultsView({ tests, progress, onReport, onTests }: Props) {
  const c = studentCharts(progress, tests);
  return (
    <main className="flex flex-col gap-3 p-3 pb-8">
      <h1 className="px-1 text-2xl font-bold text-text">{sp.resultsTitle}</h1>
      <Numbers c={c} progress={progress} />
      <AttendanceCard c={c} />
      <GradesCard c={c} />
      <TestsCard c={c} />
      <OralCard items={c.oral} />
      {(onTests || onReport) && (
        <Section>
          {onTests && <ListItem title={t.onlineTest.entry} chevron onClick={onTests} />}
          {onReport && <ListItem title={t.results.fullReport} chevron onClick={onReport} />}
        </Section>
      )}
    </main>
  );
}
