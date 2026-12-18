import type { GuardianLastTest, GuardianTestResult } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { scoreView } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { childTestResult, groupAverage } from './child-tests.logic.js';
import { stateOf } from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestsRepository } from './tests.repository.js';

/** T-260/T-261: ota-ona uchun farzandning onlayn test natijalari (doira — `StudentScopeService`). */
@Injectable()
export class ChildTestsService {
  constructor(
    @Inject(AttemptsRepository) private readonly repo: AttemptsRepository,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** T-261 MG-03: faqat farzand topshirgan (yopilgan) urinish; boshqasi — 404 (mavjudligi oshkor emas). */
  async detail(user: RequestUser, studentId: string, testId: string): Promise<GuardianTestResult> {
    await this.scope.assertVisible(user, studentId);
    const test = await this.tests.findTestById(testId);
    const own = test?.mode === 'online' ? await this.repo.find(testId, studentId) : undefined;
    if (!test || !own || own.status === 'started')
      throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    const [key, all] = await Promise.all([this.keys.findKey(testId), this.repo.finished(testId)]);
    const out = childTestResult({
      test,
      own,
      all,
      voided: new Set(key.filter((k) => k.expected.t === 'void').map((k) => k.q)),
      closed: stateOf(test.settings, this.clock.now()) === 'closed',
    });
    if (!out) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    return out;
  }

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
