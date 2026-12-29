/**
 * T-541 (BR-53): milliy sertifikat baholashining umumiy qismi — hamma fanda bir xil (`rasch-subjects.ts` — fanga
 * xos qiymatlar). Pul emas — float ruxsat.
 */

/** Test qismi bali shundan oshmaydi. */
export const RASCH_MAX_SCORE = 75;

/** Shuncha topshiruvchidan boshlab savol qiyinligi hisobga olinadi; undan kamida ball — «dastlabki». */
export const RASCH_MIN_SAMPLE = 30;

/** Daraja chegaralari: A+ ≥ 70, A ≥ 65, B+ ≥ 60, B ≥ 55, C+ ≥ 50, C ≥ 46. */
export const RASCH_LEVEL_CUTS = [
  ['A+', 70],
  ['A', 65],
  ['B+', 60],
  ['B', 55],
  ['C+', 50],
  ['C', 46],
] as const;

export type RaschLevelName = (typeof RASCH_LEVEL_CUTS)[number][0];

export function levelOf(score: number): RaschLevelName | null {
  return RASCH_LEVEL_CUTS.find(([, min]) => score >= min)?.[0] ?? null;
}
