import type { NoticeAudience } from '@lg/contracts';
import { exactScore } from '@lg/domain';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type Database, guardians, studentGuardians, students, type TestRow } from '@lg/db';
import { and, eq, isNotNull, isNull } from 'drizzle-orm';
import { AuditService, SYSTEM_ACTOR } from '../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { NotificationsService } from '../notifications/index.js';
import { EventHandlers } from '../outbox/index.js';
import { gradeTest } from './attempts.logic.js';
import { AttemptsRepository } from './attempts.repository.js';
import { RaschKeepService } from './rasch-keep.service.js';
import { OnlineTestsRepository } from './online-tests.repository.js';
import { TestsRepository } from './tests.repository.js';

interface Recipient {
  userId: string;
  name: string;
  audience: NoticeAudience;
}

interface Changed {
  studentId: string;
  before: number | null;
  after: number;
}

/**
 * T-277 (BR-46): kalit o'zgarsa (tuzatildi yoki savol bekor qilindi) hamma yopilgan urinish yangi kalit bilan
 * qayta baholanadi. Idempotent: faqat eski versiya bilan baholanganlar; har biri o'z qulfida. Ball o'zgargan
 * natija — `test_results` versiyasi oshadi, eski ball auditda. Test e'lon qilingan bo'lsa (ota-ona eski natijani
 * ko'rgan) — o'quvchi va ota-onalariga faqat o'zgarganlar haqida xabar.
 */
@Injectable()
export class AttemptsRegradeService implements OnModuleInit {
  constructor(
    @Inject(EventHandlers) private readonly events: EventHandlers,
    @Inject(TestsRepository) private readonly tests: TestsRepository,
    @Inject(OnlineTestsRepository) private readonly keys: OnlineTestsRepository,
    @Inject(AttemptsRepository) private readonly repo: AttemptsRepository,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(RaschKeepService) private readonly rasch: RaschKeepService,
  ) {}

  onModuleInit(): void {
    this.events.on('OnlineTestKeyChanged', 'tests.regrade', async (e) => {
      await this.regrade(e.payload.testId);
    });
  }

  /** Qayta baholanganlar soni va ball o'zgarganlar. */
  async regrade(testId: string): Promise<{ regraded: number; changed: Changed[] }> {
    const test = await this.tests.findTestById(testId);
    if (!test || test.mode !== 'online') return { regraded: 0, changed: [] };
    const key = await this.keys.findKey(testId);
    const ids = await this.repo.staleIds(testId, test.keyVersion);
    const changed: Changed[] = [];
    for (const id of ids) {
      const one = await this.repo.withLocked(id, async (tx, attempt) => {
        // Qulfdan oldin boshqa ishchi baholab ulgurgan bo'lishi mumkin
        if ((attempt.keyVersion ?? 0) >= test.keyVersion) return null;
        const graded = gradeTest(test, key, attempt.answers);
        const r = await this.repo.regrade(tx, attempt, test.keyVersion, graded);
        if (!r.changed) return null;
        await this.audit.record(
          SYSTEM_ACTOR,
          {
            action: 'test.attempt.regrade',
            entity: 'test_attempt',
            entityId: attempt.id,
            before: { score: r.before, keyVersion: attempt.keyVersion },
            after: {
              score: exactScore(graded.score, graded.scoreMilli),
              keyVersion: test.keyVersion,
            },
          },
          tx,
        );
        const after = exactScore(graded.score, graded.scoreMilli);
        return { studentId: attempt.studentId, before: r.before, after };
      });
      if (one) changed.push(one);
    }
    await this.rasch.keep(testId);
    if (test.status === 'published') await this.notify(test, changed);
    return { regraded: ids.length, changed };
  }

  private async notify(test: TestRow, changed: readonly Changed[]): Promise<void> {
    for (const c of changed) {
      for (const to of await this.recipients(c.studentId)) {
        await this.notifications.notify({
          userId: to.userId,
          type: 'test_result_changed',
          audience: to.audience,
          branchId: test.branchId,
          dedupeKey: `test-regrade-${test.id}-${test.keyVersion}-${c.studentId}-${to.userId}`,
          payload: {
            night: 'defer',
            // Havola — `myres` (oʻquvchiga ham boradi, T-262).
            studentId: c.studentId,
            appLink: 'myres',
            testTitle: test.title,
            studentName: to.name,
            before: c.before ?? 0,
            after: c.after,
          },
        });
      }
    }
  }

  /** Botga ulangan ota-onalar va o'quvchining o'zi; ota-onasi ulanmagan bo'lsa ball unga ham ketmaydi (BR-52). */
  private async recipients(studentId: string): Promise<Recipient[]> {
    const [student] = await this.db
      .select({ userId: students.userId, name: students.fullName })
      .from(students)
      .where(and(eq(students.id, studentId), isNull(students.archivedAt)));
    if (!student) return [];
    const parents = await this.db
      .select({ userId: guardians.userId, notify: studentGuardians.notify })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(and(eq(studentGuardians.studentId, studentId), isNotNull(guardians.userId)));
    if (parents.length === 0) return [];
    const told = parents.filter((p) => p.notify); // «Xabar oladi» (T-191)
    const of = (userId: string | null, audience: NoticeAudience): Recipient[] =>
      userId ? [{ userId, name: student.name, audience }] : [];
    return [...of(student.userId, 'student'), ...told.flatMap((p) => of(p.userId, 'guardian'))];
  }
}
