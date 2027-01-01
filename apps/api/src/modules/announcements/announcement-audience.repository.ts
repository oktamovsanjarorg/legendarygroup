import { Inject, Injectable } from '@nestjs/common';
import type { NoticeAudience } from '@lg/contracts';
import {
  type Database,
  enrollments,
  groupTeachers,
  groups,
  guardians,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { and, eq, gte, inArray, isNotNull, isNull, lte, or } from 'drizzle-orm';
import { studentNotArchived } from '../../common/db/archive.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface AudienceRecipient {
  userId: string;
  guardianName: string;
  phone: string | null;
  studentNames: string[];
  branchId: string;
}

/** E'lon auditoriyasi so'rovlari (kim oladi). */
@Injectable()
export class AnnouncementAudienceRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** Q-62: e'lonni faqat guruhning bugungi asosiy (`main`) ustozi yuboradi. */
  async isMainTeacher(teacherUserId: string, groupId: string, today: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: groupTeachers.groupId })
      .from(groupTeachers)
      .where(
        and(
          eq(groupTeachers.teacherId, teacherUserId),
          eq(groupTeachers.groupId, groupId),
          eq(groupTeachers.role, 'main'),
          lte(groupTeachers.fromDate, today),
          or(isNull(groupTeachers.toDate), gte(groupTeachers.toDate, today)),
        ),
      );
    return Boolean(row);
  }

  /** O'quvchilarning botga ulangan (foydalanuvchisi bor) ota-onalari. */
  async guardiansOf(studentIds: string[]): Promise<AudienceRecipient[]> {
    if (studentIds.length === 0) return [];
    const rows = await this.db
      .select({
        userId: guardians.userId,
        guardianName: guardians.fullName,
        phone: guardians.phone,
        studentName: students.fullName,
        branchId: guardians.branchId,
      })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .innerJoin(students, eq(students.id, studentGuardians.studentId))
      .where(
        and(
          inArray(studentGuardians.studentId, studentIds),
          eq(studentGuardians.notify, true),
          isNotNull(guardians.userId),
          isNull(students.archivedAt),
        ),
      );
    return this.groupAudienceRows(rows);
  }

  /** O'quvchilarning o'zi (botga ulangan — `students.user_id`). */
  async studentsOf(studentIds: string[]): Promise<AudienceRecipient[]> {
    if (studentIds.length === 0) return [];
    const rows = await this.db
      .select({
        userId: students.userId,
        name: students.fullName,
        phone: users.phone,
        branchId: students.branchId,
      })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(and(inArray(students.id, studentIds), isNull(students.archivedAt)));
    return rows.flatMap((r) =>
      r.userId
        ? [
            {
              userId: r.userId,
              guardianName: r.name,
              phone: r.phone,
              studentNames: [r.name],
              branchId: r.branchId,
            },
          ]
        : [],
    );
  }

  /** Har foydalanuvchi kim: o'quvchining o'zi, ota-ona yoki ikkalasi ham. */
  async sidesAmong(userIds: string[]): Promise<Map<string, Set<NoticeAudience>>> {
    const sides = new Map<string, Set<NoticeAudience>>();
    if (userIds.length === 0) return sides;
    const add = (side: NoticeAudience, rows: { userId: string | null }[]) => {
      for (const { userId } of rows)
        if (userId) sides.set(userId, (sides.get(userId) ?? new Set()).add(side));
    };
    const asStudent = { userId: students.userId };
    add(
      'student',
      await this.db.select(asStudent).from(students).where(inArray(students.userId, userIds)),
    );
    const asGuardian = { userId: guardians.userId };
    add(
      'guardian',
      await this.db.select(asGuardian).from(guardians).where(inArray(guardians.userId, userIds)),
    );
    return sides;
  }

  /** Hali chiqmagan (chiqish kuni bugundan oldin emas) a'zolar; `any` — filial/fan bo'yicha. */
  async enrolledStudentIds(
    by: { groupIds: string[] } | { courseId: string } | { any: true },
    today: string,
    filter: { place?: string | null; subject?: string | null } = {},
  ): Promise<string[]> {
    const target =
      'groupIds' in by
        ? inArray(groups.id, by.groupIds)
        : 'courseId' in by
          ? eq(groups.courseId, by.courseId)
          : undefined;
    const rows = await this.db
      .selectDistinct({ studentId: enrollments.studentId })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(
        and(
          target,
          filter.place ? eq(groups.place, filter.place) : undefined,
          filter.subject ? eq(groups.subject, filter.subject) : undefined,
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
          studentNotArchived(enrollments.studentId),
        ),
      );
    return rows.map((r) => r.studentId);
  }

  async activeStudentIds(branchId: string): Promise<string[]> {
    const rows = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.branchId, branchId), isNull(students.archivedAt)));
    return rows.map((r) => r.id);
  }

  private groupAudienceRows(
    rows: Array<{
      userId: string | null;
      guardianName: string;
      phone: string;
      studentName: string;
      branchId: string;
    }>,
  ): AudienceRecipient[] {
    const map = new Map<string, AudienceRecipient>();
    for (const r of rows) {
      if (!r.userId) continue;
      const existing = map.get(r.userId);
      if (existing) {
        if (!existing.studentNames.includes(r.studentName)) {
          existing.studentNames.push(r.studentName);
        }
      } else {
        map.set(r.userId, {
          userId: r.userId,
          guardianName: r.guardianName,
          phone: r.phone,
          studentNames: [r.studentName],
          branchId: r.branchId,
        });
      }
    }
    return Array.from(map.values());
  }
}
