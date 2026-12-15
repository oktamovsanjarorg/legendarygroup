import type { StudentProgressResponse } from '@lg/contracts';

/** 42-band: oʻz farzandining guruhdagi oʻrni va qisqa raqamlar (boshqa bolalar koʻrinmaydi). */
export interface ChildStanding {
  rank: number | null;
  total: number | null;
  /** Shu oy davomati, % (`null` — shu oy dars boʻlmagan). */
  attendance: number | null;
  /** Oʻtgan oyga nisbatan: > 0 yaxshi, < 0 past, 0/`null` — koʻrsatilmaydi. */
  attendanceDelta: number | null;
  /** Testlar oʻrtachasi, % (`null` — test yoʻq). */
  tests: number | null;
}

const CAME = new Set(['present', 'late']);

function rate(points: StudentProgressResponse['attendanceTrend']): number | null {
  const counted = points.filter((p) => p.status !== 'excused');
  if (counted.length === 0) return null;
  return Math.round((counted.filter((p) => CAME.has(p.status)).length / counted.length) * 100);
}

const prevMonth = (month: string): string => {
  const [y = 0, m = 1] = month.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

export function childStanding(p: StudentProgressResponse, today: string): ChildStanding {
  const month = today.slice(0, 7);
  const trend = p.attendanceTrend ?? [];
  const now = rate(trend.filter((x) => x.date.startsWith(month)));
  const before = rate(trend.filter((x) => x.date.startsWith(prevMonth(month))));
  return {
    rank: p.rank ?? null,
    total: p.totalStudents ?? null,
    attendance: now,
    attendanceDelta: now !== null && before !== null ? now - before : null,
    tests: (p.testResults ?? []).length > 0 ? Math.round(p.averageTestScorePercent) : null,
  };
}
