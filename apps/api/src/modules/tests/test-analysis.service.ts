import type { TestAnalysisView } from '@lg/contracts';
import { type AnalysisAttempt, analyzeItems, type QuestionState } from '@lg/domain';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import ExcelJS from 'exceljs';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { AttemptsRepository } from './attempts.repository.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestsRepository } from './tests.repository.js';

interface StoredResult {
  rawMilli?: unknown;
  perQuestion?: { q: number; state: QuestionState }[];
}

/** Saqlangan urinish (jsonb natija + javoblar) → domen kirishi. Natijasiz urinish tahlilga kirmaydi. */
export function toAnalysisAttempt(
  result: unknown,
  answers: Record<string, string | null>,
): AnalysisAttempt | null {
  const r = result as StoredResult | null;
  if (!r || !Array.isArray(r.perQuestion)) return null;
  const given = Object.entries(answers).flatMap(([q, v]) =>
    v === null ? [] : [[Number(q), v] as const],
  );
  return {
    rawMilli: BigInt(String(r.rawMilli ?? '0')),
    states: new Map(r.perQuestion.map((p) => [p.q, p.state])),
    answers: new Map(given),
  };
}

const pctCell = (n: number) => n / 100;

/**
 * T-278 (FR-TST-6): savol tahlili — qiyinlik, diskriminatsiya, variantlar va «Eng qiyin 5 savol».
 * Faqat yopilgan urinishlar; `test.manage` + guruh doirasi.
 */
@Injectable()
export class TestAnalysisService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
  ) {}

  async analyze(actor: RequestUser, testId: string): Promise<TestAnalysisView> {
    const test = await this.tests.findTestById(testId);
    if (!test || test.mode !== 'online') throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    await this.groupScope.assertCanManage(actor, test.groupId);
    const key = await this.keys.findKey(testId);
    const voided = new Set(key.filter((k) => k.expected.t === 'void').map((k) => k.q));
    const rows = await this.attempts.finished(testId);
    const input = rows.flatMap((r) => toAnalysisAttempt(r.result, r.answers) ?? []);
    const out = analyzeItems(input, test.questionCount ?? 0, voided);
    return { testId, ...out };
  }

  async workbook(actor: RequestUser, testId: string): Promise<Buffer> {
    const view = await this.analyze(actor, testId);
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet('Savollar');
    const letters = [...new Set(view.questions.flatMap((q) => Object.keys(q.options)))].sort(
      (a, b) => (a === 'other' ? 1 : b === 'other' ? -1 : a.localeCompare(b)),
    );
    sheet.addRow([
      'Savol',
      'Toʻgʻri, %',
      'Boʻsh, %',
      'Diskriminatsiya',
      ...letters.map((l) => (l === 'other' ? 'Boshqa' : l.toUpperCase())),
      'Izoh',
    ]).font = { bold: true };
    for (const q of view.questions) {
      sheet.addRow([
        q.q,
        q.void ? null : pctCell(q.correctPct),
        q.void ? null : pctCell(q.blankPct),
        q.discrimination,
        ...letters.map((l) => q.options[l] ?? 0),
        q.void ? 'Bekor qilingan' : view.hardest.includes(q.q) ? 'Eng qiyin 5 tadan' : '',
      ]);
    }
    sheet.getColumn(2).numFmt = '0%';
    sheet.getColumn(3).numFmt = '0%';
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
    return Buffer.from(await book.xlsx.writeBuffer());
  }
}
