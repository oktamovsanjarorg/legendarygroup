import { Inject, Injectable } from '@nestjs/common';
import type { GuardianCoverage } from '@lg/contracts';
import { type Database, enrollments } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { GroupsQueryService } from '../org/index.js';
import { guardiansOnBot } from './student-list-extras.js';

/**
 * F-01 (Q-9 a): «Ota-onasiz oʻquvchilar» — bugun guruhga yozilgan, ota-onasidan hech biri botda
 * boʻlmagan oʻquvchilar. Guruhlar roʻyxati — ustozda faqat oʻz guruhlari (guruh scope'i).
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
    if (visible.length === 0) return { total: 0, withoutParent: 0, groups: [] };
    const rows = await this.enrolledToday(visible.map((g) => g.id));
    const all = new Set<string>();
    const missing = new Set<string>();
    const perGroup = new Map<string, { total: number; missing: number }>();
    const onBot = new Set(await this.onBot(rows.map((r) => r.studentId)));
    for (const r of rows) {
      const g = perGroup.get(r.groupId) ?? { total: 0, missing: 0 };
      g.total += 1;
      all.add(r.studentId);
      if (!onBot.has(r.studentId)) {
        g.missing += 1;
        missing.add(r.studentId);
      }
      perGroup.set(r.groupId, g);
    }
    return {
      total: all.size,
      withoutParent: missing.size,
      groups: visible
        .map((g) => ({
          groupId: g.id,
          name: g.name,
          total: perGroup.get(g.id)?.total ?? 0,
          withoutParent: perGroup.get(g.id)?.missing ?? 0,
        }))
        .filter((g) => g.withoutParent > 0)
        .sort((a, b) => b.withoutParent - a.withoutParent || a.name.localeCompare(b.name)),
    };
  }

  /** Guruhdagi ota-onasiz oʻquvchilar (id) — QR varaq uchun. */
  async missingInGroup(groupId: string): Promise<string[]> {
    const rows = await this.enrolledToday([groupId]);
    const ids = [...new Set(rows.map((r) => r.studentId))];
    if (ids.length === 0) return [];
    const onBot = new Set(await this.onBot(ids));
    return ids.filter((id) => !onBot.has(id));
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

  private async onBot(ids: string[]): Promise<string[]> {
    if (ids.length === 0) return [];
    return guardiansOnBot(this.db, ids);
  }
}
