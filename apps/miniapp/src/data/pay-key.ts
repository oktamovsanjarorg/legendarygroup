import { ApiError } from '@lg/ui-core';

/**
 * Toʻlov kaliti (BR-11) — oʻquvchi boʻyicha, toʻlov oʻtguncha bitta. Oyna yopilib qayta ochilsa
 * yoki boshqa sahifadan ochilsa ham oʻsha kalit: internet uzilganda ikkinchi toʻlov yozilmaydi.
 * Summa, usul yoki kun oʻzgargan boʻlsa — server `IDEMPOTENCY_CONFLICT` beradi, jim yozmaydi.
 */
const keys = new Map<string, string>();

export function payKey(studentId: string): string {
  const key = keys.get(studentId) ?? crypto.randomUUID();
  keys.set(studentId, key);
  return key;
}

/** Qaytarish ham shunday: sahifa qayta ochilsa kalit oʻsha — pul ikki marta qaytmaydi. */
export const refundKeyOf = (studentId: string): string => `refund:${studentId}`;

export const dropPayKey = (studentId: string): void => void keys.delete(studentId);

/** Javob kelmadi (internet, server) — toʻlov yozilgan-yozilmagani nomaʼlum: oʻsha kalit bilan qayta. */
export const isLostAnswer = (error: unknown): boolean =>
  error !== null && (!(error instanceof ApiError) || error.status >= 500);

/** Avvalgi urinish serverga yetib borgan: eski summa bilan yozilgan boʻlishi mumkin. */
export const isKeyConflict = (error: unknown): boolean =>
  error instanceof ApiError && error.code === 'IDEMPOTENCY_CONFLICT';
