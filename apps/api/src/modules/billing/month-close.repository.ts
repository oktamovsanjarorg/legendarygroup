import { Inject, Injectable } from '@nestjs/common';
import {
  attendance,
  type Database,
  enrollmentFreezes,
  enrollments,
  groups,
  invoiceLines,
  invoices,
  lessons,
  type Transaction,
} from '@lg/db';
import { and, eq, gte, inArray, lte, ne, notInArray, type SQL, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface PrevTuition {
  enrollmentId: string;
  groupId: string;
  /** O'sha oy uchun undirilgan o'qish summasi — qatorga qo'llangan oldingi oy krediti qaytarilgan. */
  amount: bigint;
  period: string;
  /** A'zolik oynasi (T-190): kredit faqat shu kunlardagi darslar uchun. */
  startDate: string;
  firstMonthFull: boolean;
  endDate: string | null;
  penaltyConfig: Record<string, unknown> | null;
}

/** Qatorga yozilgan BR-5/9 krediti ledger'da `credit` (manfiy) — qator summasi undan keyingi net. */
const LINE_CREDIT = sql<string>`coalesce((
  select -sum(le.amount) from ledger_entries le
  where le.ref_table = 'invoice_lines' and le.ref_id = ${invoiceLines.id}
    and le.entry_type = 'credit'), 0)`;
const GROSS_TUITION = sql<string>`${invoiceLines.amount} + ${LINE_CREDIT}`;

/** Qoplovchi darsi o'zi bekor qilingan (T-542): asl dars qoplanmagan — kredit beriladi. */
const makeup = alias(lessons, 'makeup');
const MAKEUP_CANCELLED = sql`exists (select 1 from ${lessons} ${makeup}
  where ${makeup.makeupForLessonId} = ${lessons.id} and ${makeup.status} = 'cancelled')`;

/** BR-2 oy yopish uchun o'tgan oy ma'lumotlari (o'qish; yozish — generator tranzaksiyasida). */
@Injectable()
export class MonthCloseRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** O'tgan oy invoice'idagi o'qish qatorlari (kredit asosi — haqiqatan undirilgan summa). */
  prevTuition(studentId: string, period: string, client?: Transaction): Promise<PrevTuition[]> {
    return this.tuition(
      studentId,
      and(eq(invoices.period, period), ne(invoices.status, 'void')),
      client,
    );
  }

  /**
   * Har a'zolikning `before` gacha (shu oy ham) oxirgi o'qish qatori. Oxirgisi bekor qilingan (hisobdan
   * chiqarilgan, BR-39) bo'lsa — yo'q: undan oldingi oy krediti o'sha hisobda berilgan (BR-5).
   */
  async lastTuition(
    studentId: string,
    before: string,
    enrollmentIds: readonly string[],
    client?: Transaction,
  ): Promise<PrevTuition[]> {
    if (enrollmentIds.length === 0) return [];
    const rows = await this.tuition(
      studentId,
      and(lte(invoices.period, before), inArray(invoiceLines.enrollmentId, [...enrollmentIds])),
      client,
    );
    const last = new Map<string, (typeof rows)[number]>();
    for (const r of rows) {
      const seen = last.get(r.enrollmentId);
      if (!seen || seen.period < r.period) last.set(r.enrollmentId, r);
    }
    return [...last.values()].filter((r) => r.status !== 'void');
  }

  private async tuition(
    studentId: string,
    when: SQL | undefined,
    client: Database | Transaction = this.db,
  ) {
    const rows = await client
      .select({
        enrollmentId: invoiceLines.enrollmentId,
        groupId: enrollments.groupId,
        amount: GROSS_TUITION,
        period: invoices.period,
        status: invoices.status,
        startDate: enrollments.startDate,
        firstMonthFull: enrollments.firstMonthFull,
        endDate: enrollments.endDate,
        penaltyConfig: groups.penaltyConfig,
      })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .innerJoin(enrollments, eq(enrollments.id, invoiceLines.enrollmentId))
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(and(eq(invoices.studentId, studentId), when, eq(invoiceLines.kind, 'tuition')));
    return rows.flatMap((r) =>
      r.enrollmentId ? [{ ...r, enrollmentId: r.enrollmentId, amount: BigInt(r.amount) }] : [],
    );
  }

  /** Shu oyda `except`dan boshqa a'zoliklar qatorlariga yozilgan BR-5/9 krediti (T-539, T-542). */
  async creditsWritten(
    studentId: string,
    period: string,
    except: readonly string[],
    client: Database | Transaction = this.db,
  ): Promise<Map<string, bigint>> {
    const rows = await client
      .select({ enrollmentId: invoiceLines.enrollmentId, credit: LINE_CREDIT })
      .from(invoiceLines)
      .innerJoin(invoices, eq(invoices.id, invoiceLines.invoiceId))
      .where(
        and(
          eq(invoices.studentId, studentId),
          eq(invoices.period, period),
          ne(invoices.status, 'void'),
          eq(invoiceLines.kind, 'tuition'),
          notInArray(invoiceLines.enrollmentId, [...except]),
        ),
      );
    return new Map(
      rows.flatMap((r) => (r.enrollmentId ? [[r.enrollmentId, BigInt(r.credit)]] : [])),
    );
  }

  /**
   * Guruhning oydagi oddiy (regular) darslari `from..to`: jami (asl jadval, bekor qilinganlar
   * bilan — BR-3 bilan bir xil maxraj) va `until` gacha markaz bekor qilgan, qo'shimcha dars bilan
   * qoplanmaganlar (BR-5 — kredit; a'zolik tugagandan keyingisi sanalmaydi, T-190).
   */
  async lessonCounts(groupId: string, from: string, to: string, until: string = to) {
    const [row] = await this.db
      .select({
        total: sql<number>`count(*)::int`,
        cancelled: sql<number>`count(*) filter (where ${lessons.status} = 'cancelled' and (${lessons.compensation} is distinct from 'makeup' or ${MAKEUP_CANCELLED}) and ${lessons.date} <= ${until})::int`,
      })
      .from(lessons)
      .where(
        and(
          eq(lessons.groupId, groupId),
          eq(lessons.kind, 'regular'),
          gte(lessons.date, from),
          lte(lessons.date, to),
        ),
      );
    return { total: Number(row?.total ?? 0), cancelled: Number(row?.cancelled ?? 0) };
  }

  /** BR-9: muzlatish davriga tushgan (bekor qilinmagan) oddiy darslar soni. */
  async frozenLessons(
    q: { enrollmentId: string; groupId: string; from: string; to: string },
    client: Database | Transaction = this.db,
  ) {
    const { enrollmentId, groupId, from, to } = q;
    const [row] = await client
      .select({ n: sql<number>`count(distinct ${lessons.id})::int` })
      .from(lessons)
      .innerJoin(
        enrollmentFreezes,
        and(
          eq(enrollmentFreezes.enrollmentId, enrollmentId),
          lte(enrollmentFreezes.fromDate, lessons.date),
          gte(enrollmentFreezes.toDate, lessons.date),
        ),
      )
      .where(
        and(
          eq(lessons.groupId, groupId),
          eq(lessons.kind, 'regular'),
          ne(lessons.status, 'cancelled'),
          gte(lessons.date, from),
          lte(lessons.date, to),
        ),
      );
    return Number(row?.n ?? 0);
  }

  /** BR-8/10: sababsiz qatnashmaslik va kech qolishlar (≥ chegara daqiqa). */
  async absences(q: {
    studentId: string;
    groupId: string;
    from: string;
    to: string;
    lateMin: number;
  }) {
    const { studentId, groupId, from, to, lateMin } = q;
    const [row] = await this.db
      .select({
        absent: sql<number>`count(*) filter (where ${attendance.status} = 'absent')::int`,
        late: sql<number>`count(*) filter (where ${attendance.status} = 'late' and coalesce(${attendance.lateMinutes}, 0) >= ${lateMin})::int`,
      })
      .from(attendance)
      .innerJoin(lessons, eq(lessons.id, attendance.lessonId))
      .where(
        and(
          eq(attendance.studentId, studentId),
          eq(lessons.groupId, groupId),
          ne(lessons.status, 'cancelled'),
          gte(lessons.date, from),
          lte(lessons.date, to),
        ),
      );
    return { absent: Number(row?.absent ?? 0), late: Number(row?.late ?? 0) };
  }
}
