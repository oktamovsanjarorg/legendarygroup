import type {
  AttemptView,
  SaveAttemptRequest,
  SaveAttemptResponse,
  SubmitAttemptRequest,
} from '@lg/contracts';
import type { TestAttemptRow, TestRow, Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { FilesService } from '../files/index.js';
import { StudentScopeService } from '../students/index.js';
import {
  effectiveDeadline,
  deadlineOf,
  gradeTest,
  isLate,
  LATE_GRACE_MS,
  buildReview,
  canReveal,
  mergeAnswers,
  scoreView,
} from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { stateOf } from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestTargetsRepository } from './test-targets.repository.js';
import { TestsRepository } from './tests.repository.js';

const SWEEP_BATCH = 200;
const closed = () => new ConflictException({ code: 'ATTEMPT_CLOSED' });

/**
 * T-273 (FR-TST-3/4, BR-45): o'quvchi urinishi. Vaqt — faqat serverniki (`deadline_at`); muddatdan keyingi
 * javob rad etiladi va urinish o'sha paytdagi javoblar bilan yopiladi (shu so'rovda yoki sweeper'da).
 * Natija `test_results`ga tushadi; ota-onaga xabar — test e'lon qilinganda, o'zgarishsiz (FR-GRD-6).
 */
/** T-280: yozma savollar boshlanadigan raqam (oxirgi N ta); yo'q — hammasi variantli. */
function writtenFromOf(t: TestRow): number | null {
  const n = t.settings.writtenCount ?? 0;
  const count = t.questionCount ?? 0;
  return n > 0 && n < count ? count - n + 1 : null;
}

@Injectable()
export class AttemptsService {
  private readonly logger = new Logger(AttemptsService.name);

  constructor(
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(AttemptsRepository) private readonly repo: AttemptsRepository,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(FilesService) private readonly files: FilesService,
  ) {}

  /** Test savollari fayli — faqat urinishni boshlagan oʻquvchiga (vaqt boshlanmasdan savollar koʻrinmaydi). */
  async fileUrl(user: RequestUser, testId: string): Promise<{ url: string; expiresAt: string }> {
    const { test } = await this.loadAttempt(user, testId);
    if (!test.fileId) throw new NotFoundException({ code: 'FILE_NOT_FOUND' });
    return this.files.scopedViewUrl(test.fileId);
  }

  async start(user: RequestUser, testId: string): Promise<AttemptView> {
    const { test, studentId } = await this.load(user, testId);
    const existing = await this.repo.find(testId, studentId);
    if (existing) return await this.view(test, await this.expireIfLate(test, existing));
    const now = this.clock.now();
    if (stateOf(test.settings, now) !== 'open')
      throw new ConflictException({ code: 'TEST_NOT_OPEN' });
    const row = await this.repo.start({
      testId,
      studentId,
      startedAt: now,
      deadlineAt: deadlineOf(now, test.settings),
    });
    return await this.view(test, row);
  }

  async get(user: RequestUser, testId: string): Promise<AttemptView> {
    const { test, studentId } = await this.load(user, testId);
    const row = await this.repo.find(testId, studentId);
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND' });
    return await this.view(test, await this.expireIfLate(test, row));
  }

  async save(
    user: RequestUser,
    testId: string,
    req: SaveAttemptRequest,
  ): Promise<SaveAttemptResponse> {
    const { test, row } = await this.loadAttempt(user, testId);
    const now = this.clock.now();
    const deadline = effectiveDeadline(row.deadlineAt, test.settings);
    const outcome = await this.repo.withLocked(row.id, async (tx, locked) => {
      if (locked.status !== 'started') return 'closed' as const;
      if (isLate(now, deadline)) {
        await this.finish(tx, test, locked, 'expired');
        return 'closed' as const;
      }
      if (req.clientSeq <= locked.clientSeq) return locked.clientSeq;
      const merged = mergeAnswers(locked.answers, req.answers, test.questionCount ?? 0);
      if ('errors' in merged)
        throw new BadRequestException({ code: 'ANSWERS_INVALID', details: merged.errors });
      await this.repo.saveAnswers(tx, locked.id, { ...merged, clientSeq: req.clientSeq });
      return 'saved' as const;
    });
    if (outcome === 'closed') throw closed();
    return {
      saved: outcome === 'saved',
      clientSeq: outcome === 'saved' ? req.clientSeq : outcome,
      deadlineAt: deadline?.toISOString() ?? null,
      serverNow: now.toISOString(),
    };
  }

  /**
   * Idempotent: topshirilgan urinish qayta bosilsa o'sha natija qaytadi (audit ham bir marta).
   * Kech bo'lsa yangi javoblar olinmaydi — urinish saqlangan javoblar bilan yopiladi.
   */
  async submit(
    user: RequestUser,
    testId: string,
    req: SubmitAttemptRequest,
    ctx: AuditContext,
  ): Promise<AttemptView> {
    const { test, row } = await this.loadAttempt(user, testId);
    const late = isLate(this.clock.now(), effectiveDeadline(row.deadlineAt, test.settings));
    const done = await this.repo.withLocked(row.id, async (tx, locked) => {
      if (locked.status !== 'started') return locked;
      const closedNow = late
        ? await this.finish(tx, test, locked, 'expired')
        : await this.finish(tx, test, this.withFinal(test, locked, req), 'submitted');
      await this.audit.record(
        ctx,
        {
          action: 'test.attempt.submit',
          entity: 'test',
          entityId: test.id,
          after: {
            attemptId: closedNow.id,
            status: closedNow.status,
            scoreMilli: scoreView(closedNow.result)?.rawMilli ?? null,
            keyVersion: closedNow.keyVersion,
          },
        },
        tx,
      );
      return closedNow;
    });
    return await this.view(test, done);
  }

  /** Topshirishdagi oxirgi javoblar — faqat `clientSeq` yangiroq bo'lsa (yoki berilmasa). */
  private withFinal(test: TestRow, row: TestAttemptRow, req: SubmitAttemptRequest): TestAttemptRow {
    if (!req.answers || (req.clientSeq ?? Infinity) <= row.clientSeq) return row;
    const merged = mergeAnswers(row.answers, req.answers, test.questionCount ?? 0);
    if ('errors' in merged)
      throw new BadRequestException({ code: 'ANSWERS_INVALID', details: merged.errors });
    return { ...row, answers: merged.answers };
  }

  /** Cron: muddati o'tgan ochiq urinishlarni yopadi (BR-45). Qayta ishga tushirish xavfsiz. */
  async sweep(): Promise<number> {
    const cutoff = new Date(this.clock.now().getTime() - LATE_GRACE_MS);
    const ids = await this.repo.dueIds(cutoff, SWEEP_BATCH);
    const cache = new Map<string, TestRow | undefined>();
    let n = 0;
    for (const id of ids) {
      n += await this.repo.withLocked(id, async (tx, row) => {
        if (row.status !== 'started') return 0;
        if (!cache.has(row.testId))
          cache.set(row.testId, await this.tests.findTestById(row.testId));
        const test = cache.get(row.testId);
        if (!test) return 0;
        await this.finish(tx, test, row, 'expired');
        return 1;
      });
    }
    if (n) this.logger.log(`Muddati o'tgan ${n} ta urinish yopildi`);
    return n;
  }

  private async expireIfLate(test: TestRow, row: TestAttemptRow): Promise<TestAttemptRow> {
    if (row.status !== 'started') return row;
    if (!isLate(this.clock.now(), effectiveDeadline(row.deadlineAt, test.settings))) return row;
    return this.repo.withLocked(row.id, async (tx, locked) =>
      locked.status === 'started' ? this.finish(tx, test, locked, 'expired') : locked,
    );
  }

  /** Baholab yopadi. Kech yopilganda vaqt — muddat paytidagi (o'quvchi kech qolmagan, server kech yopdi). */
  private async finish(
    tx: Transaction,
    test: TestRow,
    attempt: TestAttemptRow,
    status: 'submitted' | 'expired',
  ): Promise<TestAttemptRow> {
    const now = this.clock.now();
    const deadline = effectiveDeadline(attempt.deadlineAt, test.settings);
    const submittedAt = status === 'expired' && deadline && deadline < now ? deadline : now;
    const graded = gradeTest(test, await this.keys.findKey(test.id), attempt.answers);
    const row = await this.repo.finalize(tx, {
      attempt,
      status,
      submittedAt,
      now,
      keyVersion: test.keyVersion,
      graded,
    });
    return { ...row, answers: attempt.answers };
  }

  /** Faqat o'quvchi; test unga berilmagan bo'lsa — 404 (mavjudligi oshkor qilinmaydi). */
  private async load(user: RequestUser, testId: string) {
    const studentId = await this.scope.studentIdOf(user);
    if (!studentId) throw new ForbiddenException({ code: 'FORBIDDEN' });
    const test = await this.tests.findTestById(testId);
    const today = this.clock.today();
    const visible =
      test?.mode === 'online' &&
      (await this.targets.isReceiver(testId, studentId, { from: today, to: today }));
    if (!test || !visible) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    return { test, studentId };
  }

  private async loadAttempt(user: RequestUser, testId: string) {
    const { test, studentId } = await this.load(user, testId);
    const row = await this.repo.find(testId, studentId);
    if (!row) throw new NotFoundException({ code: 'NOT_FOUND' });
    return { test, row };
  }

  private async review(t: TestRow, a: TestAttemptRow): Promise<AttemptView['review']> {
    if (!canReveal(t.settings, a.status, stateOf(t.settings, this.clock.now()))) return null;
    const keys = await this.keys.findKey(t.id);
    return buildReview({
      result: a.result,
      attemptKeyVersion: a.keyVersion,
      testKeyVersion: t.keyVersion,
      keys,
      answers: a.answers,
    });
  }

  /** F-07: savol matni va variantlari (kalitsiz); rasm — qisqa muddatli havola. */
  private async questionsOf(t: TestRow): Promise<AttemptView['questions']> {
    return Promise.all(
      t.questions.map(async (s, i) => ({
        q: i + 1,
        text: s.text,
        options: s.options,
        imageUrl: s.imageFileId ? (await this.files.scopedViewUrl(s.imageFileId)).url : null,
      })),
    );
  }

  private async view(t: TestRow, a: TestAttemptRow): Promise<AttemptView> {
    const deadline = effectiveDeadline(a.deadlineAt, t.settings);
    return {
      id: a.id,
      testId: t.id,
      title: t.title,
      questionCount: t.questionCount ?? 0,
      variants: t.settings.variants ?? 4,
      writtenFrom: writtenFromOf(t),
      scale: t.scale,
      sections: t.onlineSections,
      fileId: t.fileId,
      questions: await this.questionsOf(t),
      status: a.status,
      startedAt: a.startedAt.toISOString(),
      deadlineAt: a.status === 'started' ? (deadline?.toISOString() ?? null) : null,
      submittedAt: a.submittedAt?.toISOString() ?? null,
      serverNow: this.clock.now().toISOString(),
      answers: a.answers,
      clientSeq: a.clientSeq,
      score: a.status === 'started' ? null : scoreView(a.result),
      review: await this.review(t, a),
      reveal: t.settings.reveal ?? 'after_close',
    };
  }
}
