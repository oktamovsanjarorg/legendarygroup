import type { LessonDto, OralResultItem, StudentProgressResponse } from '@lg/contracts';
import { formatDate, miniappMessages as t, monthName } from '@lg/i18n';
import type { ChartPoint } from '@lg/ui-tg';
import type { GuardianGradesHistory } from './results-map.js';
import { atTashkent, weekDates } from './time.js';

/** Bitta dars: sana, davomat holati va shu darsdagi baholar (uy vazifasi, faollik). */
export interface LessonMark {
  /** Dars IDʼsi. */
  id: string;
  date: string;
  /** Davomat holati; `none` — dars bor, belgi hali yoʻq. */
  status: string;
  grade: number | null;
  activity: number | null;
}

/** Grafik nuqtasi: sanasi bilan (oʻqdagi qisqa yozuv `axisPoints`da). */
export interface DayPoint extends ChartPoint {
  date: string;
}

/** Bir oydagi darslar belgisi: `2026-12`. */
export interface MonthMarks {
  month: string;
  days: LessonMark[];
}

/**
 * 42-band (Sanjar 11:36Z: «hech balo yoʻq»): prod'da maʼlumot hali kam — ~9 dars, 0–1 baho,
 * test yoʻq. Shuning uchun asosiysi — darsma-dars qator va aniq sonlar; grafik ≥ 3 nuqtada.
 */
export interface ChildCharts {
  /** Hamma darslar (eskidan yangiga). */
  lessons: LessonMark[];
  /** Kelgan (keldi + kech) / hisoblangan (sababli emas) darslar. */
  came: number;
  counted: number;
  /** Oxirida ketma-ket sababsiz kelmagan darslar soni. */
  missedInRow: number;
  /** Haftalik davomat, %. */
  attendance: DayPoint[];
  /** Har bir uy vazifasi bahosi (eskidan yangiga). */
  grades: DayPoint[];
  /** Faollik baholari — uy vazifasiga qoʻshilmaydi (eskidan yangiga). */
  activity: DayPoint[];
  /** Testlar, % — oxirgi 6 ta, `detail` — test nomi. */
  tests: DayPoint[];
  /** Hamma testlar soni (`tests`da — oxirgi 6 tasi). */
  testCount: number;
  /** T-319 savol-javob natijalari (yangi → eski). */
  oral?: readonly OralResultItem[];
}

const TESTS = 6;
const CAME = new Set(['present', 'late']);
const day = (date: string) => formatDate(atTashkent(date, '12:00'), { withYear: false });

export function weeklyAttendance(trend: StudentProgressResponse['attendanceTrend']): DayPoint[] {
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
      date: monday,
      label: day(monday),
      detail: t.results.week
        .replace('{date}', day(monday))
        .replace('{came}', String(w.came))
        .replace('{all}', String(w.all)),
      value: Math.round((w.came / w.all) * 100),
    }));
}

export function testPoints(results: StudentProgressResponse['testResults']): DayPoint[] {
  return [...results]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-TESTS)
    .map((r) => ({ date: r.date, label: day(r.date), detail: r.title, value: r.percent }));
}

type Grades = GuardianGradesHistory['grades'];

const byDay = (grades: Grades, kind: Grades[number]['kind']) =>
  new Map(grades.filter((g) => g.kind === kind).map((g) => [g.date.slice(0, 10), g.value]));

const gradePoints = (grades: Grades, kind: Grades[number]['kind']): DayPoint[] =>
  grades
    .filter((g) => g.kind === kind)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((g) => ({ date: g.date.slice(0, 10), label: day(g.date.slice(0, 10)), value: g.value }));

function lessonMarks(
  trend: StudentProgressResponse['attendanceTrend'],
  grades: Grades,
): LessonMark[] {
  const homework = byDay(grades, 'homework');
  const activity = byDay(grades, 'activity');
  return [...trend]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => ({
      id: p.lessonId,
      date: p.date.slice(0, 10),
      status: p.status,
      grade: homework.get(p.date.slice(0, 10)) ?? null,
      activity: activity.get(p.date.slice(0, 10)) ?? null,
    }));
}

/** Oxirida ketma-ket kelmagan darslar. */
function missedAtEnd(counted: readonly LessonMark[]): number {
  const lastCame = counted.map((l) => l.status !== 'absent').lastIndexOf(true);
  return counted.length - 1 - lastCame;
}

export function childCharts(
  p: StudentProgressResponse | null,
  grades: GuardianGradesHistory['grades'] = [],
): ChildCharts {
  const trend = p?.attendanceTrend ?? [];
  const all = lessonMarks(trend, grades);
  const counted = all.filter((l) => l.status !== 'excused');
  const tests = p?.testResults ?? [];
  return {
    lessons: all,
    came: counted.filter((l) => CAME.has(l.status)).length,
    counted: counted.length,
    missedInRow: missedAtEnd(counted),
    attendance: weeklyAttendance(trend),
    grades: gradePoints(grades, 'homework'),
    activity: gradePoints(grades, 'activity'),
    tests: testPoints(tests),
    testCount: tests.length,
    oral: p?.oralResults ?? [],
  };
}

/**
 * Shu oy darslari belgisi bilan; bugungacha boʻlib, davomati hali olinmagan dars — `none`. Bu oy hali
 * dars boʻlmagan boʻlsa, oxirgi dars boʻlgan oy. `groupId` — belgilar olingan guruh.
 */
export function monthMarks(
  marks: readonly LessonMark[],
  lessons: readonly LessonDto[],
  today: string,
  groupId?: string,
): MonthMarks | null {
  const known = new Set(marks.map((m) => m.id));
  const unmarked = lessons
    .filter((l) => l.status !== 'cancelled' && l.date <= today && !known.has(l.id))
    .filter((l) => groupId === undefined || l.group.id === groupId)
    .map((l): LessonMark => ({
      id: l.id,
      date: l.date,
      status: 'none',
      grade: null,
      activity: null,
    }));
  const all = [...marks, ...unmarked].sort((a, b) => a.date.localeCompare(b.date));
  const month = all.at(-1)?.date.slice(0, 7);
  return month ? { month, days: all.filter((m) => m.date.startsWith(month)) } : null;
}

const AXIS_POINTS = 8;

/**
 * Grafikdagi oxirgi 8 nuqta. Sanalar ustma-ust tushmasin: oy nomi faqat birinchisida va oy
 * almashganda («7-dek»), qolganida — kuni; toʻliq sana va test nomi nuqta bosilganda.
 */
export function axisPoints(points: readonly DayPoint[]): ChartPoint[] {
  const shown = points.slice(-AXIS_POINTS);
  return shown.map((p, i) => {
    const dayNo = String(Number(p.date.slice(8, 10)));
    const sameMonth = shown[i - 1]?.date.slice(0, 7) === p.date.slice(0, 7);
    return {
      label: sameMonth ? dayNo : `${dayNo}-${monthName(p.date).slice(0, 3)}`,
      detail: p.detail ?? p.label,
      value: p.value,
    };
  });
}

const mean = (points: readonly ChartPoint[]) =>
  points.length > 0 ? points.reduce((a, x) => a + x.value, 0) / points.length : null;

/** Baholar oʻrtachasi — butun son; baho yoʻq yoki oʻrtacha 0 — `null` («—»). */
export const gradeAverage = (points: readonly ChartPoint[]): number | null => {
  const v = mean(points);
  return v === null ? null : Math.round(v) || null;
};

/** Test foizi bir xona aniqlikda — roʻyxatdagi va natija ekranidagi bilan bir xil (BR-41). */
export const testAverage = (points: readonly ChartPoint[]): number | null => {
  const v = mean(points);
  return v === null ? null : Math.round(v * 10) / 10;
};

/** Davomat, %: sababli darslar hisobga kirmaydi. */
export const cameRate = (c: Pick<ChildCharts, 'came' | 'counted'>): number | null =>
  c.counted > 0 ? Math.round((c.came / c.counted) * 100) : null;

/** Baho shkalasi: 0–100 ball yoki 1–5 baho (eski yozuvlar). */
export const gradeMax = (points: readonly ChartPoint[]): number =>
  points.some((x) => x.value > 5) ? 100 : 5;

/** Grafik faqat yetarli nuqta boʻlsa maʼnoli (1–2 nuqta — «hech narsa yoʻq»dek koʻrinadi). */
export const CHART_MIN = 3;
