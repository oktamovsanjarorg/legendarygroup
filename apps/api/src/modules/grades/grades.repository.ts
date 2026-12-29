import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  enrollments,
  grades,
  type GradeRow,
  groups,
  lessons,
  type NewGradeRow,
  type NewTeacherCommentRow,
  students,
  teacherComments,
  type TeacherCommentRow,
  type Transaction,
  users,
} from '@lg/db';
import { and, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { StudentGradesQueryInput } from '@lg/contracts';
import type { Clock } from '@lg/domain';
import type { GroupScopeService } from '../org/index.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';

export interface EnrichedGradeRow extends GradeRow {
  studentName: string;
  studentCode: number;
  createdByName: string;
}

export interface EnrichedCommentRow extends TeacherCommentRow {
  studentName: string;
  groupName: string;
  createdByName: string;
  lessonDate?: string;
}

type GroupIds = ReturnType<GroupScopeService['activeAssignments']>;

@Injectable()
export class GradesRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async findLessonWithGroup(lessonId: string) {
    const [row] = await this.db
      .select({
        id: lessons.id,
        groupId: lessons.groupId,
        groupName: groups.name,
        date: lessons.date,
        teacherId: lessons.teacherId,
        status: lessons.status,
        gradingConfig: groups.gradingConfig,
      })
      .from(lessons)
      .innerJoin(groups, eq(groups.id, lessons.groupId))
      .where(eq(lessons.id, lessonId));
    return row ?? null;
  }

  async findGradesForLesson(lessonId: string): Promise<EnrichedGradeRow[]> {
    const rows = await this.db
      .select({
        record: grades,
        studentName: students.fullName,
        studentCode: students.code,
        createdByName: users.fullName,
      })
      .from(grades)
      .innerJoin(students, eq(students.id, grades.studentId))
      .innerJoin(users, eq(users.id, grades.createdBy))
      .where(eq(grades.lessonId, lessonId))
      .orderBy(students.fullName);

    return rows.map((r) => ({
      ...r.record,
      studentName: r.studentName,
      studentCode: Number(r.studentCode),
      createdByName: r.createdByName,
    }));
  }

  async findCommentsForLesson(lessonId: string): Promise<EnrichedCommentRow[]> {
    const rows = await this.db
      .select({
        record: teacherComments,
        studentName: students.fullName,
        groupName: groups.name,
        createdByName: users.fullName,
      })
      .from(teacherComments)
      .innerJoin(students, eq(students.id, teacherComments.studentId))
      .innerJoin(groups, eq(groups.id, teacherComments.groupId))
      .innerJoin(users, eq(users.id, teacherComments.createdBy))
      .where(eq(teacherComments.lessonId, lessonId))
      .orderBy(desc(teacherComments.createdAt));

    return rows.map((r) => ({
      ...r.record,
      studentName: r.studentName,
      groupName: r.groupName,
      createdByName: r.createdByName,
    }));
  }

  transaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
  }

  /** BR-32: dars sanasida guruhda bo'lgan o'quvchilar (berilganlar ichidan). */
  async enrolledOn(groupId: string, date: string, studentIds: string[]): Promise<Set<string>> {
    if (studentIds.length === 0) return new Set();
    const rows = await this.db
      .selectDistinct({ id: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          eq(enrollments.groupId, groupId),
          inArray(enrollments.studentId, studentIds),
          lte(enrollments.startDate, date),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, date)),
        ),
      );
    return new Set(rows.map((r) => r.id));
  }

  async upsertGradesBatch(tx: Transaction, records: NewGradeRow[]): Promise<void> {
    for (const rec of records) {
      await tx
        .insert(grades)
        .values(rec)
        .onConflictDoUpdate({
          target: [grades.lessonId, grades.studentId, grades.kind],
          set: { value: rec.value, createdBy: rec.createdBy, updatedAt: this.clock.now() },
        });
    }
  }

  /**
   * Izoh — qo'shiladi (tarix). Idempotent: shu darsda shu muallifning o'quvchiga aynan shu
   * matnli izohi bo'lsa — qayta yozilmaydi (offline navbat javob yo'qolgach qayta yuboradi).
   */
  async insertCommentsBatch(
    tx: Transaction,
    records: NewTeacherCommentRow[],
  ): Promise<{ id: string; visibility: string }[]> {
    const lessonIds = [...new Set(records.flatMap((r) => (r.lessonId ? [r.lessonId] : [])))];
    if (records.length === 0) return [];
    const existing =
      lessonIds.length === 0
        ? []
        : await tx
            .select({
              lessonId: teacherComments.lessonId,
              studentId: teacherComments.studentId,
              createdBy: teacherComments.createdBy,
              text: teacherComments.text,
            })
            .from(teacherComments)
            .where(inArray(teacherComments.lessonId, lessonIds));
    const key = (r: Pick<NewTeacherCommentRow, 'lessonId' | 'studentId' | 'createdBy' | 'text'>) =>
      JSON.stringify([r.lessonId ?? null, r.studentId, r.createdBy, r.text]);
    const seen = new Set(existing.map(key));
    const fresh = records.filter((r) => !seen.has(key(r)) && Boolean(seen.add(key(r))));
    if (fresh.length === 0) return [];
    return tx
      .insert(teacherComments)
      .values(fresh)
      .returning({ id: teacherComments.id, visibility: teacherComments.visibility });
  }

  /** `within` — faqat shu guruhlardagi (ustozning biriktirishlari). */
  async findStudentGrades(q: StudentGradesQueryInput, within?: GroupIds) {
    const { studentId, groupId, from, to } = q;
    const conds = [eq(grades.studentId, studentId)];
    if (within) conds.push(inArray(lessons.groupId, within));
    if (groupId) conds.push(eq(lessons.groupId, groupId));
    if (from) conds.push(gte(lessons.date, from));
    if (to) conds.push(lte(lessons.date, to));

    return this.db
      .select({
        id: grades.id,
        lessonId: grades.lessonId,
        date: lessons.date,
        groupName: groups.name,
        kind: grades.kind,
        value: grades.value,
        createdAt: grades.createdAt,
      })
      .from(grades)
      .innerJoin(lessons, eq(lessons.id, grades.lessonId))
      .innerJoin(groups, eq(groups.id, lessons.groupId))
      .where(and(...conds))
      .orderBy(desc(lessons.date));
  }

  async findStudentComments(studentId: string, isStaff: boolean, within?: GroupIds) {
    const conds = [eq(teacherComments.studentId, studentId)];
    if (within) conds.push(inArray(teacherComments.groupId, within));
    if (!isStaff) {
      conds.push(eq(teacherComments.visibility, 'guardian'));
    }

    return this.db
      .select({
        id: teacherComments.id,
        text: teacherComments.text,
        visibility: teacherComments.visibility,
        groupName: groups.name,
        createdAt: teacherComments.createdAt,
        createdByName: users.fullName,
      })
      .from(teacherComments)
      .innerJoin(groups, eq(groups.id, teacherComments.groupId))
      .innerJoin(users, eq(users.id, teacherComments.createdBy))
      .where(and(...conds))
      .orderBy(desc(teacherComments.createdAt));
  }
}
