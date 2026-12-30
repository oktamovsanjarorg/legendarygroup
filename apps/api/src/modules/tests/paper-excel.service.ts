import type {
  AttemptAnswers,
  PaperImportPreview,
  PaperImportRow,
  PaperRosterItem,
} from '@lg/contracts';
import {
  createStudentMatcher,
  matchStudent,
  parseAnswerRow,
  type RowMatch,
  type StudentCandidate,
} from '@lg/domain';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../auth/index.js';
import { scoreView } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { gridsOf, readGrids, type ScoreFile, ScoreFileProblem } from './score-file/index.js';
import { TestAccessService } from './test-access.service.js';
import { knownStudents, type RosterStudent } from './test-import.logic.js';
import { TestRosterService } from './test-roster.service.js';

type Unmatched = PaperImportPreview['unmatched'][number];

/** Bitta Excel qatori: kod yoki ism, javoblar qatori. Boʻsh qator — `null`. */
export function readPaperRow(
  cells: { code: string; name: string; answers: string },
  rowNumber: number,
  test: { count: number; variants: number },
  students: readonly StudentCandidate[],
): PaperImportRow | Unmatched | null {
  const rawIdentifier = cells.code || cells.name;
  if (!rawIdentifier && !cells.answers) return null;
  const parsed = parseAnswerRow(cells.answers, test.count, test.variants);
  if (!cells.answers || parsed.errors.length)
    return { rowNumber, rawIdentifier, reason: parsed.errors[0] ?? 'ANSWERS_EMPTY' };
  const match = matchStudent(rawIdentifier, [...students]);
  if (match.type === 'unmatched') return { rowNumber, rawIdentifier, reason: match.reason };
  return {
    rowNumber,
    studentId: match.student.id,
    studentName: match.student.fullName,
    matchType:
      match.type === 'suggested' ? 'suggested' : match.type === 'code' ? 'code' : 'exact_name',
    similarity: match.type === 'suggested' ? match.similarity : null,
    answers: cells.answers,
  };
}

/** `{1:'a', 3:'c'}` → `a-c` (variant boʻlmagan yozma javob ham «-»). */
export function answersRow(answers: AttemptAnswers, count: number): string {
  return Array.from({ length: count }, (_, i) => {
    const v = answers[String(i + 1)];
    return v && v.length === 1 ? v : '-';
  }).join('');
}

type Row = ScoreFile['rows'][number];

function ownRow(r: Row, m: RowMatch): PaperImportRow | Unmatched {
  const rawIdentifier = r.name || String(r.code ?? '');
  const base = { rowNumber: r.id, rawIdentifier };
  if (!r.answers) return { ...base, reason: 'INVALID_ANSWER' };
  if (m.type === 'unmatched') return { ...base, reason: m.reason };
  if (m.type === 'outside') return { ...base, reason: 'OTHER_GROUP' };
  return {
    rowNumber: r.id,
    studentId: m.student.id,
    studentName: m.student.fullName,
    matchType: m.type === 'suggested' ? 'suggested' : m.by === 'code' ? 'code' : 'exact_name',
    similarity: m.type === 'suggested' ? m.similarity : null,
    answers: r.answers.map((a) => a ?? '-').join(''),
  };
}

/** T-584: namuna emas, ustozning oʻz fayli — har savol alohida ustunda. Harflar topilmasa — `null`. */
export async function readOwnFile(
  file: Buffer,
  test: { title: string; count: number },
  students: readonly RosterStudent[],
): Promise<PaperImportPreview | null> {
  let read: ScoreFile;
  try {
    const known = knownStudents(students);
    read = readGrids(await gridsOf(file), { sections: [], title: test.title, known });
  } catch (e) {
    if (e instanceof ScoreFileProblem) return null;
    throw e;
  }
  const { questions } = read;
  if (questions?.kind !== 'answers' || questions.count !== test.count) return null;
  const match = createStudentMatcher(students, []);
  const all = read.rows.map((r) => ownRow(r, match(r)));
  return {
    rows: all.filter((r) => 'studentId' in r),
    unmatched: all.filter((r) => 'reason' in r),
  };
}

/** Namuna fayl: uchinchi ustun — «Javoblar (30 ta: …)». */
const isTemplate = (sheet: ExcelJS.Worksheet | undefined) =>
  sheet?.getRow(1).getCell(3).text.trim().startsWith('Javoblar') ?? false;

/**
 * T-279 (FR-TST-7): qogʻoz test Excel'i — shablon (kod, F.I.Sh, «Javoblar») va oldindan koʻrish.
 * Saqlash — `PUT /tests/:id/paper/batch` (har qator onlayn urinish bilan bir xil baholanadi).
 */
@Injectable()
export class PaperExcelService {
  constructor(
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(TestRosterService) private readonly testRoster: TestRosterService,
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
  ) {}

  /** Ustoz ekrani: test kuni guruhdagilar + kiritilgan/topshirilgan javoblar. */
  async roster(actor: RequestUser, testId: string): Promise<PaperRosterItem[]> {
    const access = await this.access.loadOnline(actor, testId);
    const { test } = access;
    const count = test.questionCount ?? 0;
    const byStudent = new Map((await this.attempts.forTest(testId)).map((a) => [a.studentId, a]));
    return (await this.testRoster.withCodes(access)).map((s) => {
      const a = byStudent.get(s.id);
      return {
        studentId: s.id,
        fullName: s.fullName,
        code: s.code,
        status: a?.status ?? null,
        answers: a ? answersRow(a.answers, count) : null,
        score: scoreView(a?.result),
      };
    });
  }

  async template(actor: RequestUser, testId: string): Promise<{ title: string; buffer: Buffer }> {
    const access = await this.access.loadOnline(actor, testId);
    const { test } = access;
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Javoblar');
    const header = `Javoblar (${test.questionCount ?? 0} ta: abcd…, boʻsh — «-»)`;
    sheet.addRow(['Oʻquvchi kodi', 'F.I.Sh', header]).font = { bold: true };
    for (const s of await this.testRoster.withCodes(access)) sheet.addRow([s.code, s.fullName, '']);
    sheet.columns = [{ width: 14 }, { width: 30 }, { width: 60 }];
    return { title: test.title, buffer: Buffer.from(await book.xlsx.writeBuffer()) };
  }

  async preview(actor: RequestUser, testId: string, file: Buffer): Promise<PaperImportPreview> {
    const access = await this.access.loadOnline(actor, testId);
    const { test } = access;
    const students = await this.testRoster.withCodes(access);
    const book = new ExcelJS.Workbook();
    try {
      await book.xlsx.load(file as never);
    } catch {
      throw new BadRequestException({ code: 'TEST_FILE_UNREADABLE' });
    }
    if (!isTemplate(book.worksheets[0])) {
      const coded = students.map((s) => ({ ...s, codes: [s.code] }));
      const about = { title: test.title, count: test.questionCount ?? 0 };
      const own = await readOwnFile(file, about, coded);
      if (own) return own;
    }
    const out: PaperImportPreview = { rows: [], unmatched: [] };
    const params = { count: test.questionCount ?? 0, variants: test.settings.variants ?? 4 };
    book.worksheets[0]?.eachRow((row, n) => {
      if (n === 1) return;
      const text = (c: number) => row.getCell(c).text.trim();
      const cells = { code: text(1), name: text(2), answers: text(3) };
      const r = readPaperRow(cells, n, params, students);
      if (r && 'studentId' in r) out.rows.push(r);
      else if (r) out.unmatched.push(r);
    });
    return out;
  }
}
