import type { GradeScale } from '@lg/contracts';

/**
 * BR-33 Bahoni guruh shkalasiga mosligini tekshirish.
 * - 0_5: 0..5
 * - 0_100: 0..100
 */
export function validateGradeValue(scale: GradeScale, value: number): boolean {
  if (value < 0) return false;
  if (scale === '0_5') return value <= 5;
  if (scale === '0_100') return value <= 100;
  return false;
}

/**
 * BR-33 Baho turi guruh sozlamalarida yoqilganligini tekshirish.
 */
export function validateGradeKind(allowedKinds: readonly string[], kind: string): boolean {
  return allowedKinds.includes(kind);
}

const SCALE_MAX: Record<GradeScale, number> = { '0_5': 5, '0_100': 100 };

/**
 * BR-33a Guruh shkalasi o'zgarganda saqlangan baho yangi shkalaga proporsional o'tkaziladi:
 * `round(value × newMax / oldMax)`, yarim — yuqoriga (5 → 100: ×20, aniq; 100 → 5: 87 → 4).
 * Natija hamisha `0..newMax` ichida, tartib saqlanadi (katta baho kichrayib ketmaydi).
 */
export function rescaleGrade(value: number, from: GradeScale, to: GradeScale): number {
  if (from === to) return value;
  const oldMax = SCALE_MAX[from];
  const newMax = SCALE_MAX[to];
  const clamped = Math.min(Math.max(value, 0), oldMax);
  return Math.floor((clamped * newMax * 2 + oldMax) / (oldMax * 2));
}
