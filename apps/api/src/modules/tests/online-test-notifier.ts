import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type Database, enrollments, students, testAttempts, tests } from '@lg/db';
import type { Clock } from '@lg/domain';
import { formatDate, formatTime } from '@lg/i18n';
import { and, eq, gte, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { CronJobs } from '../../common/scheduler/cron-jobs.js';
import { NotificationsService } from '../notifications/index.js';
import { EventHandlers } from '../outbox/index.js';

/** Muddat tugashiga shuncha qolganda eslatma (T-276). */
export const REMINDER_BEFORE_MS = 60 * 60_000;

interface OnlineTest {
  id: string;
  branchId: string;
  groupId: string;
  title: string;
  closesAt: string | null;
  timeLimitMin: number | null;
}

/** «13-dekabr, 18:00» (Toshkent). */
const deadline = (iso: string) =>
  `${formatDate(new Date(iso), { withYear: false })}, ${formatTime(new Date(iso))}`;

/**
 * T-276 (F9): onlayn test xabarlari o'quvchiga. Ochilganda — guruhdagi botga ulangan o'quvchilarga; muddat
 * tugashiga 1 soat qolganda — hali topshirmaganlarga. Natija ota-onaga mavjud e'lon oqimidan ketadi
 * (`TestResultsPublished` → TestResultsNotifier). Idempotent: dedupe kaliti test + o'quvchi.
 */
@Injectable()
export class OnlineTestNotifier implements OnModuleInit {
  constructor(
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(CronJobs) private readonly cron: CronJobs,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.events.on('OnlineTestOpened', 'tests.online-opened', async (e) => {
      await this.notifyOpened(e.payload.testId);
    });
    this.cron.register({
      id: 'tests.online-reminder',
      pattern: '*/5 * * * *',
      run: async () => {
        await this.remind();
      },
    });
  }

  async notifyOpened(testId: string): Promise<number> {
    const [test] = await this.onlineTests(eq(tests.id, testId));
    if (!test) return 0;
    const users = await this.studentUsers(test.groupId);
    for (const u of users)
      await this.notifications.notify({
        userId: u.userId,
        type: 'online_test_opened',
        branchId: test.branchId,
        dedupeKey: `online-test-opened-${test.id}-${u.studentId}`,
        payload: {
          testTitle: test.title,
          deadline: test.closesAt ? deadline(test.closesAt) : null,
          timeLimitMin: test.timeLimitMin,
          appLink: `otst_${test.id}`,
        },
      });
    return users.length;
  }

  /** Muddati keyingi 1 soat ichida tugaydigan ochiq testlar; topshirgan (yoki muddati o'tgan) o'quvchiga yo'q. */
  async remind(): Promise<number> {
    const now = this.clock.now();
    const until = new Date(now.getTime() + REMINDER_BEFORE_MS);
    const closes = sql`(${tests.settings} ->> 'closesAt')::timestamptz`;
    const due = await this.onlineTests(
      and(
        isNotNull(sql`${tests.settings} ->> 'opensAt'`),
        sql`${closes} > ${now.toISOString()}::timestamptz`,
        sql`${closes} <= ${until.toISOString()}::timestamptz`,
      ),
    );
    let sent = 0;
    for (const test of due) sent += await this.remindTest(test);
    return sent;
  }

  private async remindTest(test: OnlineTest): Promise<number> {
    const users = await this.studentUsers(test.groupId);
    if (users.length === 0 || !test.closesAt) return 0;
    const done = await this.db
      .select({ studentId: testAttempts.studentId })
      .from(testAttempts)
      .where(
        and(
          eq(testAttempts.testId, test.id),
          inArray(testAttempts.status, ['submitted', 'expired']),
        ),
      );
    const finished = new Set(done.map((d) => d.studentId));
    const pending = users.filter((u) => !finished.has(u.studentId));
    for (const u of pending)
      await this.notifications.notify({
        userId: u.userId,
        type: 'online_test_reminder',
        branchId: test.branchId,
        dedupeKey: `online-test-reminder-${test.id}-${u.studentId}`,
        payload: {
          testTitle: test.title,
          deadline: formatTime(new Date(test.closesAt)),
          appLink: `otst_${test.id}`,
        },
      });
    return pending.length;
  }

  private async onlineTests(where: ReturnType<typeof and>): Promise<OnlineTest[]> {
    const rows = await this.db
      .select({
        id: tests.id,
        branchId: tests.branchId,
        groupId: tests.groupId,
        title: tests.title,
        settings: tests.settings,
      })
      .from(tests)
      .where(and(eq(tests.mode, 'online'), where));
    return rows.map((r) => ({
      ...r,
      closesAt: r.settings.closesAt ?? null,
      timeLimitMin: r.settings.timeLimitMin ?? null,
    }));
  }

  /** Bugun guruhda faol, arxivlanmagan, botga (foydalanuvchiga) ulangan o'quvchilar. */
  private async studentUsers(groupId: string): Promise<{ studentId: string; userId: string }[]> {
    const today = this.clock.today();
    const rows = await this.db
      .select({ studentId: students.id, userId: students.userId })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
          isNull(students.archivedAt),
          isNotNull(students.userId),
        ),
      );
    return rows.flatMap((r) => (r.userId ? [{ studentId: r.studentId, userId: r.userId }] : []));
  }
}
