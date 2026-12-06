import { botMessages } from '@lg/i18n';
import type {
  LinkUtestTestRequest,
  LinkUtestTestResponse,
  TestSectionScore,
  UtestSyncResult,
} from '@lg/contracts';
import type { TestRow } from '@lg/db';
import { type Clock, formatDateToYmd } from '@lg/domain';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import type { RequestUser } from '../../auth/index.js';
import { NotificationsService } from '../../notifications/index.js';
import { GroupScopeService } from '../../org/index.js';
import { mapTestRow } from '../tests.mapper.js';
import { TestsRepository } from '../tests.repository.js';
import { mapAttempts, sameResult, toLgShape, type MappedResult } from './utest-mapping.js';
import { UTEST_CLIENT, type UtestClient } from './utest.client.js';
import { UtestRepository } from './utest.repository.js';
import type { UtestResults } from './utest.schema.js';

const isUniqueViolation = (err: unknown): boolean => {
  const e = err as { code?: string; cause?: { code?: string } };
  return e.code === '23505' || e.cause?.code === '23505';
};

/** ADR 0010, Q-128: utest testini guruhga ulash va natijalarni sinxronlash. */
@Injectable()
export class UtestLinkService {
  constructor(
    @Inject(UTEST_CLIENT) private readonly client: UtestClient | null,
    @Inject(UtestRepository) private readonly repo: UtestRepository,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
  ) {}

  async link(
    actor: RequestUser,
    branchId: string,
    req: LinkUtestTestRequest,
    ctx: AuditContext,
  ): Promise<LinkUtestTestResponse> {
    const client = this.requireClient();
    await this.groupScope.assertCanManage(actor, req.groupId);
    const telegramId = await this.requireTelegram(actor.id);
    if (await this.repo.findLinked(req.groupId, req.code)) throw this.alreadyLinked();

    const data = await client.results(req.code, telegramId);
    const shape = toLgShape(data.test);
    const row = await this.tests
      .createTest({
        branchId,
        groupId: req.groupId,
        title: data.test.title.slice(0, 120),
        date: req.date ?? formatDateToYmd(this.clock.now()),
        maxScore: shape.maxScore,
        sections: shape.sections,
        status: 'draft',
        source: 'utest',
        externalCode: data.test.code,
        externalLink: data.test.link,
        createdBy: actor.id,
      })
      .catch((err: unknown) => {
        throw isUniqueViolation(err) ? this.alreadyLinked() : err;
      });
    await this.audit.record(ctx, {
      action: 'test.utest_link',
      entity: 'test',
      entityId: row.id,
      after: { groupId: row.groupId, code: row.externalCode, maxScore: row.maxScore },
    });
    const sync = await this.apply(row, data, ctx);
    const notified = await this.notifyStudents(row, data.test.link);
    const fresh = (await this.tests.findTestById(row.id)) ?? row;
    return { test: mapTestRow(fresh), sync, notified };
  }

  /**
   * T-199 (Q-128 (7)): havola botga ulangan o'quvchilarning o'ziga — ota-onaga emas: utest
   * topshiruvchini Telegram akkaunti bo'yicha taniydi, ota-ona ochsa natija unga yoziladi.
   * Dedupe — bir testga bir o'quvchiga bir marta.
   */
  private async notifyStudents(test: TestRow, link: string): Promise<number> {
    const userIds = await this.repo.studentUserIds(test.groupId, test.date);
    const groupName = await this.repo.groupName(test.groupId);
    let sent = 0;
    for (const userId of userIds) {
      const id = await this.notifications.notify({
        userId,
        type: 'test_assigned',
        dedupeKey: `test-assigned-${test.id}-${userId}`,
        payload: {
          testTitle: test.title,
          groupName,
          actionUrl: link,
          actionText: botMessages.openTest,
        },
      });
      if (id) sent++;
    }
    return sent;
  }

  async sync(actor: RequestUser, testId: string, ctx: AuditContext): Promise<UtestSyncResult> {
    const client = this.requireClient();
    const test = await this.tests.findTestById(testId);
    if (!test) throw new AppException(HttpStatus.NOT_FOUND, 'TEST_NOT_FOUND');
    await this.groupScope.assertCanManage(actor, test.groupId);
    return this.syncTest(client, test, ctx);
  }

  /** Cron (`tests.utest-sync`): ustoz tugmasi bilan bir xil yo'l, bajaruvchi — tizim. */
  async syncTest(client: UtestClient, test: TestRow, ctx: AuditContext): Promise<UtestSyncResult> {
    if (test.source !== 'utest' || !test.externalCode) {
      throw new AppException(HttpStatus.CONFLICT, 'UTEST_NOT_LINKED');
    }
    if (test.status === 'published') {
      throw new AppException(HttpStatus.BAD_REQUEST, 'TEST_ALREADY_PUBLISHED');
    }
    // Ulash paytida utest egasi tekshirilgan xodim nomidan (Admin tugmani bossa ham).
    const telegramId = await this.requireTelegram(test.createdBy);
    return this.apply(test, await client.results(test.externalCode, telegramId), ctx);
  }

  private async apply(test: TestRow, data: UtestResults, ctx: AuditContext) {
    const syncedAt = this.clock.now();
    const empty = { imported: 0, updated: 0, unchanged: 0, unmatched: [] };
    if (!data.test.resultsVisible) {
      await this.tests.updateTest(test.id, { externalSyncedAt: syncedAt });
      return { ...empty, hidden: true, syncedAt: syncedAt.toISOString() };
    }
    const existing = await this.tests.findTestResultsWithStudents(test.id);
    const shape = await this.reshape(test, data, existing.length > 0);
    const students = await this.repo.studentsByTelegram(test.groupId, test.date);
    const { results, unmatched } = mapAttempts(data.attempts, students, shape);
    const counts = classify(results, existing);
    await this.tests.upsertResultsBatch(counts.changed.map((r) => ({ testId: test.id, ...r })));
    await this.tests.updateTest(test.id, { externalSyncedAt: syncedAt });
    if (counts.changed.length > 0) {
      await this.audit.record(ctx, {
        action: 'test.utest_sync',
        entity: 'test',
        entityId: test.id,
        after: { imported: counts.imported, updated: counts.updated },
      });
    }
    return {
      imported: counts.imported,
      updated: counts.updated,
      unchanged: counts.unchanged,
      unmatched,
      hidden: false,
      syncedAt: syncedAt.toISOString(),
    };
  }

  /** Natija yo'q paytda utest maks./bo'limlari o'zgargan bo'lsa — LG testi ham (Q-128 (5)). */
  private async reshape(test: TestRow, data: UtestResults, hasResults: boolean) {
    if (hasResults) return { maxScore: test.maxScore, sections: test.sections };
    const shape = toLgShape(data.test);
    const same =
      shape.maxScore === test.maxScore &&
      JSON.stringify(shape.sections) === JSON.stringify(test.sections);
    if (!same) await this.tests.updateTest(test.id, shape);
    return shape;
  }

  private requireClient(): UtestClient {
    if (!this.client) throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, 'UTEST_DISABLED');
    return this.client;
  }

  private async requireTelegram(userId: string): Promise<bigint> {
    const id = await this.repo.telegramIdOf(userId);
    if (id === null) throw new AppException(HttpStatus.CONFLICT, 'NO_TELEGRAM');
    return id;
  }

  private alreadyLinked() {
    return new AppException(HttpStatus.CONFLICT, 'UTEST_ALREADY_LINKED');
  }
}

function classify(
  results: readonly MappedResult[],
  existing: ReadonlyArray<{ studentId: string; score: number; sectionScores: unknown }>,
) {
  const byStudent = new Map(existing.map((e) => [e.studentId, e]));
  const changed: MappedResult[] = [];
  let imported = 0;
  let updated = 0;
  for (const r of results) {
    const prev = byStudent.get(r.studentId);
    if (!prev) imported++;
    else if (
      !sameResult(r, {
        score: prev.score,
        sectionScores: (prev.sectionScores as TestSectionScore[]) ?? [],
      })
    )
      updated++;
    else continue;
    changed.push(r);
  }
  return { changed, imported, updated, unchanged: results.length - changed.length };
}
