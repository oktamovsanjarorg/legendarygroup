import type { TestRaschView } from '@lg/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { AttemptsRepository } from './attempts.repository.js';
import { RaschKeepService } from './rasch-keep.service.js';
import { currentView, legacyView, toRow } from './rasch.logic.js';
import { TestAccessService } from './test-access.service.js';

/**
 * T-281, T-541 (BR-53): Rasch bali va daraja, faqat ustozga (`test.manage` + guruh doirasi). Faqat yopilgan
 * urinishlar; har soʻrovda qayta hisoblanadi, `test_results` ga tegilmaydi.
 */
@Injectable()
export class TestRaschService {
  constructor(
    @Inject(AttemptsRepository) private readonly attempts: AttemptsRepository,
    @Inject(RaschKeepService) private readonly keep: RaschKeepService,
    @Inject(TestAccessService) private readonly access: TestAccessService,
  ) {}

  async compute(actor: RequestUser, testId: string): Promise<TestRaschView> {
    const { test, limit } = await this.access.loadOnline(actor, testId);
    const rows = (await this.attempts.finishedWithNames(testId)).flatMap((r) => {
      const row = toRow(r.result, test.questionCount ?? 0);
      return row ? [{ ...r, row }] : [];
    });
    const view =
      test.raschVersion === 1
        ? legacyView(rows)
        : currentView(rows, await this.keep.subjectOf(test));
    // Hisob hamma urinishlardan, roʻyxatda esa ustozga faqat oʻz guruhlari oʻquvchilari.
    const own = limit && (await this.attempts.finishedWithNames(testId, limit));
    const seen = own && new Set(own.map((r) => r.studentId));
    const students = view.students
      .filter((s) => !seen || seen.has(s.studentId))
      .sort((a, b) => b.standardScore - a.standardScore);
    return { testId, ...view, students };
  }
}
