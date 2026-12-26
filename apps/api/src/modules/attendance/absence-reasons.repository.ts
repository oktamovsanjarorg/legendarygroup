import { Inject, Injectable } from '@nestjs/common';
import type { AbsenceReason, AbsenceReasonBy, AbsenceReasonKind } from '@lg/contracts';
import {
  absenceAsks,
  absenceReasons,
  attendance,
  type Database,
  groups,
  lessons,
  students,
  type Transaction,
} from '@lg/db';
import { addDays, type Clock, REASK_MAX_DAYS, tashkentInstant } from '@lg/domain';
import { and, asc, eq, gte, inArray, isNull, lt, ne, notExists, type SQL } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Bitta dars va oʻquvchi — javoblar xaritasi kaliti. */
export const markKey = (m: { lessonId: string; studentId: string }) =>
  `${m.lessonId}:${m.studentId}`;

export interface AbsenceAnswerInput {
  askId: string;
  userId: string;
  saidBy: AbsenceReasonBy;
  kind: AbsenceReasonKind;
  text: string | null;
}

/** BR-31a: «Nega kelmadi?» soʻrovlari va javoblari. */
@Injectable()
export class AbsenceReasonsRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** Dars+oʻquvchi soʻrovi; bor boʻlsa — oʻshasi (qayta ishga tushirish xavfsiz). */
  async openAsk(lessonId: string, studentId: string): Promise<string> {
    await this.db
      .insert(absenceAsks)
      .values({ lessonId, studentId, askedAt: this.clock.now() })
      .onConflictDoNothing();
    const [row] = await this.db
      .select({ id: absenceAsks.id })
      .from(absenceAsks)
      .where(and(eq(absenceAsks.lessonId, lessonId), eq(absenceAsks.studentId, studentId)));
    if (!row) throw new Error('Absence ask not created');
    return row.id;
  }

  async findAsk(askId: string) {
    const [row] = await this.db
      .select({
        lessonId: absenceAsks.lessonId,
        studentId: absenceAsks.studentId,
        status: attendance.status,
      })
      .from(absenceAsks)
      .leftJoin(
        attendance,
        and(
          eq(attendance.lessonId, absenceAsks.lessonId),
          eq(attendance.studentId, absenceAsks.studentId),
        ),
      )
      .where(eq(absenceAsks.id, askId));
    return row ?? null;
  }

  /** Har kishidan bitta javob: qayta javob oʻzinikini almashtiradi, boshqanikiga tegmaydi. */
  async saveReason(input: AbsenceAnswerInput, tx: Transaction): Promise<void> {
    const { saidBy, kind, text } = input;
    await tx
      .insert(absenceReasons)
      .values(input)
      .onConflictDoUpdate({
        target: [absenceReasons.askId, absenceReasons.userId],
        set: { saidBy, kind, text, updatedAt: this.clock.now() },
      });
  }

  transaction<T>(run: (tx: Transaction) => Promise<T>): Promise<T> {
    return this.db.transaction(run);
  }

  reasonsOfLessons(lessonIds: readonly string[]): Promise<Map<string, AbsenceReason[]>> {
    if (lessonIds.length === 0) return Promise.resolve(new Map());
    return this.reasons(inArray(absenceAsks.lessonId, [...lessonIds]));
  }

  reasonsOfStudent(studentId: string): Promise<Map<string, AbsenceReason[]>> {
    return this.reasons(eq(absenceAsks.studentId, studentId));
  }

  private async reasons(where: SQL): Promise<Map<string, AbsenceReason[]>> {
    const rows = await this.db
      .select({
        lessonId: absenceAsks.lessonId,
        studentId: absenceAsks.studentId,
        kind: absenceReasons.kind,
        text: absenceReasons.text,
        by: absenceReasons.saidBy,
      })
      .from(absenceReasons)
      .innerJoin(absenceAsks, eq(absenceAsks.id, absenceReasons.askId))
      .where(where)
      .orderBy(asc(absenceReasons.createdAt));
    const map = new Map<string, AbsenceReason[]>();
    for (const { kind, text, by, ...mark } of rows) {
      const key = markKey(mark);
      map.set(key, [...(map.get(key) ?? []), { kind, text, by }]);
    }
    return map;
  }

  /**
   * Ertasi kungi takror: soʻralgan kun oʻtgan, hech kim javob bermagan, hali takrorlanmagan va
   * holat hamon «kelmadi».
   */
  async dueForReask(): Promise<{ id: string; lessonId: string; studentId: string }[]> {
    const today = this.clock.today();
    const answered = this.db
      .select({ id: absenceReasons.id })
      .from(absenceReasons)
      .where(eq(absenceReasons.askId, absenceAsks.id));
    return this.db
      .select({
        id: absenceAsks.id,
        lessonId: absenceAsks.lessonId,
        studentId: absenceAsks.studentId,
      })
      .from(absenceAsks)
      .innerJoin(
        attendance,
        and(
          eq(attendance.lessonId, absenceAsks.lessonId),
          eq(attendance.studentId, absenceAsks.studentId),
          eq(attendance.status, 'absent'),
        ),
      )
      .innerJoin(
        lessons,
        and(eq(lessons.id, absenceAsks.lessonId), ne(lessons.status, 'cancelled')),
      )
      .innerJoin(students, and(eq(students.id, absenceAsks.studentId), isNull(students.archivedAt)))
      .where(
        and(
          isNull(absenceAsks.remindedAt),
          lt(absenceAsks.askedAt, tashkentInstant(today)),
          gte(absenceAsks.askedAt, tashkentInstant(addDays(today, -REASK_MAX_DAYS))),
          notExists(answered),
        ),
      )
      .orderBy(asc(absenceAsks.askedAt));
  }

  async markReasked(askId: string): Promise<void> {
    await this.db
      .update(absenceAsks)
      .set({ remindedAt: this.clock.now() })
      .where(eq(absenceAsks.id, askId));
  }

  /** Xabar matni uchun: dars, guruh va oʻquvchi. */
  async lessonInfo(lessonId: string, studentId: string) {
    const [row] = await this.db
      .select({
        studentName: students.fullName,
        groupName: groups.name,
        date: lessons.date,
        branchId: groups.branchId,
      })
      .from(lessons)
      .innerJoin(groups, eq(groups.id, lessons.groupId))
      .innerJoin(students, eq(students.id, studentId))
      .where(eq(lessons.id, lessonId));
    return row ?? null;
  }
}
