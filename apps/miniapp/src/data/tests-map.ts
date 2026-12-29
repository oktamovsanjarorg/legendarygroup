import type {
  ExcelImportConfirmRequest,
  ImportPreviewResponse,
  TestResultItem,
  TestScoreSheet,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { ImportRow } from '../screens/teacher/import-review.js';
import type { ScoreStudent } from '../screens/teacher/test-scores.js';

export const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5 MB (A-5)

/** BR-35: API preview javobini MT-08 ko'rib chiqish qatorlariga o'tkazish. */
export function toImportRows(
  p: ImportPreviewResponse,
  decisions?: ReadonlyMap<number, 'accept' | 'reject'>,
): ImportRow[] {
  const matched: ImportRow[] = p.matched.map((m) => ({
    row: m.rowNumber,
    kind: 'matched',
    name: m.studentName,
    score: m.score,
  }));

  const fuzzy: ImportRow[] = p.suggested.map((s) => ({
    row: s.rowNumber,
    kind: 'fuzzy',
    raw: s.rawIdentifier,
    suggestion: s.suggestedStudentName,
    score: s.score,
    decision: decisions?.get(s.rowNumber),
  }));

  const errors: ImportRow[] = p.unmatched.map((u) => {
    if (u.reason === 'INVALID_SCORE' || u.reason.startsWith('INVALID_SCORE')) {
      return {
        row: u.rowNumber,
        kind: 'bad_score',
        raw: u.rawIdentifier,
        value: '—',
      };
    }
    return {
      row: u.rowNumber,
      kind: 'not_found',
      raw: u.rawIdentifier,
    };
  });

  return [...matched, ...fuzzy, ...errors].sort((a, b) => a.row - b.row);
}

/** Ball varagʻi; roʻyxatda endi yoʻq (arxivlangan) oʻquvchining eski balli ham koʻrinadi. */
export function scoreStudents(
  sheet: TestScoreSheet,
  results: readonly TestResultItem[],
): ScoreStudent[] {
  const known = new Set(sheet.students.map((s) => s.id));
  return [
    ...sheet.students.map(({ fullName, ...s }) => ({ ...s, name: fullName })),
    ...results
      .filter((r) => !known.has(r.studentId))
      .map((r) => ({ id: r.studentId, name: r.studentName ?? '—', locked: true })),
  ];
}

/** Tasdiqlash: mos kelganlar + qabul qilingan noaniq takliflar. */
export function confirmImportBody(
  p: ImportPreviewResponse,
  decisions: ReadonlyMap<number, 'accept' | 'reject'>,
): ExcelImportConfirmRequest {
  const results = [
    ...p.matched.map((m) => ({
      studentId: m.studentId,
      score: m.score,
      sectionScores: m.sectionScores,
    })),
    ...p.suggested
      .filter((s) => decisions.get(s.rowNumber) === 'accept')
      .map((s) => ({
        studentId: s.suggestedStudentId,
        score: s.score,
        sectionScores: s.sectionScores,
      })),
  ];
  return { results };
}

/** Fayl tekshiruvi: ≤ 5 MB va .xlsx. */
export function validateExcelFile(file: File): { ok: true } | { ok: false; error: string } {
  if (!file.name.toLowerCase().endsWith('.xlsx')) {
    return { ok: false, error: t.testImport.fileNotXlsx };
  }
  if (file.size > MAX_EXCEL_BYTES) {
    return { ok: false, error: t.testImport.fileTooLarge };
  }
  return { ok: true };
}

/** Faylni base64 matnga o'tkazish (API `fileBase64`). */
export async function fileBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}
