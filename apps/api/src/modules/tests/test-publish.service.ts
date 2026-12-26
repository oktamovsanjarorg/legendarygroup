import { type Database, testAttempts, testResults, type TestRow, tests } from '@lg/db';
import type { Clock } from '@lg/domain';
import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { and, asc, eq, exists, isNull, notExists, or, type SQL, sql } from 'drizzle-orm';
import { type AuditContext, AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { OutboxService } from '../outbox/index.js';

const BATCH = 200;
const closesAt = sql`(${tests.settings} ->> 'closesAt')::timestamptz`;
/** Oxirgi eʼlondan keyin yozilgan natija (yoki hali eʼlon qilinmagan). */
const UNSENT = or(isNull(tests.publishedAt), sql`${testResults.createdAt} > ${tests.publishedAt}`);

/**
 * Test natijasini eʼlon qilish: «Natijalar», reyting va ota-onaga xabar shundan keyin (FR-GRD-5/6).
 * T-535: onlayn test yopilganda oʻzi eʼlon qilinadi — ilgari ustozda bunday tugma yoʻq edi va natija hech kimga
 * yetmasdi. Xabar takrorlanmaydi: `TestResultsNotifier` kaliti — test + oʻquvchi + ota-ona.
 */
@Injectable()
export class TestPublishService {
  private readonly logger = new Logger(TestPublishService.name);

  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  hasAny(testId: string): Promise<boolean> {
    return this.anyResult(testId);
  }

  /** Eʼlon qilingan onlayn testda keyin kelgan (ota-onaga ketmagan) natija bormi. */
  async hasUnsent(test: Pick<TestRow, 'id' | 'mode'>): Promise<boolean> {
    return test.mode === 'online' && this.anyResult(test.id, UNSENT);
  }

  /** Holat, vaqt va event — bitta tranzaksiyada. */
  async publish(test: Pick<TestRow, 'id' | 'publishedAt'>, ctx?: AuditContext): Promise<TestRow> {
    return this.db.transaction(async (tx) => {
      const now = this.clock.now();
      const [row] = await tx
        .update(tests)
        .set({ status: 'published', publishedAt: now, updatedAt: now })
        .where(eq(tests.id, test.id))
        .returning();
      if (!row) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
      await this.outbox.publish(
        'TestResultsPublished',
        { testId: row.id, groupId: row.groupId, title: row.title },
        tx,
      );
      if (ctx)
        await this.audit.record(
          ctx,
          {
            action: 'test.publish',
            entity: 'test',
            entityId: row.id,
            before: { publishedAt: test.publishedAt?.toISOString() ?? null },
            after: { publishedAt: now.toISOString() },
          },
          tx,
        );
      return row;
    });
  }

  /**
   * Cron: yopilgan, hech kim yechmayotgan onlayn testlar. Ustoz ochiq paytda oldindan yuborgan boʻlsa, yopilgach
   * yana bir marta — qolganlar uchun. Qayta ishga tushirish xavfsiz (`published_at` yangilanadi).
   */
  async publishClosed(): Promise<number> {
    const now = this.clock.now().toISOString();
    const due = await this.db
      .select({ id: tests.id, publishedAt: tests.publishedAt })
      .from(tests)
      .where(
        and(
          eq(tests.mode, 'online'),
          sql`${tests.settings} ->> 'opensAt' is not null`,
          sql`${closesAt} <= ${now}::timestamptz`,
          notExists(
            this.db
              .select({ one: sql`1` })
              .from(testAttempts)
              .where(and(eq(testAttempts.testId, tests.id), eq(testAttempts.status, 'started'))),
          ),
          exists(
            this.db
              .select({ one: sql`1` })
              .from(testResults)
              .where(
                and(
                  eq(testResults.testId, tests.id),
                  or(UNSENT, sql`${tests.publishedAt} < ${closesAt}`),
                ),
              ),
          ),
        ),
      )
      .orderBy(asc(tests.date))
      .limit(BATCH);
    for (const t of due) await this.publish(t, SYSTEM_ACTOR);
    if (due.length) this.logger.log(`Yopilgan ${due.length} ta test natijasi eʼlon qilindi`);
    return due.length;
  }

  private async anyResult(testId: string, extra?: SQL): Promise<boolean> {
    const [row] = await this.db
      .select({ id: testResults.id })
      .from(testResults)
      .innerJoin(tests, eq(tests.id, testResults.testId))
      .where(and(eq(testResults.testId, testId), extra))
      .limit(1);
    return !!row;
  }
}
