import type {
  ImportPreviewResponse,
  MatchedStudentImportRow,
  SuggestedStudentImportRow,
  TestSection,
  TestSectionScore,
  UnmatchedStudentImportRow,
} from '@lg/contracts';
import {
  createStudentMatcher,
  type MatchStudent,
  nameKey,
  type OutsideStudent,
  type RowMatch,
  sameName,
  validateSectionScores,
  validateTestScore,
} from '@lg/domain';
import type { Known } from './score-file/columns.js';
import { parseExamDate } from './score-file/exam.js';
import type { ScoreFile, ScoreRow } from './score-file/read.js';
import { applyRemembered, type Remembered, fileIdentity } from './name-memory.logic.js';

export interface ImportTest {
  date: string;
  maxScore: number;
  sections: TestSection[];
  /** Avval «Ha, shu bola» deyilgan juftliklar (BR-35). */
  remembered?: Remembered;
}

/** Test roʻyxatidagi oʻquvchi: `code` — ekranda koʻrinadigan kodi. */
export type RosterStudent = MatchStudent & { code: number };

type Unmatched = UnmatchedStudentImportRow;
type Suggested = SuggestedStudentImportRow;

/** Fayldagi ustunni aniqlashda roʻyxatga tayanish: hamma koʻrinadigan oʻquvchi boʻyicha. */
export function knownStudents(list: readonly MatchStudent[]): Known {
  const names = new Set<string>();
  const byCode = new Map<number, string[]>();
  for (const s of list) {
    names.add(nameKey(s.fullName).name);
    for (const c of s.codes) byCode.set(c, [...(byCode.get(c) ?? []), s.fullName]);
  }
  const known = (raw: string) => raw !== '' && names.has(nameKey(raw).name);
  return {
    name: known,
    code: (code) => byCode.has(code),
    agrees: (code, name) => {
      const owners = byCode.get(code);
      if (!owners || !known(name)) return null;
      return owners.some((o) => sameName(nameKey(o), nameKey(name)));
    },
  };
}

const place = (r: ScoreRow) => ({
  rowNumber: r.id,
  ...(r.sheet ? { sheet: r.sheet, sheetRow: r.row } : {}),
});
const idText = (r: ScoreRow) => r.name || String(r.code ?? '');

const failed = (r: ScoreRow, reason: string, groupName?: string): Unmatched => ({
  ...place(r),
  rawIdentifier: idText(r),
  reason,
  ...(r.score.text ? { value: r.score.text } : {}),
  ...(groupName ? { groupName } : {}),
});

/** Ball va boʻlim ballari; xato boʻlsa — sababi (BR-34). `byQuestion` — ball savollardan hisoblangan (T-586). */
function scoresOf(r: ScoreRow, test: ImportTest, byQuestion: boolean): TestSectionScore[] | string {
  if (r.score.text === '') return 'NO_SCORE';
  if (r.score.num === null || !validateTestScore(r.score.num, test.maxScore))
    return byQuestion ? 'INVALID_ANSWER' : 'INVALID_SCORE';
  const written = r.sections.filter((s) => s.cell.text !== '');
  const scores = written.flatMap((s) =>
    s.cell.num === null ? [] : [{ sectionName: s.sectionName, score: s.cell.num }],
  );
  const valid =
    scores.length === written.length && validateSectionScores(scores, test.sections).valid;
  return valid ? scores : 'INVALID_SECTION_SCORE';
}

const groupsText = (s: OutsideStudent) => s.groups.join(', ') || undefined;

/** Bitta qator natijasi — qaysi roʻyxatga tushishi. */
function route(out: ImportPreviewResponse, r: ScoreRow, m: RowMatch, sections: TestSectionScore[]) {
  const score = r.score.num ?? 0;
  if (m.type === 'unmatched') return void out.unmatched.push(failed(r, m.reason));
  if (m.type === 'outside' && !m.student.canAdd) {
    const reason = m.student.archived ? 'ARCHIVED' : 'OTHER_GROUP';
    return void out.unmatched.push(failed(r, reason, groupsText(m.student)));
  }
  const s = m.student as RosterStudent;
  if (m.type === 'matched')
    return void out.matched.push({
      ...place(r),
      studentId: s.id,
      studentName: s.fullName,
      studentCode: s.code,
      matchType: m.by,
      score,
      sectionScores: sections,
    });
  out.suggested.push({
    ...place(r),
    rawIdentifier: idText(r),
    score,
    sectionScores: sections,
    suggestedStudentId: s.id,
    suggestedStudentName: s.fullName,
    suggestedStudentCode: s.code,
    file: fileIdentity(r),
    similarity: m.type === 'suggested' ? m.similarity : 1,
    why: m.type === 'suggested' ? m.why : 'group',
    ...(m.type === 'outside' ? { groupName: groupsText(m.student) } : {}),
  });
}

const demote = (s: Suggested | MatchedStudentImportRow, reason: string): Unmatched => ({
  rowNumber: s.rowNumber,
  ...(s.sheet ? { sheet: s.sheet, sheetRow: s.sheetRow } : {}),
  rawIdentifier: 'rawIdentifier' in s ? s.rawIdentifier : s.studentName,
  reason,
  value: String(s.score),
  ...('groupName' in s && s.groupName ? { groupName: s.groupName } : {}),
});

/** Bir oʻquvchiga ikki qator: ball bir xil boʻlsa — bittasi, har xil boʻlsa — hech biri oʻzi yozilmaydi. */
function withoutRepeats(p: ImportPreviewResponse, file: ScoreFile): ImportPreviewResponse {
  const answers = new Map(file.rows.map((r) => [r.id, String(r.answers)]));
  const same = (a: MatchedStudentImportRow, b: MatchedStudentImportRow) =>
    a.score === b.score &&
    JSON.stringify(a.sectionScores) === JSON.stringify(b.sectionScores) &&
    answers.get(a.rowNumber) === answers.get(b.rowNumber);
  const rowsOf = (id: string) => p.matched.filter((m) => m.studentId === id);
  const clash = p.matched.filter((m) => rowsOf(m.studentId).some((x) => !same(x, m)));
  const matched = p.matched.filter((m) => !clash.includes(m) && rowsOf(m.studentId)[0] === m);
  const taken = new Set(p.matched.map((m) => m.studentId));
  const best = (s: Suggested) =>
    p.suggested
      .filter((x) => x.suggestedStudentId === s.suggestedStudentId)
      .reduce((a, b) => (b.similarity > a.similarity ? b : a));
  const suggested = p.suggested.filter((s) => !taken.has(s.suggestedStudentId) && best(s) === s);
  return {
    matched,
    suggested,
    unmatched: [
      ...p.unmatched,
      ...clash.map((m) => demote(m, 'DUPLICATE_STUDENT')),
      ...p.suggested
        .filter((s) => !suggested.includes(s))
        .map((s) => demote(s, s.why === 'group' ? 'DUPLICATE_STUDENT' : 'STUDENT_NOT_FOUND')),
    ],
  };
}

const MOSTLY_MIN = 3;

/** Fayldagilarning koʻpi boshqa guruhda boʻlsa — bittalab taklif qilinmaydi, qaysi guruh ekani aytiladi. */
function mostlyElsewhere(p: ImportPreviewResponse): ImportPreviewResponse {
  const count = new Map<string, number>();
  const away = [...p.suggested.filter((s) => s.why === 'group'), ...p.unmatched];
  for (const r of away) if (r.groupName) count.set(r.groupName, (count.get(r.groupName) ?? 0) + 1);
  const [top] = [...count].sort((a, b) => b[1] - a[1]);
  const own = p.matched.filter((m) => !m.addToTest).length;
  const here = own + p.suggested.filter((s) => s.why !== 'group').length;
  if (!top || top[1] < MOSTLY_MIN || top[1] <= here) return p;
  return {
    matched: p.matched,
    suggested: p.suggested.filter((s) => s.why !== 'group'),
    unmatched: [
      ...p.unmatched,
      ...p.suggested.filter((s) => s.why === 'group').map((s) => demote(s, 'OTHER_GROUP')),
    ],
    mostlyGroup: top[0],
  };
}

/** Koʻrib chiqish (BR-35): kim topildi, kim noaniq, kim yoʻq — hech bir qator jimgina tushib qolmaydi. */
export function buildPreview(
  file: ScoreFile,
  test: ImportTest,
  roster: readonly RosterStudent[],
  outside: readonly (OutsideStudent & { code: number })[],
): ImportPreviewResponse {
  const match = createStudentMatcher(roster, outside);
  const out: ImportPreviewResponse = { matched: [], unmatched: [], suggested: [] };
  for (const r of file.rows) {
    const scores = scoresOf(r, test, file.questions !== null);
    if (typeof scores === 'string') out.unmatched.push(failed(r, scores));
    else route(out, r, match(r), scores);
  }
  const recalled = applyRemembered(out, test.remembered ?? new Map(), [...roster, ...outside]);
  const preview = mostlyElsewhere(withoutRepeats(recalled, file));
  return file.exam
    ? {
        ...preview,
        exam: { title: file.exam, date: parseExamDate(file.exam, test.date) },
      }
    : preview;
}
