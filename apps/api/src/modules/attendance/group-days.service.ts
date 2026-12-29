import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { GroupLessonDay, GroupLessonDays } from '@lg/contracts';
import { attendance, type Database, enrollments, groups, lessons } from '@lg/db';
import { type Clock, hhmm, tashkentInstant } from '@lg/domain';
import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { GroupScopeService } from '../org/index.js';

/** Eng oxirgi shuncha dars: haftada 6 kunlik guruhda ham uch yildan ortiq. */
const MAX_LESSONS = 1000;

interface Row {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  marked: boolean;
  expected: boolean;
}

function stateOf(r: Row, now: Date): GroupLessonDay['state'] {
  if (r.status === 'cancelled') return 'cancelled';
  if (r.marked) return 'marked';
  return r.expected && tashkentInstant(r.date, r.startTime) <= now ? 'unmarked' : 'idle';
}

/**
 * MT-02 sana tanlash (T-566): guruhning bugungacha boʻlgan darslari. Kim koʻrishi —
 * `AttendanceService.assertLessonAccess` bilan bir xil: Admin/Director — hammasi, Ustoz — oʻz
 * guruhi, oʻrinbosar — faqat oʻz bugungi darsi.
 */
@Injectable()
export class GroupDaysService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
  ) {}

  async days(user: RequestUser, groupId: string): Promise<GroupLessonDays> {
    const today = this.clock.today();
    const visible = await this.groupScope.isVisible(user, groupId);
    const own = visible ? undefined : and(eq(lessons.teacherId, user.id), gte(lessons.date, today));
    const rows = await this.db
      .select({
        id: lessons.id,
        date: lessons.date,
        startTime: lessons.startTime,
        endTime: lessons.endTime,
        status: lessons.status,
        // Bitta jadvalli select'da drizzle ustunni jadval nomisiz yozadi — ichki soʻrovda nom shart.
        marked: sql<boolean>`exists (select 1 from ${attendance} a
          where a.lesson_id = lessons.id and ${studentNotArchived(sql`a.student_id`)})`,
        expected: sql<boolean>`exists (select 1 from ${enrollments} e
          where e.group_id = lessons.group_id and e.start_date <= lessons.date
          and (e.end_date is null or e.end_date >= lessons.date)
          and ${studentNotArchived(sql`e.student_id`)})`,
      })
      .from(lessons)
      .where(and(eq(lessons.groupId, groupId), lte(lessons.date, today), own))
      .orderBy(desc(lessons.date), desc(lessons.startTime))
      .limit(MAX_LESSONS);
    const [group] = await this.db
      .select({ name: groups.name })
      .from(groups)
      .where(eq(groups.id, groupId));
    if (!group || (!visible && rows.length === 0))
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const now = this.clock.now();
    return {
      groupId,
      groupName: group.name,
      lessons: rows.reverse().map((r) => ({
        id: r.id,
        date: r.date,
        startTime: hhmm(r.startTime),
        endTime: hhmm(r.endTime),
        state: stateOf(r, now),
      })),
    };
  }
}
