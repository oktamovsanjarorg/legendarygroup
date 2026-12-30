import type { BotExcelAsk, UpdateExcelImportRequest } from '@lg/contracts';
import { testExcelMessages as t } from '@lg/i18n';
import { parseExamDate } from '../tests/index.js';

const MAX_SCORE = 1000;

/** Bot soʻragan qiymat matndan: sana, eng yuqori ball yoki kalit. */
export function parseTyped(
  field: BotExcelAsk,
  text: string,
  today: string,
): { patch: UpdateExcelImportRequest } | { error: string } {
  const value = text.trim();
  if (field === 'key') return { patch: { key: value } };
  if (field === 'max') {
    const n = /^\d{1,4}$/.test(value) ? Number(value) : 0;
    return n >= 1 && n <= MAX_SCORE ? { patch: { maxScore: n } } : { error: t.badMax };
  }
  const date = parseExamDate(value, today);
  if (!date) return { error: t.badDate };
  return date > today ? { error: t.futureDate } : { patch: { date } };
}
