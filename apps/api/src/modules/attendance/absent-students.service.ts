import { Inject, Injectable } from '@nestjs/common';
import { attendance, type Database, lessons } from '@lg/db';
import { and, eq, inArray } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

const CAME = new Set(['present', 'late']);

/** Boshqa modullar uchun (tests, T-556): shu kuni darsga kelmagan oʻquvchilar. */
@Injectable()
export class AbsentStudentsService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /**
   * Belgilangan darslarining hech birida boʻlmaganlar (sababli ham). Davomat olinmagan boʻlsa — hech kim.
   * `groupIds` berilsa faqat shu guruhlar darslari qaraladi, boʻsh boʻlsa — hammasi.
   */
  async on(o: {
    date: string;
    studentIds: readonly string[];
    groupIds: readonly string[];
  }): Promise<Set<string>> {
    if (o.studentIds.length === 0) return new Set();
    const rows = await this.db
      .select({ studentId: attendance.studentId, status: attendance.status })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(
        and(
          eq(lessons.date, o.date),
          inArray(attendance.studentId, [...o.studentIds]),
          o.groupIds.length > 0 ? inArray(lessons.groupId, [...o.groupIds]) : undefined,
        ),
      );
    const came = new Set(rows.filter((r) => CAME.has(r.status)).map((r) => r.studentId));
    return new Set(rows.map((r) => r.studentId).filter((id) => !came.has(id)));
  }
}
