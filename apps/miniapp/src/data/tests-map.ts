import {
  type ImportPreviewResponse,
  type TestResultItem,
  type TestScoreSheet,
} from '@lg/contracts';
import { formatYmd, miniappMessages as t } from '@lg/i18n';
import type { ImportNotes } from '../screens/teacher/import-review.js';
import type { ScoreStudent } from '../screens/teacher/test-scores.js';

export const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5 MB (A-5)

/** Boʻlim ostidagi izohlar; `testDate` — test sanasi (`YYYY-MM-DD`). */
export function importNotes(p: ImportPreviewResponse, testDate: string): ImportNotes {
  const x = t.testImport;
  const fileDate = p.exam?.date;
  return {
    errors: p.mostlyGroup ? x.mostlyGroup.replace('{group}', p.mostlyGroup) : undefined,
    matched:
      fileDate && fileDate !== testDate
        ? x.dateDiffers
            .replace('{file}', formatYmd(fileDate))
            .replace('{test}', formatYmd(testDate))
        : undefined,
  };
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
