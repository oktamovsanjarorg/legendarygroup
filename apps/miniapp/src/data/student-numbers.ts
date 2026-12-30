import type { LessonDto, StudentProgressResponse, TestResultItem } from '@lg/contracts';
import { formatDate, miniappMessages as t } from '@lg/i18n';
import {
  cameRate,
  childCharts,
  type ChildCharts,
  type DayPoint,
  gradeAverage,
  monthMarks,
  type MonthMarks,
  testAverage,
} from './child-charts.js';

/** Progress yoʻq boʻlsa — eski `/tests/student` natijalari (qogʻoz testlar). */
function fallbackTests(tests: readonly TestResultItem[]): DayPoint[] {
  return [...tests]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(-6)
    .map((x) => ({
      date: x.createdAt.slice(0, 10),
      label: formatDate(new Date(x.createdAt), { withYear: false }),
      detail: t.studentPanel.testFallback,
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
  if (c.tests.length > 0) return c;
  return { ...c, tests: fallbackTests(tests), testCount: tests.length };
}

export interface StudentStats {
  charts: ChildCharts;
  /** Guruhdagi oʻrni; hali yoʻq — `null`. */
  rank: { place: number; of: number } | null;
  attendance: number | null;
  homework: number | null;
  tests: number | null;
  month: MonthMarks | null;
}

/** Oʻquvchining hamma sonlari — «Bugun» va «Natijalarim»da bitta joydan. */
export function studentStats(
  d: {
    progress: StudentProgressResponse | null;
    tests: readonly TestResultItem[];
    /** Shu oy darslari — `month` uchun; kerak boʻlmasa berilmaydi. */
    lessons?: readonly LessonDto[] | undefined;
  },
  today: string,
): StudentStats {
  const charts = studentCharts(d.progress, d.tests);
  const { rank, totalStudents } = d.progress ?? {};
  return {
    charts,
    rank: rank && totalStudents ? { place: rank, of: totalStudents } : null,
    attendance: cameRate(charts),
    homework: gradeAverage(charts.grades),
    tests: testAverage(charts.tests),
    month: monthMarks(charts.lessons, d.lessons ?? [], today, d.progress?.groupId),
  };
}
