import type {
  AttemptAnswers,
  PaperImportPreview,
  PaperImportRow,
  PaperRosterItem,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { matchStudent, parseAnswerRow, type StudentCandidate } from '@lg/domain';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { TeacherCodesService } from '../students/index.js';
import { scoreView } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { TestsRepository } from './tests.repository.js';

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

/**
 * T-279 (FR-TST-7): qogʻoz test Excel'i — shablon (kod, F.I.Sh, «Javoblar») va oldindan koʻrish.
 * Saqlash — `PUT /tests/:id/paper/batch` (har qator onlayn urinish bilan bir xil baholanadi).
 */
@Injectable()
export class PaperExcelService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(TeacherCodesService) private readonly teacherCodes: TeacherCodesService,
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
  ) {}

  /** Ustoz ekrani: test kuni guruhdagilar + kiritilgan/topshirilgan javoblar. */
  async roster(actor: RequestUser, testId: string): Promise<PaperRosterItem[]> {
    const test = await this.load(actor, testId);
    const count = test.questionCount ?? 0;
    const byStudent = new Map((await this.attempts.forTest(testId)).map((a) => [a.studentId, a]));
    return (await this.candidates(test)).map((s) => {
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
    const test = await this.load(actor, testId);
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Javoblar');
    const header = `Javoblar (${test.questionCount ?? 0} ta: abcd…, boʻsh — «-»)`;
    sheet.addRow(['Oʻquvchi kodi', 'F.I.Sh', header]).font = { bold: true };
    for (const s of await this.candidates(test)) sheet.addRow([s.code, s.fullName, '']);
    sheet.columns = [{ width: 14 }, { width: 30 }, { width: 60 }];
    return { title: test.title, buffer: Buffer.from(await book.xlsx.writeBuffer()) };
  }

  async preview(actor: RequestUser, testId: string, file: Buffer): Promise<PaperImportPreview> {
    const test = await this.load(actor, testId);
    const students = await this.candidates(test);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(file as never);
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

  private async load(actor: RequestUser, testId: string): Promise<TestRow> {
    const test = await this.tests.findTestById(testId);
    if (!test || test.mode !== 'online') throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    await this.groupScope.assertCanManage(actor, test.groupId);
    return test;
  }

  /** Test kuni guruhda boʻlganlar; kod — testni yaratgan ustozning oʻz kodi (T-128 bilan bir xil). */
  private async candidates(test: TestRow): Promise<StudentCandidate[]> {
    const list = await this.tests.findGroupActiveStudents(test.groupId, test.date);
    const own = await this.teacherCodes.codesFor(
      test.createdBy,
      list.map((s) => s.id),
    );
    return list.map((s) => ({ ...s, code: own.get(s.id) ?? s.code }));
  }
}
