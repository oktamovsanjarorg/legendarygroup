import type { AttemptAnswers, PaperAnswersRequest, PaperAnswersView } from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { type Clock, parseAnswerRow } from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';
import { gradeTest, scoreView } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestsRepository } from './tests.repository.js';

/** Qatordagi harflar → `AttemptAnswers` (boʻsh savol yozilmaydi). */
export function rowAnswers(letters: readonly (string | null)[]): AttemptAnswers {
  return Object.fromEntries(letters.flatMap((l, i) => (l ? [[String(i + 1), l]] : [])));
}

/**
 * T-279 (FR-TST-7): qogʻoz test. Ustoz oʻquvchining javoblar qatorini kiritadi — onlayn urinish bilan bir xil
 * baholanadi (`test_results`, kalit tuzatilsa qayta baholash T-277). Qayta kiritilsa — almashtiriladi.
 * Oʻquvchi hozir onlayn yechayotgan boʻlsa — 409 (uning javoblari ustidan yozilmaydi).
 */
@Injectable()
export class PaperAnswersService {
  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(AttemptsRepository) private readonly repo: AttemptsRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async enter(
    actor: RequestUser,
    testId: string,
    req: PaperAnswersRequest,
    ctx: AuditContext,
  ): Promise<PaperAnswersView> {
    const { studentId } = req;
    const { test, key, answers } = await this.load(actor, testId, req);
    const existing = await this.repo.find(testId, studentId);
    if (existing?.status === 'started')
      throw new ConflictException({ code: 'ATTEMPT_IN_PROGRESS' });
    const now = this.clock.now();
    const attempt =
      existing ?? (await this.repo.start({ testId, studentId, startedAt: now, deadlineAt: null }));
    const row = await this.repo.withLocked(attempt.id, async (tx, locked) => {
      const graded = gradeTest(test, key, answers);
      await this.repo.saveAnswers(tx, locked.id, { answers, clientSeq: locked.clientSeq });
      const done = await this.repo.finalize(tx, {
        attempt: locked,
        status: 'submitted',
        submittedAt: now,
        keyVersion: test.keyVersion,
        graded,
      });
      await this.audit.record(
        ctx,
        {
          action: 'test.paper.enter',
          entity: 'test',
          entityId: test.id,
          before: existing ? { score: scoreView(existing.result)?.rawMilli ?? null } : null,
          after: {
            studentId,
            scoreMilli: graded.scoreMilli.toString(),
            keyVersion: test.keyVersion,
          },
        },
        tx,
      );
      return done;
    });
    return { testId, studentId, answers, score: scoreView(row.result) };
  }

  /** Ustoz doirasi, toʻliq kalit, oʻquvchi test sanasida guruhda, qator xatosiz. */
  private async load(actor: RequestUser, testId: string, req: PaperAnswersRequest) {
    const test: TestRow | undefined = await this.tests.findTestById(testId);
    if (!test || test.mode !== 'online') throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    await this.groupScope.assertCanManage(actor, test.groupId);
    const count = test.questionCount ?? 0;
    const key = await this.keys.findKey(testId);
    if (key.length !== count)
      throw new ConflictException({ code: 'KEY_INCOMPLETE', details: { keyCount: key.length } });
    if (!(await this.repo.isEnrolled(req.studentId, test.groupId, test.date)))
      throw new NotFoundException({ code: 'STUDENT_NOT_IN_GROUP' });
    const parsed = parseAnswerRow(req.answers, count, test.settings.variants ?? 4);
    if (parsed.errors.length)
      throw new BadRequestException({ code: 'ANSWERS_INVALID', details: parsed.errors });
    return { test, key, answers: rowAnswers(parsed.letters) };
  }
}
