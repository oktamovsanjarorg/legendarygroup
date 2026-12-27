import { ApiError, errorText } from '@lg/ui-core';

/** Server xatosi: KEY_INVALID — har savol bo'yicha matnlar; boshqasi — umumiy matn. */
export const errorLines = (e: unknown): string[] => {
  if (!e) return [];
  if (e instanceof ApiError && Array.isArray(e.details)) return e.details.map(String);
  return [errorText(e)];
};
