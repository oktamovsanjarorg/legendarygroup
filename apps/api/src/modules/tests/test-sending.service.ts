import type { StoredTestSettings, TestTargets } from '@lg/contracts';
import { type Database, type TestRow, tests, type Transaction } from '@lg/db';
import { type Clock, formatDateToYmd } from '@lg/domain';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { type AuditContext, AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { OutboxService } from '../outbox/index.js';
import { stateOf } from './online-tests.logic.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestAccessService } from './test-access.service.js';
import { TestTargetsRepository } from './test-targets.repository.js';
import { TestsRepository } from './tests.repository.js';

const BATCH = 200;
const hasQuestions = (t: TestRow) => t.fileId !== null || t.questions.length > 0;

/**
 * T-535: testni oluvchilarga yuborish, yopish va oluvchilarni oʻzgartirish. «Test ochildi» eventi faqat fayl, kalit
 * va oluvchi tayyor boʻlganda, oʻsha tranzaksiyada yoziladi — oʻquvchi savolsiz test koʻrmaydi.
 */
@Injectable()
export class TestSendingService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(TestTargetsRepository) private readonly targets: TestTargetsRepository,
    @Inject(TestAccessService) private readonly access: TestAccessService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** «Ochish»: qoralama yuboriladi, yopilgan test qayta ochiladi. Ochiq testda — oʻzgarishsiz. */
  async open(actor: RequestUser, id: string, ctx: AuditContext): Promise<void> {
    await this.access.loadOnline(actor, id);
    await this.tests.transaction(async (tx) => {
      const test = await this.locked(tx, id);
      const now = this.clock.now();
      // T-584: natijasi Exceldan kelgan qogʻoz test onlayn ochilmaydi.
      if (test.settings.paper) throw new ConflictException({ code: 'TEST_NOT_OPEN' });
      const state = stateOf(test.settings, now);
      if (state === 'open') return;
      if (state === 'draft') return this.send(tx, test, ctx);
      const { closesAt, ...rest } = test.settings;
      const later = closesAt && Date.parse(closesAt) > now.getTime() ? { closesAt } : {};
      await this.ready(tx, test, state === 'closed');
      await this.launch(tx, test, { ...rest, ...later, opensAt: now.toISOString() }, ctx);
    });
  }

  /** Qoralamani yuborish: rejalangan vaqti kelmagan boʻlsa — `scheduled`, xabar oʻsha vaqtda ketadi. */
  async send(tx: Transaction, test: TestRow, ctx: AuditContext): Promise<void> {
    await this.ready(tx, test, false);
    const { plannedAt, ...settings } = test.settings;
    const now = this.clock.now();
    const planned = plannedAt ? new Date(plannedAt) : now;
    const opensAt = planned > now ? planned : now;
    if (settings.closesAt && Date.parse(settings.closesAt) <= opensAt.getTime())
      throw new BadRequestException({ code: 'TEST_CLOSES_IN_PAST' });
    await this.launch(tx, test, { ...settings, opensAt: opensAt.toISOString() }, ctx);
  }

  async close(actor: RequestUser, id: string): Promise<void> {
    const { test } = await this.access.loadOnline(actor, id);
    const now = this.clock.now();
    const state = stateOf(test.settings, now);
    if (state === 'draft') throw new ConflictException({ code: 'TEST_NOT_OPEN' });
    if (state === 'closed') return;
    await this.tests.updateTest(id, {
      settings: { ...test.settings, closesAt: now.toISOString() },
    });
  }

  /**
   * Oluvchilarni almashtirish. Ochiq testda yangilariga xabar ketadi (eskilariga takrorlanmaydi — dedupe);
   * ishlab boʻlgan oʻquvchini olib tashlab boʻlmaydi — natijasi egasiz qoladi.
   */
  async setTargets(
    actor: RequestUser,
    id: string,
    req: TestTargets,
    ctx: AuditContext,
  ): Promise<void> {
    const access = await this.access.load(actor, id);
    const next = await this.access.resolveTargets(actor, req, access);
    await this.tests.transaction(async (tx) => {
      const test = await this.locked(tx, id);
      const state = stateOf(test.settings, this.clock.now());
      const sent = test.mode === 'online' ? state !== 'draft' : test.status === 'published';
      if (sent && next.groupIds.length + next.studentIds.length === 0)
        throw new ConflictException({ code: 'TEST_NO_TARGETS' });
      await this.replaceTargets(tx, id, next);
      await this.audit.record(
        ctx,
        {
          action: 'test.targets.set',
          entity: 'test',
          entityId: id,
          before: this.ids(access.visible, access.hidden),
          after: { ...next },
        },
        tx,
      );
      if (test.mode === 'online' && state === 'open') await this.announce(tx, test);
    });
  }

  /** Urinishi bor oʻquvchi oluvchilar roʻyxatidan chiqib qolsa — 409, hech narsa oʻzgarmaydi. */
  async replaceTargets(tx: Transaction, id: string, next: TestTargets): Promise<void> {
    const before = await this.targets.attemptedReceivers(tx, id);
    await this.targets.replace(tx, id, next);
    if ((await this.targets.attemptedReceivers(tx, id)) < before)
      throw new ConflictException({ code: 'TEST_TARGET_HAS_ATTEMPT' });
  }

  /** Cron: vaqti kelgan rejalangan testlar — xabar bir marta (`notifiedAt`). */
  async announceScheduled(): Promise<number> {
    const now = this.clock.now();
    const at = (key: string) => sql`(${tests.settings} ->> ${key})::timestamptz`;
    const due = await this.db
      .select({ id: tests.id })
      .from(tests)
      .where(
        and(
          eq(tests.mode, 'online'),
          sql`${at('opensAt')} <= ${now.toISOString()}::timestamptz`,
          isNull(at('notifiedAt')),
          sql`coalesce(${at('closesAt')}, 'infinity') > ${now.toISOString()}::timestamptz`,
        ),
      )
      .limit(BATCH);
    for (const { id } of due)
      await this.tests.transaction(async (tx) => {
        const test = await this.locked(tx, id);
        if (test.settings.notifiedAt || stateOf(test.settings, now) !== 'open') return;
        const settings = { ...test.settings, notifiedAt: now.toISOString() };
        await this.tests.updateTest(id, { settings }, tx);
        await this.announce(tx, { ...test, settings });
        await this.record(tx, test, settings, SYSTEM_ACTOR);
      });
    return due.length;
  }

  private async launch(
    tx: Transaction,
    test: TestRow,
    settings: StoredTestSettings & { opensAt: string },
    ctx: AuditContext,
  ): Promise<void> {
    const now = this.clock.now();
    const opens = new Date(settings.opensAt);
    const { notifiedAt: _old, ...rest } = settings;
    const next = opens > now ? rest : { ...rest, notifiedAt: now.toISOString() };
    const row = await this.tests.updateTest(
      test.id,
      { settings: next, ...(test.settings.opensAt ? {} : { date: formatDateToYmd(opens) }) },
      tx,
    );
    if (row && opens <= now) await this.announce(tx, row);
    await this.record(tx, test, next, ctx);
  }

  private async announce(tx: Transaction, t: TestRow): Promise<void> {
    await this.outbox.publish(
      'OnlineTestOpened',
      { testId: t.id, groupId: t.groupId, title: t.title, closesAt: t.settings.closesAt ?? null },
      tx,
    );
  }

  /** Kalit toʻliq, savol bor (fayl yoki matnli), kamida bitta oluvchi. */
  private async ready(tx: Transaction, test: TestRow, reopening: boolean): Promise<void> {
    const keyCount = await this.keys.keyCount(test.id, tx);
    if (keyCount !== test.questionCount)
      throw new ConflictException({ code: 'KEY_INCOMPLETE', details: { keyCount } });
    if (!reopening && !hasQuestions(test))
      throw new ConflictException({ code: 'TEST_FILE_REQUIRED' });
    if ((await this.targets.list([test.id], tx)).length === 0)
      throw new ConflictException({ code: 'TEST_NO_TARGETS' });
  }

  private async locked(tx: Transaction, id: string): Promise<TestRow> {
    const test = await this.tests.lockTest(tx, id);
    if (!test) throw new NotFoundException({ code: 'TEST_NOT_FOUND' });
    return test;
  }

  private async record(
    tx: Transaction,
    test: TestRow,
    settings: StoredTestSettings,
    ctx: AuditContext,
  ): Promise<void> {
    const { opensAt = null, closesAt = null } = settings;
    await this.audit.record(
      ctx,
      {
        action: 'test.online.open',
        entity: 'test',
        entityId: test.id,
        before: { opensAt: test.settings.opensAt ?? null },
        after: { opensAt, closesAt },
      },
      tx,
    );
  }

  private ids(...rows: { groupId: string | null; studentId: string | null }[][]) {
    const all = rows.flat();
    return {
      groupIds: all.flatMap((r) => r.groupId ?? []),
      studentIds: all.flatMap((r) => r.studentId ?? []),
    };
  }
}
