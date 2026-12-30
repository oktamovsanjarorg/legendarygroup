import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  enrollments,
  groups,
  oralCheckMarks,
  oralChecks,
  students,
  type Transaction,
} from '@lg/db';
import { and, asc, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface OralMarkRecord {
  studentId: string;
  passed: boolean;
  note: string | null;
}

/** T-319 savol-javob jadvallari (`oral_checks`, `oral_check_marks`). */
@Injectable()
export class OralRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  transaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(fn);
  }

  async group(groupId: string) {
    const [row] = await this.db
      .select({ id: groups.id, name: groups.name, branchId: groups.branchId })
      .from(groups)
      .where(eq(groups.id, groupId));
    return row ?? null;
  }

  async check(id: string) {
    const [row] = await this.db
      .select({
        id: oralChecks.id,
        groupId: oralChecks.groupId,
        groupName: groups.name,
        topic: oralChecks.topic,
        date: oralChecks.date,
      })
      .from(oralChecks)
      .innerJoin(groups, eq(groups.id, oralChecks.groupId))
      .where(eq(oralChecks.id, id));
    return row ?? null;
  }

  /** Sanada guruhda bo'lgan (arxivda emas) o'quvchilar, ism bo'yicha. */
  roster(groupId: string, date: string) {
    return this.db
      .selectDistinct({ studentId: students.id, fullName: students.fullName, code: students.code })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .where(
        and(
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, date),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, date)),
          isNull(students.archivedAt),
        ),
      )
      .orderBy(asc(students.fullName));
  }

  marks(checkId: string): Promise<OralMarkRecord[]> {
    return this.db
      .select({
        studentId: oralCheckMarks.studentId,
        passed: oralCheckMarks.passed,
        note: oralCheckMarks.note,
      })
      .from(oralCheckMarks)
      .where(eq(oralCheckMarks.checkId, checkId));
  }

  /** Guruh savol-javoblari (yangi → eski) va o'tdi/o'tmadi soni. */
  list(groupId: string) {
    return this.db
      .select({
        id: oralChecks.id,
        groupId: oralChecks.groupId,
        topic: oralChecks.topic,
        date: oralChecks.date,
        passed: sql<number>`count(*) filter (where ${oralCheckMarks.passed})::int`,
        failed: sql<number>`count(*) filter (where not ${oralCheckMarks.passed})::int`,
        students: sql<number>`(
          select count(distinct e.student_id) from enrollments e
          join students s on s.id = e.student_id
          where e.group_id = ${oralChecks.groupId} and e.start_date <= ${oralChecks.date}
            and (e.end_date is null or e.end_date >= ${oralChecks.date}) and s.archived_at is null
        )::int`,
      })
      .from(oralChecks)
      .leftJoin(oralCheckMarks, eq(oralCheckMarks.checkId, oralChecks.id))
      .where(eq(oralChecks.groupId, groupId))
      .groupBy(oralChecks.id)
      .orderBy(desc(oralChecks.date), desc(oralChecks.createdAt))
      .limit(100);
  }

  async insert(
    tx: Transaction,
    row: { branchId: string; groupId: string; topic: string; date: string; createdBy: string },
  ): Promise<string> {
    const [r] = await tx.insert(oralChecks).values(row).returning({ id: oralChecks.id });
    if (!r) throw new Error('oral_checks insert returned no row');
    return r.id;
  }

  async update(tx: Transaction, id: string, row: { topic: string; date: string }): Promise<void> {
    await tx.update(oralChecks).set(row).where(eq(oralChecks.id, id));
  }

  /** Belgilar to'liq almashtiriladi (qayta yuborish xavfsiz — idempotent). */
  async replaceMarks(tx: Transaction, checkId: string, marks: OralMarkRecord[]): Promise<void> {
    await tx.delete(oralCheckMarks).where(eq(oralCheckMarks.checkId, checkId));
    if (marks.length === 0) return;
    await tx.insert(oralCheckMarks).values(marks.map((m) => ({ checkId, ...m })));
  }

  /** T-605: arxivga koʻchirish uchun toʻliq qatorlar. */
  async rows(tx: Transaction, id: string) {
    const [check] = await tx.select().from(oralChecks).where(eq(oralChecks.id, id)).for('update');
    const marks = await tx.select().from(oralCheckMarks).where(eq(oralCheckMarks.checkId, id));
    return check ? { check, marks } : null;
  }

  async remove(tx: Transaction, id: string): Promise<void> {
    await tx.delete(oralChecks).where(eq(oralChecks.id, id));
  }

  /** O'quvchining savol-javob natijalari (o'quvchi/ota-ona ekrani), yangi → eski. */
  studentResults(studentId: string, groupIds?: readonly string[]) {
    const conds = [eq(oralCheckMarks.studentId, studentId)];
    if (groupIds) conds.push(inArray(oralChecks.groupId, [...groupIds]));
    return this.db
      .select({
        id: oralChecks.id,
        date: oralChecks.date,
        topic: oralChecks.topic,
        passed: oralCheckMarks.passed,
        note: oralCheckMarks.note,
      })
      .from(oralCheckMarks)
      .innerJoin(oralChecks, eq(oralChecks.id, oralCheckMarks.checkId))
      .where(and(...conds))
      .orderBy(desc(oralChecks.date), desc(oralChecks.createdAt))
      .limit(100);
  }
}
