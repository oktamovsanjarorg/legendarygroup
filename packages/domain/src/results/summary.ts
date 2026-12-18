import {
  ATTENTION_RULES,
  type AttendanceStatus,
  type AttentionReason,
  type GradeScale,
  type ResultsSummary,
} from '@lg/contracts';

/** Bir xonali foiz; maxraj 0 — `null` (ma'lumot yo'q, «0%» emas). */
export function pct(part: number, whole: number): number | null {
  if (whole <= 0) return null;
  return Math.round((part / whole) * 1000) / 10;
}

export const round1 = (n: number): number => Math.round(n * 10) / 10;

export const scaleMax = (scale: GradeScale): number => (scale === '0_5' ? 5 : 100);

const mean = (xs: readonly number[]): number | null =>
  xs.length === 0 ? null : round1(xs.reduce((a, b) => a + b, 0) / xs.length);

/** Bitta o'quvchi — bitta guruh: xom yozuvlardan xulosa uchun yig'ilgan qiymatlar. */
export interface SummaryInput {
  scale: GradeScale;
  lessons: number;
  statuses: readonly AttendanceStatus[];
  homework: readonly number[];
  homeworkMissing: number;
  activity: readonly number[];
  /** Davrdagi testlar: natija foizi yoki `null` (yozmagan). */
  tests: readonly (number | null)[];
  /** T-319: savol-javob belgilari (qatnashmagan — kirmaydi). */
  oral?: readonly boolean[];
}

const count = (xs: readonly AttendanceStatus[], s: AttendanceStatus) =>
  xs.filter((x) => x === s).length;

export function summarize(i: SummaryInput): ResultsSummary {
  const max = scaleMax(i.scale);
  const present = count(i.statuses, 'present');
  const late = count(i.statuses, 'late');
  const hwAvg = mean(i.homework);
  const actAvg = mean(i.activity);
  const done = i.tests.filter((x): x is number => x !== null);
  return {
    lessons: i.lessons,
    marked: i.statuses.length,
    present,
    late,
    absent: count(i.statuses, 'absent'),
    excused: count(i.statuses, 'excused'),
    // Mavjud hisobotlar bilan bir xil (W-12, MS-29): kelgan + kechikkan / belgilangan.
    attendancePct: pct(present + late, i.statuses.length),
    homework: {
      avg: hwAvg,
      pct: hwAvg === null ? null : pct(hwAvg, max),
      count: i.homework.length,
      missing: i.homeworkMissing,
    },
    activity: {
      avg: actAvg,
      pct: actAvg === null ? null : pct(actAvg, max),
      count: i.activity.length,
    },
    tests: { avgPct: mean(done), count: done.length, missed: i.tests.length - done.length },
    oral: { passed: (i.oral ?? []).filter(Boolean).length, total: (i.oral ?? []).length },
  };
}

/** Vaznli o'rtacha: `[foiz, soni]` juftlari; hech narsa yo'q — `null`. */
export function weighted(parts: readonly (readonly [number | null, number])[]): number | null {
  let sum = 0;
  let n = 0;
  for (const [v, w] of parts) {
    if (v === null || w <= 0) continue;
    sum += v * w;
    n += w;
  }
  return n === 0 ? null : round1(sum / n);
}

/**
 * Bir nechta guruh xulosasi → jami. Shkalalar har xil bo'lishi mumkin: o'rtacha baho (`avg`)
 * faqat foizda ma'noli, shuning uchun jami `avg` — `null`, `pct` — vaznli.
 */
export function mergeSummaries(list: readonly ResultsSummary[]): ResultsSummary {
  const sum = (f: (s: ResultsSummary) => number) => list.reduce((a, s) => a + f(s), 0);
  const present = sum((s) => s.present);
  const late = sum((s) => s.late);
  const marked = sum((s) => s.marked);
  const sameScale = list.length === 1;
  const one = list[0];
  return {
    lessons: sum((s) => s.lessons),
    marked,
    present,
    late,
    absent: sum((s) => s.absent),
    excused: sum((s) => s.excused),
    attendancePct: pct(present + late, marked),
    homework: {
      avg: sameScale && one ? one.homework.avg : null,
      pct: weighted(list.map((s) => [s.homework.pct, s.homework.count])),
      count: sum((s) => s.homework.count),
      missing: sum((s) => s.homework.missing),
    },
    activity: {
      avg: sameScale && one ? one.activity.avg : null,
      pct: weighted(list.map((s) => [s.activity.pct, s.activity.count])),
      count: sum((s) => s.activity.count),
    },
    tests: {
      avgPct: weighted(list.map((s) => [s.tests.avgPct, s.tests.count])),
      count: sum((s) => s.tests.count),
      missed: sum((s) => s.tests.missed),
    },
    oral: { passed: sum((s) => s.oral.passed), total: sum((s) => s.oral.total) },
  };
}

/** Nega e'tibor kerak (T-211, `ATTENTION_RULES`); bo'sh — hammasi joyida. */
export function attentionReasons(s: ResultsSummary): AttentionReason[] {
  const out: AttentionReason[] = [];
  if (s.attendancePct !== null && s.attendancePct < ATTENTION_RULES.attendancePct)
    out.push('attendance');
  if (s.homework.missing >= ATTENTION_RULES.homeworkMissing) out.push('homework');
  if (s.tests.avgPct !== null && s.tests.avgPct < ATTENTION_RULES.testPct) out.push('tests');
  return out;
}
