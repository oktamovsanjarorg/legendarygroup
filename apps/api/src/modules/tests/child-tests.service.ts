import type { GuardianLastTest } from '@lg/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { scoreView } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';

/**
 * Guruh oʻrtachasi (butun foiz) — yopilgan urinishlar foizlarining oʻrtachasi; ikkitadan kam boʻlsa `null`
 * (yolgʻiz natija bilan solishtirish maʼnosiz). Faqat koʻrsatish uchun, pul emas.
 */
export function groupAverage(results: readonly unknown[]): number | null {
  const percents = results.flatMap((r) => {
    const p = scoreView(r)?.percent;
    return p === undefined || Number.isNaN(p) ? [] : [p];
  });
  if (percents.length < 2) return null;
  return Math.round(percents.reduce((a, b) => a + b, 0) / percents.length);
}

/** T-260/T-261: ota-ona uchun farzandning onlayn test natijalari (doira — `StudentScopeService`). */
@Injectable()
export class ChildTestsService {
  constructor(
    @Inject(AttemptsRepository) private readonly repo: AttemptsRepository,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
  ) {}

  /** Oxirgi topshirilgan test va `submittedAt` (Diqqat kartasidagi «yangi natija» uchun). */
  async latest(
    user: RequestUser,
    studentId: string,
  ): Promise<{ test: GuardianLastTest; submittedAt: Date } | null> {
    await this.scope.assertVisible(user, studentId);
    const row = await this.repo.lastFinished(studentId);
    const score = row && scoreView(row.attempt.result);
    if (!row?.attempt.submittedAt || !score) return null;
    const all = await this.repo.finished(row.test.id);
    return {
      submittedAt: row.attempt.submittedAt,
      test: {
        testId: row.test.id,
        title: row.test.title,
        date: row.test.date,
        percent: score.percent,
        groupAverage: groupAverage(all.map((a) => a.result)),
      },
    };
  }
}
