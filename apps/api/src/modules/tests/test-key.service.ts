import type { AnswerKeyView, OnlineTestView, SetAnswerKeyRequest } from '@lg/contracts';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import type { RequestUser } from '../auth/index.js';
import { OutboxService } from '../outbox/index.js';
import { OnlineTestViewService } from './online-test-view.service.js';
import { keyFromRequest } from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestAccessService } from './test-access.service.js';

/** Aniq xatolar (qaysi savol/bo'lim) — javobning `details` maydonida. */
export const invalid = (code: string, errors: string[]) =>
  new BadRequestException({ code, details: errors });

/** T-272/T-277: test kaliti. Kalit faqat shu yerdan va faqat test doirasidagi xodimga qaytadi (ADR 0013). */
@Injectable()
export class TestKeyService {
  constructor(
    @Inject(OnlineTestsRepository) private readonly repo: OnlineTestsRepository,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(OnlineTestViewService) private readonly views: OnlineTestViewService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /** BR-44: noto'g'ri kalit saqlanmaydi; audit'da kalitning o'zi emas, faqat versiya va soni. */
  async set(
    actor: RequestUser,
    id: string,
    req: SetAnswerKeyRequest,
    ctx: AuditContext,
  ): Promise<OnlineTestView> {
    const { test } = await this.access.loadOnline(actor, id);
    const count = test.questionCount ?? 0;
    const parsed = keyFromRequest(
      req,
      count,
      test.settings.variants ?? 4,
      test.settings.writtenCount ?? 0,
    );
    if ('errors' in parsed) throw invalid('KEY_INVALID', parsed.errors);
    const keyVersion = await this.repo.replaceKey(id, parsed.answers);
    const filled = parsed.answers.filter(Boolean).length;
    await this.audit.record(ctx, {
      action: 'test.key.set',
      entity: 'test',
      entityId: id,
      before: { keyVersion: test.keyVersion },
      after: { keyVersion, filled, questionCount: count },
    });
    await this.changed(id, test.keyVersion, keyVersion);
    return this.views.get(actor, id);
  }

  /** T-277 (BR-42): savol bekor qilinadi — hammaga to'liq ball; topshirilganlar qayta baholanadi. */
  async voidQuestion(
    actor: RequestUser,
    id: string,
    q: number,
    ctx: AuditContext,
  ): Promise<OnlineTestView> {
    const { test } = await this.access.loadOnline(actor, id);
    const count = test.questionCount ?? 0;
    if (q < 1 || q > count)
      throw invalid('KEY_INVALID', [`Savol raqami 1..${count} oraligʻida boʻlsin.`]);
    const rows = await this.repo.findKey(id);
    const answers = Array.from({ length: count }, (_, i) =>
      i + 1 === q ? ({ t: 'void' } as const) : (rows.find((r) => r.q === i + 1)?.expected ?? null),
    );
    const keyVersion = await this.repo.replaceKey(id, answers);
    await this.audit.record(ctx, {
      action: 'test.question.void',
      entity: 'test',
      entityId: id,
      before: {
        keyVersion: test.keyVersion,
        q,
        expected: rows.find((r) => r.q === q)?.expected ?? null,
      },
      after: { keyVersion, q },
    });
    await this.changed(id, test.keyVersion, keyVersion);
    return this.views.get(actor, id);
  }

  async get(actor: RequestUser, id: string): Promise<AnswerKeyView> {
    const { test } = await this.access.loadOnline(actor, id);
    const rows = await this.repo.findKey(id);
    const answers = Array.from(
      { length: test.questionCount ?? 0 },
      (_, i) => rows.find((r) => r.q === i + 1)?.expected ?? null,
    );
    return { testId: id, keyVersion: test.keyVersion, answers };
  }

  /** BR-46: kalit versiyasi oshgan bo'lsa — qayta baholash (worker, idempotent). */
  private async changed(testId: string, before: number, keyVersion: number) {
    if (keyVersion > before)
      await this.outbox.publish('OnlineTestKeyChanged', { testId, keyVersion });
  }
}
