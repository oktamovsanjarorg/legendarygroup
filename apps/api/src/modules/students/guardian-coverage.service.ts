import { Inject, Injectable } from '@nestjs/common';
import type { GuardianCoverage, ParentConnectStudent } from '@lg/contracts';
import { type Database, enrollments, students, users } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, gte, inArray, isNotNull, isNull, lte, or } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { GroupsQueryService } from '../org/index.js';
import { ParentInviteNoticeService } from './parent-invite-notice.service.js';
import { guardiansOnBot } from './student-list-extras.js';

/**
 * F-01 (Q-9 a): «Ota-onasi botda yoʻq» — bugun guruhga yozilgan, ota-onasidan hech biri botda
 * boʻlmagan oʻquvchilar. Ikki yoʻl: oʻzi botda bor (ota-onasini oʻzi ulaydi) va oʻzi ham yoʻq
 * (darsda guruh QR'i). Guruhlar — ustozda faqat oʻz guruhlari (guruh scope'i).
 */
@Injectable()
export class GuardianCoverageService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(ParentInviteNoticeService) private readonly notices: ParentInviteNoticeService,
  ) {}

  async coverage(user: RequestUser): Promise<GuardianCoverage> {
    const visible = await this.groups.list(user, { status: 'current' });
    const rows = visible.length ? await this.enrolledToday(visible.map((g) => g.id)) : [];
    const ids = [...new Set(rows.map((r) => r.studentId))];
    const parents = await this.parentsOnBot(ids);
    const without = ids.filter((id) => !parents.has(id));
    const self = await this.selfOnBot(without);
    const targets = await this.notices.targets(without);
    const offBot = new Set(without.filter((id) => !self.has(id)));
    const perGroup = new Map<string, number>();
    for (const r of rows)
      if (offBot.has(r.studentId)) perGroup.set(r.groupId, (perGroup.get(r.groupId) ?? 0) + 1);
    const lastSent = Math.max(0, ...targets.map((t) => t.askedAt?.getTime() ?? 0));
    return {
      total: ids.length,
      withoutParent: without.length,
      onBot: {
        count: targets.length,
        ready: targets.filter((t) => t.ready).length,
        lastSentAt: lastSent ? new Date(lastSent).toISOString() : null,
      },
      offBot: offBot.size,
      groups: visible
        .map((g) => ({ groupId: g.id, name: g.name, offBot: perGroup.get(g.id) ?? 0 }))
        .filter((g) => g.offBot > 0)
        .sort((a, b) => b.offBot - a.offBot || a.name.localeCompare(b.name)),
    };
  }

  /** «N bolaga yuborish»: koʻrinadigan guruhlardagi botda bor, ota-onasi yoʻqlarga. */
  async remind(user: RequestUser): Promise<number> {
    const visible = await this.groups.list(user, { status: 'current' });
    if (visible.length === 0) return 0;
    const rows = await this.enrolledToday(visible.map((g) => g.id));
    return this.notices.remind([...new Set(rows.map((r) => r.studentId))]);
  }

  /** Guruh oʻquvchilari: kim botda, kimning ota-onasi ulangan (QR oynasi shuni kuzatadi). */
  async groupStudents(groupId: string): Promise<ParentConnectStudent[]> {
    const ids = [...new Set((await this.enrolledToday([groupId])).map((r) => r.studentId))];
    if (ids.length === 0) return [];
    const parents = await this.parentsOnBot(ids);
    const self = await this.selfOnBot(ids);
    const rows = await this.db
      .select({ studentId: students.id, fullName: students.fullName })
      .from(students)
      .where(inArray(students.id, ids));
    return rows
      .map((r) => ({ ...r, onBot: self.has(r.studentId), parentOnBot: parents.has(r.studentId) }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }

  /** Guruhdagi ota-onasi botda yoʻq oʻquvchilar (id) — chop etiladigan varaq uchun. */
  async missingInGroup(groupId: string): Promise<string[]> {
    const ids = [...new Set((await this.enrolledToday([groupId])).map((r) => r.studentId))];
    const parents = await this.parentsOnBot(ids);
    return ids.filter((id) => !parents.has(id));
  }

  private enrolledToday(groupIds: string[]) {
    const day = this.clock.today();
    return this.db
      .select({ groupId: enrollments.groupId, studentId: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          inArray(enrollments.groupId, groupIds),
          lte(enrollments.startDate, day),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, day)),
          studentNotArchived(enrollments.studentId),
        ),
      );
  }

  private async parentsOnBot(ids: string[]): Promise<Set<string>> {
    return new Set(ids.length ? await guardiansOnBot(this.db, ids) : []);
  }

  private async selfOnBot(ids: string[]): Promise<Set<string>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .select({ id: students.id })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(and(inArray(students.id, ids), isNotNull(users.telegramId)));
    return new Set(rows.map((r) => r.id));
  }
}
