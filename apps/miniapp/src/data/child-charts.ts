import type { StudentProgressResponse } from '@lg/contracts';
import { formatDate, formatPeriod } from '@lg/i18n';
import type { ChartPoint } from '@lg/ui-tg';
import { atTashkent } from './time.js';

/** 42-band: ota-ona «Natijalar» grafiklari (bosilganda qiymat koʻrinadi). */
export interface ChildCharts {
  /** Oylik davomat, % — oxirgi 4 oy (sababli kelmaganlar hisobga olinmaydi). */
  attendance: ChartPoint[];
  /** Test natijalari, % — oxirgi 6 ta, `detail` — test nomi. */
  tests: ChartPoint[];
}

const MONTHS = 4;
const TESTS = 6;
const CAME = new Set(['present', 'late']);

export function monthlyAttendance(trend: StudentProgressResponse['attendanceTrend']): ChartPoint[] {
  const byMonth = new Map<string, { came: number; all: number }>();
  for (const p of trend) {
    if (p.status === 'excused') continue;
    const month = p.date.slice(0, 7);
    const m = byMonth.get(month) ?? { came: 0, all: 0 };
    byMonth.set(month, { came: m.came + (CAME.has(p.status) ? 1 : 0), all: m.all + 1 });
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MONTHS)
    .map(([month, m]) => {
      const name = formatPeriod(month);
      return {
        label: name.split(',')[0] ?? name,
        detail: name,
        value: Math.round((m.came / m.all) * 100),
      };
    });
}

export function testPoints(results: StudentProgressResponse['testResults']): ChartPoint[] {
  return [...results]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-TESTS)
    .map((r) => ({
      label: formatDate(atTashkent(r.date, '12:00')),
      detail: r.title,
      value: Math.round(r.percent),
    }));
}

export function childCharts(p: StudentProgressResponse | null): ChildCharts {
  return {
    attendance: monthlyAttendance(p?.attendanceTrend ?? []),
    tests: testPoints(p?.testResults ?? []),
  };
}

/** Baho shkalasi: 0–100 ball yoki 1–5 baho (eski yozuvlar). */
export const gradeMax = (points: readonly ChartPoint[]): number =>
  points.some((p) => p.value > 5) ? 100 : 5;
