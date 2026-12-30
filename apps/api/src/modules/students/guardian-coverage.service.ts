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
import { guardiansOnBot } from './student-list-extras.js';

/**
 * F-01 (Q-9 a): «Ota-onasi botda yoʻq» — bugun guruhga yozilgan, ota-onasidan hech biri botda
 * boʻlmagan oʻquvchilar. Guruhlar — ustozda faqat oʻz guruhlari (guruh scope'i).
 */
@Injectable()
export class GuardianCoverageService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
  ) {}

  async coverage(user: RequestUser): Promise<GuardianCoverage> {
    const visible = await this.groups.list(user, { status: 'current' });
    const rows = visible.length ? await this.enrolledToday(visible.map((g) => g.id)) : [];
    const ids = [...new Set(rows.map((r) => r.studentId))];
    const parents = await this.parentsOnBot(ids);
    const without = ids.filter((id) => !parents.has(id));
    const self = await this.selfOnBot(without);
    const groups = visible
      .map((g) => ({
        groupId: g.id,
        name: g.name,
        offBot: rows.filter(
          (r) => r.groupId === g.id && !parents.has(r.studentId) && !self.has(r.studentId),
        ).length,
      }))
      .filter((g) => g.offBot > 0)
      .sort((a, b) => b.offBot - a.offBot || a.name.localeCompare(b.name));
    const names = new Map(visible.map((g) => [g.id, g.name]));
    const students = (await this.namesOf(without)).map((s) => ({
      ...s,
      groups: rows
        .filter((r) => r.studentId === s.studentId)
        .map((r) => names.get(r.groupId) ?? '')
        .sort((a, b) => a.localeCompare(b)),
    }));
    return { total: ids.length, withoutParent: without.length, groups, students };
  }

  /** Guruh oʻquvchilari: oxirgi kirgan birinchi (QR sahifasi shuni kuzatadi). */
  async groupStudents(groupId: string): Promise<ParentConnectStudent[]> {
    const ids = [...new Set((await this.enrolledToday([groupId])).map((r) => r.studentId))];
    const parents = await this.parentsOnBot(ids);
    const self = await this.selfOnBot(ids);
    // Akkaunt odatda botga kirgan paytda ochiladi — tartib shundan
    const joinedAt = (id: string) => self.get(id)?.getTime() ?? 0;
    return (await this.namesOf(ids))
      .sort((a, b) => joinedAt(b.studentId) - joinedAt(a.studentId))
      .map((r) => ({ ...r, onBot: self.has(r.studentId), parentOnBot: parents.has(r.studentId) }));
  }

  /** Ism tartibida. */
  private async namesOf(ids: string[]) {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ studentId: students.id, fullName: students.fullName })
      .from(students)
      .where(inArray(students.id, ids));
    return rows.sort((a, b) => a.fullName.localeCompare(b.fullName));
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

  /** Botdagi oʻquvchilar: `id` → akkaunt ochilgan vaqt. */
  private async selfOnBot(ids: string[]): Promise<Map<string, Date>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ id: students.id, at: users.createdAt })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(and(inArray(students.id, ids), isNotNull(users.telegramId)));
    return new Map(rows.map((r) => [r.id, r.at]));
  }
}
