import { Inject, Injectable } from '@nestjs/common';
import type { AbsenceNoticeStatus } from '@lg/contracts';
import { absenceNotices, type Database, students, users } from '@lg/db';
import { and, asc, desc, eq, gte, inArray, ne } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { type Clock, isAdvanceNotice } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';

export interface CreateAbsenceNoticeInput {
  branchId: string;
  studentId: string;
  guardianUserId: string;
  date: string;
  reason: string;
}

@Injectable()
export class AbsenceNoticesRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /**
   * Oldindan sababli xabarnoma. Shu odam shu kunga yana aytsa — sababi yangilanadi (ikkinchi qator
   * yoʻq, birinchi aytilgan vaqti qoladi). Oʻquvchi boʻyicha qulf — ikki marta bosish xavfsiz.
   */
  async save(input: CreateAbsenceNoticeInput) {
    return this.db.transaction(async (tx) => {
      await tx
        .select({ id: students.id })
        .from(students)
        .where(eq(students.id, input.studentId))
        .for('update');
      const [own] = await tx
        .select({ id: absenceNotices.id })
        .from(absenceNotices)
        .where(
          and(
            eq(absenceNotices.studentId, input.studentId),
            eq(absenceNotices.date, input.date),
            eq(absenceNotices.guardianUserId, input.guardianUserId),
            ne(absenceNotices.status, 'cancelled'),
          ),
        );
      const now = this.clock.now();
      const [row] = own
        ? await tx
            .update(absenceNotices)
            .set({ reason: input.reason, updatedAt: now })
            .where(eq(absenceNotices.id, own.id))
            .returning()
        : await tx
            .insert(absenceNotices)
            .values({ ...input, status: 'pending', createdAt: now })
            .returning();
      if (!row) throw new Error('Absence notice not created');
      return row;
    });
  }

  /**
   * Dars uchun oldindan aytilgan sabablar: faqat dars boshlanguncha berilgani (FR-ATT-7), bekor
   * qilingani hisobga olinmaydi. Ota-ona ham, oʻquvchi ham aytgan boʻlsa — oxirgisi.
   */
  async findMapForLesson(
    studentIds: string[],
    lesson: { date: string; startTime: string },
  ): Promise<Map<string, string>> {
    if (studentIds.length === 0) return new Map();
    const rows = await this.activeOn(studentIds, lesson.date);
    return new Map(
      rows.filter((r) => isAdvanceNotice(r.createdAt, lesson)).map((r) => [r.studentId, r.reason]),
    );
  }

  /** Oʻquvchining yaqin kunlarga aytgan sabablari: sana → sabab. */
  async reasonsByDate(studentId: string, from: string): Promise<Map<string, string>> {
    const rows = await this.db
      .select({ date: absenceNotices.date, reason: absenceNotices.reason })
      .from(absenceNotices)
      .where(
        and(
          eq(absenceNotices.studentId, studentId),
          gte(absenceNotices.date, from),
          ne(absenceNotices.status, 'cancelled'),
        ),
      )
      .orderBy(asc(absenceNotices.createdAt));
    return new Map(rows.map((r) => [r.date, r.reason]));
  }

  private activeOn(studentIds: string[], date: string) {
    return this.db
      .select({
        studentId: absenceNotices.studentId,
        reason: absenceNotices.reason,
        createdAt: absenceNotices.createdAt,
      })
      .from(absenceNotices)
      .where(
        and(
          eq(absenceNotices.date, date),
          inArray(absenceNotices.studentId, studentIds),
          ne(absenceNotices.status, 'cancelled'),
        ),
      )
      .orderBy(asc(absenceNotices.createdAt));
  }

  /** Xabarnomalar ro'yxati */
  async list(params: {
    branchId: string;
    studentId?: string;
    date?: string;
    status?: AbsenceNoticeStatus;
    /** Ota-ona va oʻquvchi — faqat oʻzi aytganlari. */
    byUserId?: string;
    limit: number;
    offset: number;
  }) {
    const conditions = [eq(absenceNotices.branchId, params.branchId)];
    if (params.studentId) conditions.push(eq(absenceNotices.studentId, params.studentId));
    if (params.date) conditions.push(eq(absenceNotices.date, params.date));
    if (params.byUserId) conditions.push(eq(absenceNotices.guardianUserId, params.byUserId));
    if (params.status) conditions.push(eq(absenceNotices.status, params.status));

    const rows = await this.db
      .select({
        notice: absenceNotices,
        studentName: students.fullName,
        guardianName: users.fullName,
      })
      .from(absenceNotices)
      .innerJoin(students, eq(students.id, absenceNotices.studentId))
      .innerJoin(users, eq(users.id, absenceNotices.guardianUserId))
      .where(and(...conditions))
      .orderBy(desc(absenceNotices.createdAt))
      .limit(params.limit)
      .offset(params.offset);

    return rows;
  }

  /** Xabarnoma holatini yangilash */
  async studentOf(id: string): Promise<string | null> {
    const [row] = await this.db
      .select({ studentId: absenceNotices.studentId })
      .from(absenceNotices)
      .where(eq(absenceNotices.id, id));
    return row?.studentId ?? null;
  }

  async updateStatus(id: string, status: AbsenceNoticeStatus) {
    const [row] = await this.db
      .update(absenceNotices)
      .set({ status, updatedAt: this.clock.now() })
      .where(eq(absenceNotices.id, id))
      .returning();
    return row ?? null;
  }
}
