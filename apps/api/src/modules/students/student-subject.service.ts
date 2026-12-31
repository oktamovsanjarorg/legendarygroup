import { Inject, Injectable } from '@nestjs/common';
import { type Database, enrollments, groups, students } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface StudentSubject {
  studentId: string;
  studentName: string;
  groupName: string | null;
}

/** «Kim va qaysi guruh» — boshqa modullar uchun (masalan, tasdiqlash so'rovi), faqat o'qiladi. */
@Injectable()
export class StudentSubjectService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** O'quvchi ID → ismi va hozirgi guruh(lar)i. */
  async byStudent(ids: readonly string[]): Promise<Map<string, StudentSubject>> {
    if (ids.length === 0) return new Map();
    const today = this.clock.today();
    const rows = await this.db
      .select({ id: students.id, studentName: students.fullName, groupName: groups.name })
      .from(students)
      .leftJoin(
        enrollments,
        and(
          eq(enrollments.studentId, students.id),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
        ),
      )
      .leftJoin(groups, eq(groups.id, enrollments.groupId))
      .where(inArray(students.id, [...ids]))
      .orderBy(groups.name);
    const found = new Map<string, StudentSubject>();
    for (const r of rows) {
      const names = [found.get(r.id)?.groupName, r.groupName].filter(Boolean).join(', ');
      found.set(r.id, { studentId: r.id, studentName: r.studentName, groupName: names || null });
    }
    return found;
  }

  /** Guruhga yozilish ID → o'quvchi ismi va shu guruh. */
  async byEnrollment(ids: readonly string[]): Promise<Map<string, StudentSubject>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({
        id: enrollments.id,
        studentId: students.id,
        studentName: students.fullName,
        groupName: groups.name,
      })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(inArray(enrollments.id, [...ids]));
    return new Map(rows.map((r) => [r.id, r]));
  }
}
