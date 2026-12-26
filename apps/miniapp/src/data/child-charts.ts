import type { OralResultItem, StudentProgressResponse } from '@lg/contracts';
import { formatDate } from '@lg/i18n';
import type { ChartPoint } from '@lg/ui-tg';
import type { GuardianGradesHistory } from './results-map.js';
import { atTashkent, weekDates } from './time.js';

/** Bitta dars: sana, davomat holati va shu darsdagi baholar (uy vazifasi, faollik). */
export interface LessonMark {
  date: string;
  status: string;
  grade: number | null;
  activity: number | null;
}

/**
 * 42-band (Sanjar 11:36Z: «hech balo yoʻq»): prod'da maʼlumot hali kam — ~9 dars, 0–1 baho,
 * test yoʻq. Shuning uchun asosiysi — darsma-dars qator va aniq sonlar; grafik ≥ 3 nuqtada.
 */
export interface ChildCharts {
  /** Oxirgi 12 dars (eskidan yangiga). */
  lessons: LessonMark[];
  /** Kelgan (keldi + kech) / hisoblangan (sababli emas) darslar. */
  came: number;
  counted: number;
  /** Oxirida ketma-ket sababsiz kelmagan darslar soni. */
  missedInRow: number;
  /** Haftalik davomat, %. */
  attendance: ChartPoint[];
  /** Har bir uy vazifasi bahosi (eskidan yangiga). */
  grades: ChartPoint[];
  /** Faollik baholari — uy vazifasiga qoʻshilmaydi (eskidan yangiga). */
  activity: ChartPoint[];
  /** Testlar, % — oxirgi 6 ta, `detail` — test nomi. */
  tests: ChartPoint[];
  /** T-319 savol-javob natijalari (yangi → eski). */
  oral?: readonly OralResultItem[];
}

const LESSONS = 12;
const TESTS = 6;
const CAME = new Set(['present', 'late']);
const day = (date: string) => formatDate(atTashkent(date, '12:00'), { withYear: false });

export function weeklyAttendance(trend: StudentProgressResponse['attendanceTrend']): ChartPoint[] {
  const byWeek = new Map<string, { came: number; all: number }>();
  for (const p of trend) {
    if (p.status === 'excused') continue;
    const monday = weekDates(p.date.slice(0, 10))[0] ?? p.date;
    const w = byWeek.get(monday) ?? { came: 0, all: 0 };
    byWeek.set(monday, { came: w.came + (CAME.has(p.status) ? 1 : 0), all: w.all + 1 });
  }
  return [...byWeek.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([monday, w]) => ({
      label: day(monday),
      detail: `${day(monday)} haftasi · ${w.came}/${w.all}`,
      value: Math.round((w.came / w.all) * 100),
    }));
}

export function testPoints(results: StudentProgressResponse['testResults']): ChartPoint[] {
  return [...results]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-TESTS)
    .map((r) => ({ label: day(r.date), detail: r.title, value: Math.round(r.percent) }));
}

type Grades = GuardianGradesHistory['grades'];

const byDay = (grades: Grades, kind: Grades[number]['kind']) =>
  new Map(grades.filter((g) => g.kind === kind).map((g) => [g.date.slice(0, 10), g.value]));

const gradePoints = (grades: Grades, kind: Grades[number]['kind']): ChartPoint[] =>
  grades
    .filter((g) => g.kind === kind)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((g) => ({ label: day(g.date.slice(0, 10)), value: g.value }));

function lessonMarks(
  trend: StudentProgressResponse['attendanceTrend'],
  grades: Grades,
): LessonMark[] {
  const homework = byDay(grades, 'homework');
  const activity = byDay(grades, 'activity');
  return [...trend]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({
      date: p.date.slice(0, 10),
      status: p.status,
      grade: homework.get(p.date.slice(0, 10)) ?? null,
      activity: activity.get(p.date.slice(0, 10)) ?? null,
    }));
}

export function childCharts(
  p: StudentProgressResponse | null,
  grades: GuardianGradesHistory['grades'] = [],
): ChildCharts {
  const trend = p?.attendanceTrend ?? [];
  const all = lessonMarks(trend, grades);
  const counted = all.filter((l) => l.status !== 'excused');
  let missedInRow = 0;
  for (const l of [...counted].reverse()) {
    if (l.status !== 'absent') break;
    missedInRow += 1;
  }
  return {
    lessons: all.slice(-LESSONS),
    came: counted.filter((l) => CAME.has(l.status)).length,
    counted: counted.length,
    missedInRow,
    attendance: weeklyAttendance(trend),
    grades: gradePoints(grades, 'homework'),
    activity: gradePoints(grades, 'activity'),
    tests: testPoints(p?.testResults ?? []),
    oral: p?.oralResults ?? [],
  };
}

/** Baho shkalasi: 0–100 ball yoki 1–5 baho (eski yozuvlar). */
export const gradeMax = (points: readonly ChartPoint[]): number =>
  points.some((x) => x.value > 5) ? 100 : 5;

/** Grafik faqat yetarli nuqta boʻlsa maʼnoli (1–2 nuqta — «hech narsa yoʻq»dek koʻrinadi). */
export const CHART_MIN = 3;
