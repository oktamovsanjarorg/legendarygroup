import type {
  ImportFileIdentity,
  ImportPreviewResponse,
  MatchedStudentImportRow,
  UnmatchedStudentImportRow,
} from '@lg/contracts';
import { nameKey } from '@lg/domain';

/** `memoryKey` → oʻquvchi → shu javob yozilgan qatorlar ID'lari (bir nechta ustoz doirasida boʻlishi mumkin). */
export type Remembered = ReadonlyMap<string, ReadonlyMap<string, readonly string[]>>;

/** Ism VA kod birga: ikkalasidan biri oʻzgarsa — yana soʻraladi. `0` — faylda kod yoʻq. */
export const memoryParts = (file: ImportFileIdentity) => ({
  nameKey: nameKey(file.name).sorted,
  fileCode: file.code ?? 0,
});

export const memoryKey = (name: string, code: number): string => `${code}|${name}`;

export const fileIdentity = (r: { name: string; code: number | null }): ImportFileIdentity => ({
  name: r.name.slice(0, 200),
  code: r.code,
});

/**
 * BR-35 (T-588): avval «Ha, shu bola» deyilgan juftlik qayta soʻralmaydi. Faqat tizim hozir ham oʻsha oʻquvchini
 * taklif qilsa va unga faylda boshqa qator toʻgʻri kelmasa; arxivdagi oʻquvchi taklif qilinmaydi ham.
 */
export function applyRemembered(
  p: ImportPreviewResponse,
  remembered: Remembered,
  students: readonly { id: string; code: number }[],
): ImportPreviewResponse {
  const rows = [
    ...p.matched.map((m) => m.studentId),
    ...p.suggested.map((s) => s.suggestedStudentId),
  ];
  const alone = (id: string) => rows.filter((x) => x === id).length === 1;
  const matched = [...p.matched];
  const unmatched = p.unmatched.filter((u) => {
    const found = recallChoice(u, remembered, students);
    if (found) matched.push(found);
    return !found;
  });
  const suggested = p.suggested.filter((s) => {
    if (!s.file) return true;
    const { nameKey: name, fileCode } = memoryParts(s.file);
    const ids = remembered.get(memoryKey(name, fileCode))?.get(s.suggestedStudentId);
    const student = students.find((x) => x.id === s.suggestedStudentId);
    if (!name || !ids || !student || !alone(student.id)) return true;
    const why = s.why ?? 'name';
    matched.push({
      rowNumber: s.rowNumber,
      ...(s.sheet ? { sheet: s.sheet, sheetRow: s.sheetRow } : {}),
      studentId: student.id,
      studentName: s.suggestedStudentName,
      studentCode: student.code,
      matchType: 'fuzzy',
      score: s.score,
      sectionScores: s.sectionScores,
      remembered: {
        ids: [...ids],
        rawIdentifier: s.rawIdentifier,
        file: s.file,
        why,
      },
    });
    return false;
  });
  matched.sort((a, b) => a.rowNumber - b.rowNumber);
  return { ...p, matched, suggested, unmatched };
}

/** Bir xil ismlilardan avval tanlangani — yana soʻralmaydi. */
function recallChoice(
  u: UnmatchedStudentImportRow,
  remembered: Remembered,
  students: readonly { id: string; code: number }[],
): MatchedStudentImportRow | null {
  if (!u.candidates || !u.file) return null;
  const { nameKey: name, fileCode } = memoryParts(u.file);
  const known = remembered.get(memoryKey(name, fileCode));
  const [one, ...more] = u.candidates.filter((c) => known?.has(c.studentId));
  const student = students.find((x) => x.id === one?.studentId);
  if (!one || more.length > 0 || !student) return null;
  return {
    rowNumber: u.rowNumber,
    ...(u.sheet ? { sheet: u.sheet, sheetRow: u.sheetRow } : {}),
    studentId: one.studentId,
    studentName: one.studentName,
    studentCode: student.code,
    matchType: 'fuzzy',
    score: u.score ?? 0,
    sectionScores: u.sectionScores ?? [],
    remembered: {
      ids: [...(known?.get(one.studentId) ?? [])],
      rawIdentifier: u.rawIdentifier,
      file: u.file,
      why: 'name',
    },
  };
}
