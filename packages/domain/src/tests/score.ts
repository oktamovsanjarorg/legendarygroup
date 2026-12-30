import { percentOf } from './online/grade.js';

/**
 * BR-41: ball va maksimum hamma joyda (ustoz, oʻquvchi, ota-ona, bot, fayl) aniq — kasri bilan.
 * `test_results.score` va `tests.max_score` butun (DB); aniq qiymat oʻqishda hisoblanadi, DB oʻzgarmaydi.
 * SQL dagi egizagi — `@lg/db` `testScoreSql` / `testMaxScoreSql`.
 */

const toMilli = (v: number): bigint => BigInt(Math.round(v * 1000));

/** Ball bazaga: `score` — pastga yaxlitlangan butun, `score_milli` — aniq qiymat (ball × 1000). */
export function scoreColumns(score: number): { score: number; scoreMilli: bigint } {
  const scoreMilli = toMilli(score);
  return { score: Number(scoreMilli / 1000n), scoreMilli };
}

/** Ball mingdan birgacha aniq (BR-41): 56.5 — ha, 56.12345 — yoʻq. */
export const isExactScore = (v: number): boolean =>
  Number.isFinite(v) && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-6;

/**
 * `score_milli` faqat `score` bilan mos boʻlsa (butun qismi teng) ishonchli: 2026-12-30 gacha qoʻlda yoki Excel
 * bilan qayta yozilgan ball `score_milli`ni eskisicha qoldirgan — unda `score` olinadi.
 */
export function exactScore(score: number, scoreMilli: bigint | null): number {
  return scoreMilli !== null && Number(scoreMilli / 1000n) === score
    ? Number(scoreMilli) / 1000
    : score;
}

/** Onlayn testda — boʻlimlar ballari yigʻindisi (37.2), aks holda `max_score`. */
export function exactMaxScore(test: {
  maxScore: number;
  mode: string;
  onlineSections: readonly { from: number; to: number; pointsMilli: string }[];
}): number {
  if (test.mode !== 'online') return test.maxScore;
  const milli = test.onlineSections.reduce(
    (a, s) => a + BigInt(s.to - s.from + 1) * BigInt(s.pointsMilli),
    0n,
  );
  return milli > 0n ? Number(milli) / 1000 : test.maxScore;
}

/** Bir xonali foiz — oʻquvchining onlayn natijasi (`gradeAttempt`) bilan aynan bir xil yaxlitlanadi. */
export function scorePercent(score: number, maxScore: number): number {
  return score <= 0 ? 0 : percentOf(toMilli(score), toMilli(maxScore));
}
