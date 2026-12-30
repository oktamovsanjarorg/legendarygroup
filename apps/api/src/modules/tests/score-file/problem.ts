import type { ColumnsError } from './columns.js';

export type ScoreFileError =
  | ColumnsError
  | 'UNREADABLE'
  | 'MANY_SHEETS'
  /** Formulalar natijasi faylda yoʻq — Excelda ochib, qayta saqlash kerak. */
  | 'FORMULAS'
  /** Variantlar bor, kalitlari yoʻq va umumiy ball ham yoʻq. */
  | 'VARIANT_KEYS';

/** Fayldan ball olib boʻlmadi: sababi `code` da, taxmin bilan davom etilmaydi. */
export class ScoreFileProblem extends Error {
  constructor(readonly code: ScoreFileError) {
    super(code);
  }
}
