import {
  type ExcelImportConfirmRequest,
  type ImportPreviewResponse,
  parseScoreText,
  type SuggestedStudentImportRow,
  type TestResultItem,
  type TestScoreSheet,
  type UnmatchedStudentImportRow,
} from '@lg/contracts';
import { formatYmd, importProblemText, miniappMessages as t, scoreText } from '@lg/i18n';
import type { ImportNotes, ImportRow } from '../screens/teacher/import-review.js';
import type { ScoreStudent } from '../screens/teacher/test-scores.js';

export const MAX_EXCEL_BYTES = 5 * 1024 * 1024; // 5 MB (A-5)

/** «5-qator»; bir nechta varaq birga oʻqilgan boʻlsa — «2-guruh, 5-qator». */
const placeText = (u: UnmatchedStudentImportRow): string => {
  const row = t.testImport.row.replace('{n}', String(u.sheetRow ?? u.rowNumber));
  return u.sheet ? `${u.sheet}, ${row}` : row;
};

/** Sababi va (bor boʻlsa) fayldagi balli: natija yoʻqolib qolmasin. */
function problemText(u: UnmatchedStudentImportRow): string {
  const score = parseScoreText(u.value ?? '');
  const ball = score === null ? null : t.testImport.scoreOf.replace('{n}', scoreText(score));
  return [importProblemText(u), ball].filter(Boolean).join(' · ');
}

function suggestionText(s: SuggestedStudentImportRow): string {
  const x = t.testImport;
  const text =
    s.why === 'code'
      ? x.suggestionCode
      : s.why !== 'group'
        ? x.suggestion
        : s.groupName
          ? x.suggestionGroup
          : x.suggestionDay;
  return text.replace('{name}', s.suggestedStudentName).replace('{group}', s.groupName ?? '');
}

/** Boʻlim ostidagi izohlar; `testDate` — test sanasi (`YYYY-MM-DD`). */
export function importNotes(p: ImportPreviewResponse, testDate: string): ImportNotes {
  const x = t.testImport;
  const fileDate = p.exam?.date;
  return {
    errors: p.mostlyGroup
      ? x.mostlyGroup.replace('{group}', p.mostlyGroup)
      : p.unmatched.some((u) => u.reason === 'ARCHIVED')
        ? x.archivedHint
        : undefined,
    matched:
      fileDate && fileDate !== testDate
        ? x.dateDiffers
            .replace('{file}', formatYmd(fileDate))
            .replace('{test}', formatYmd(testDate))
        : undefined,
  };
}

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
    suggestion: suggestionText(s),
    score: s.score,
    decision: decisions?.get(s.rowNumber),
  }));

  const errors = p.unmatched.map((u): ImportRow => {
    const at = { row: u.rowNumber, raw: u.rawIdentifier, place: placeText(u) };
    return u.reason === 'INVALID_SCORE'
      ? { ...at, kind: 'bad_score', value: u.value ?? '—' }
      : { ...at, kind: 'not_found', why: problemText(u) };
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
        ...(s.why === 'group' ? { addToTest: true } : {}),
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
