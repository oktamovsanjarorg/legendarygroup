import { Inject, Injectable } from '@nestjs/common';
import type { AttendanceMonthItem } from '@lg/contracts';
import { attendance, type Database, lessons } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, count, eq, gte, inArray, lte } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';

const MANAGERS = new Set(['admin', 'director']);

/**
 * Oʻquvchilar roʻyxati teglari: joriy oy (1-sanadan bugungacha) davomati, sahifa uchun bitta
 * soʻrov. Koʻrinmaydigan oʻquvchi (scope) — jimgina tushib qoladi.
 */
@Injectable()
export class AttendanceMonthService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
  ) {}

  async summary(user: RequestUser, ids: readonly string[]): Promise<AttendanceMonthItem[]> {
    const visible = await this.visible(user, ids);
    if (visible.length === 0) return [];
    const today = this.clock.today();
    const rows = await this.db
      .select({ studentId: attendance.studentId, status: attendance.status, n: count() })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(
        and(
          inArray(attendance.studentId, visible),
          gte(lessons.date, `${today.slice(0, 7)}-01`),
          lte(lessons.date, today),
        ),
      )
      .groupBy(attendance.studentId, attendance.status);
    return visible.map((studentId) => {
      const item = { studentId, present: 0, absent: 0, late: 0, excused: 0 };
      for (const r of rows) if (r.studentId === studentId) item[r.status] = r.n;
      return item;
    });
  }

  private async visible(user: RequestUser, ids: readonly string[]): Promise<string[]> {
    if (MANAGERS.has(user.role)) return [...ids];
    const ok = await Promise.all(
      ids.map((id) =>
        this.scope.assertVisible(user, id).then(
          () => id,
          () => null,
        ),
      ),
    );
    return ok.filter((id): id is string => id !== null);
  }
}
