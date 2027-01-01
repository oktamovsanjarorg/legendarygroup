import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  enrollmentFreezes,
  enrollments,
  groups,
  guardians,
  invoiceOutstandingSql,
  invoices,
  ledgerEntries,
  type NewPaymentReminderRow,
  paymentReminders,
  payments,
  paymentSubmissions,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { and, desc, eq, gte, inArray, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { applyDiscounts } from '@lg/domain';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** `payment_reminders.type`: direktorga qoʻngʻiroq vazifasi (har hisob uchun bir marta). */
export const CALL_REMINDER = 'call_director';

export interface RawDebtorStudent {
  id: string;
  code: number;
  fullName: string;
  branchId: string;
  debt: bigint;
  archived: boolean;
}

export interface DebtorGroupInfo {
  studentId: string;
  groupId: string;
  groupName: string;
  monthlyPrice: bigint;
}

export interface DebtorGuardian {
  guardianId: string;
  userId: string | null;
  phone: string;
  fullName: string;
  linked: boolean;
  /** «Xabar oladi» (`student_guardians.notify`) — eslatma faqat shularga (T-191). */
  notify: boolean;
  /** Ota-ona botni bloklagan — xabar yetib bormaydi (T-530). */
  blocked: boolean;
}

export interface DebtorInvoiceInfo {
  studentId: string;
  invoiceId: string;
  dueDate: string;
  total: bigint;
  outstanding: bigint;
}

@Injectable()
export class DebtorsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /**
   * Ledger bo'yicha qarzi (sum(amount) > 0) bor o'quvchilar. Arxivdagilar — faqat `withArchived`
   * (T-165: arxivlash qarzni yo'q qilmaydi — ro'yxat va jami summada; eslatma/e'londa — yo'q).
   */
  async findStudentsWithPositiveLedger(
    branchId: string,
    withArchived = false,
  ): Promise<RawDebtorStudent[]> {
    const rows = await this.db
      .select({
        id: students.id,
        code: students.code,
        fullName: students.fullName,
        branchId: students.branchId,
        archivedAt: students.archivedAt,
        debt: sql<bigint>`coalesce(sum(${ledgerEntries.amount}), 0)`,
      })
      .from(students)
      .innerJoin(ledgerEntries, eq(ledgerEntries.studentId, students.id))
      .where(
        and(
          eq(students.branchId, branchId),
          withArchived ? undefined : isNull(students.archivedAt),
        ),
      )
      .groupBy(students.id, students.code, students.fullName, students.branchId)
      .having(sql`sum(${ledgerEntries.amount}) > 0`);

    return rows.map((r) => ({
      id: r.id,
      code: Number(r.code),
      fullName: r.fullName,
      branchId: r.branchId,
      debt: BigInt(r.debt),
      archived: r.archivedAt !== null,
    }));
  }

  /** O'quvchilarning joriy faol guruhlari va kurs narxlarini oladi. */
  async findActiveGroupsForStudents(
    studentIds: string[],
    today: string,
  ): Promise<DebtorGroupInfo[]> {
    if (studentIds.length === 0) return [];

    const rows = await this.db
      .select({
        studentId: enrollments.studentId,
        groupId: groups.id,
        groupName: groups.name,
        monthlyPrice: groups.monthlyPrice,
        discountPercent: enrollments.discountPercent,
      })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(
        and(
          inArray(enrollments.studentId, studentIds),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), sql`${enrollments.endDate} >= ${today}`),
        ),
      );

    return rows.map((r) => ({
      studentId: r.studentId,
      groupId: r.groupId,
      groupName: r.groupName,
      // BR-22: oylik narx — o'quvchi to'laydigani (BR-18 chegirmasi bilan, BR-40 kabi).
      monthlyPrice: applyDiscounts(BigInt(r.monthlyPrice), [
        { type: 'percent', percent: r.discountPercent ?? 0 },
      ]).netPrice,
    }));
  }

  /** Ochiq yoki to'liq to'lanmagan invoicelarni oladi. */
  async findOpenInvoicesForStudents(studentIds: string[]): Promise<DebtorInvoiceInfo[]> {
    if (studentIds.length === 0) return [];

    const rows = await this.db
      .select({
        studentId: invoices.studentId,
        invoiceId: invoices.id,
        dueDate: invoices.dueDate,
        total: invoices.total,
        outstanding: invoiceOutstandingSql(invoices.id, invoices.total),
      })
      .from(invoices)
      .where(
        and(
          inArray(invoices.studentId, studentIds),
          inArray(invoices.status, ['open', 'partially_paid']),
          // BR-20: faqat haqiqatan to'lanmagan qoldiq kechikish sanaladi
          sql`${invoiceOutstandingSql(invoices.id, invoices.total)} > 0`,
        ),
      );

    return rows.map((r) => ({
      studentId: r.studentId,
      invoiceId: r.invoiceId,
      dueDate: r.dueDate,
      total: BigInt(r.total),
      outstanding: BigInt(r.outstanding),
    }));
  }

  /** O'quvchilarning oxirgi to'lov sanasini oladi (bekor qilingani sanalmaydi, BR-16). */
  async findLastPaymentsForStudents(studentIds: string[]): Promise<Map<string, Date>> {
    const map = new Map<string, Date>();
    if (studentIds.length === 0) return map;

    const rows = await this.db
      .select({
        studentId: payments.studentId,
        lastPaid: sql<Date>`max(${payments.paidAt})`,
      })
      .from(payments)
      .where(
        and(
          inArray(payments.studentId, studentIds),
          sql`${payments.amount} > 0`,
          sql`NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = ${payments.id})`,
        ),
      )
      .groupBy(payments.studentId);

    for (const r of rows) {
      if (r.lastPaid) map.set(r.studentId, new Date(r.lastPaid));
    }
    return map;
  }

  /** O'quvchilarga yuborilgan eslatmalar sonini oladi. */
  async countRemindersForStudents(studentIds: string[]): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    if (studentIds.length === 0) return map;

    const rows = await this.db
      .select({
        studentId: paymentReminders.studentId,
        // Bir xabar bir nechta oyni qamrasa — bir yuborish (bir xil sent_at)
        cnt: sql<number>`count(distinct ${paymentReminders.sentAt})::int`,
      })
      .from(paymentReminders)
      .where(
        and(
          inArray(paymentReminders.studentId, studentIds),
          // Direktorga «qoʻngʻiroq qiling» — ota-onaga eslatma emas
          ne(paymentReminders.type, CALL_REMINDER),
        ),
      )
      .groupBy(paymentReminders.studentId);

    for (const r of rows) {
      map.set(r.studentId, r.cnt);
    }
    return map;
  }

  /** O'quvchilarning ota-onalari: avval asosiysi; `linked` — Telegram ulangan. */
  async findGuardians(studentIds: string[]): Promise<Map<string, DebtorGuardian[]>> {
    const map = new Map<string, DebtorGuardian[]>();
    if (studentIds.length === 0) return map;
    const rows = await this.db
      .select({
        studentId: studentGuardians.studentId,
        guardianId: guardians.id,
        userId: guardians.userId,
        phone: guardians.phone,
        fullName: guardians.fullName,
        linked: sql<boolean>`${users.telegramId} is not null`,
        notify: studentGuardians.notify,
        blocked: sql<boolean>`${users.botBlockedAt} is not null`,
      })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .leftJoin(users, eq(users.id, guardians.userId))
      .where(inArray(studentGuardians.studentId, studentIds))
      .orderBy(desc(studentGuardians.isPrimary), guardians.id);
    for (const r of rows) map.set(r.studentId, [...(map.get(r.studentId) ?? []), r]);
    return map;
  }

  /** Shu paytdan beri eslatma ketgan o'quvchilar: qo'lda yoki avtomatik (BR-21: kuniga bitta). */
  async findReminded(studentIds: string[], since: Date): Promise<Set<string>> {
    if (studentIds.length === 0) return new Set();
    const rows = await this.db
      .select({ studentId: paymentReminders.studentId })
      .from(paymentReminders)
      .where(
        and(
          inArray(paymentReminders.studentId, studentIds),
          ne(paymentReminders.type, CALL_REMINDER),
          gte(paymentReminders.sentAt, since),
        ),
      );
    return new Set(rows.map((r) => r.studentId));
  }

  /** Shu paytdan beri eslatma olgan ota-onalar; `type` berilmasa — avtomatik ham (T-561). */
  async findRemindedGuardians(since: Date, type?: string): Promise<Set<string>> {
    const rows = await this.db
      .selectDistinct({ guardianId: paymentReminders.guardianId })
      .from(paymentReminders)
      .where(
        and(
          gte(paymentReminders.sentAt, since),
          type ? eq(paymentReminders.type, type) : undefined,
        ),
      );
    return new Set(rows.flatMap((r) => r.guardianId ?? []));
  }

  /** Eslatma yozuvini saqlaydi. */
  async createReminders(rows: NewPaymentReminderRow[]): Promise<void> {
    if (rows.length > 0) await this.db.insert(paymentReminders).values(rows);
  }

  /** Cheki tekshiruvda turgan oʻquvchilar (summasidan qatʼi nazar). */
  async findPendingReceipts(studentIds: string[]): Promise<Set<string>> {
    if (studentIds.length === 0) return new Set();
    const rows = await this.db
      .selectDistinct({ studentId: paymentSubmissions.studentId })
      .from(paymentSubmissions)
      .where(
        and(
          inArray(paymentSubmissions.studentId, studentIds),
          eq(paymentSubmissions.status, 'pending_review'),
        ),
      );
    return new Set(rows.map((r) => r.studentId));
  }

  /** Bugun yozilgan guruhlarining hammasida muzlatilgan oʻquvchilar (BR-9). */
  async findFrozenStudents(studentIds: string[], today: string): Promise<Set<string>> {
    if (studentIds.length === 0) return new Set();
    const frozen = sql<boolean>`exists (select 1 from ${enrollmentFreezes} f
      where f.enrollment_id = ${enrollments.id} and f.from_date <= ${today} and f.to_date >= ${today})`;
    const rows = await this.db
      .select({ studentId: enrollments.studentId })
      .from(enrollments)
      .where(
        and(
          inArray(enrollments.studentId, studentIds),
          lte(enrollments.startDate, today),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
        ),
      )
      .groupBy(enrollments.studentId)
      .having(sql`bool_and(${frozen})`);
    return new Set(rows.map((r) => r.studentId));
  }

  /** Invoice va tur bo'yicha eslatma yuborilganligini tekshiradi. */
  async hasReminderForInvoiceAndType(invoiceId: string, type: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: paymentReminders.id })
      .from(paymentReminders)
      .where(and(eq(paymentReminders.invoiceId, invoiceId), eq(paymentReminders.type, type)));
    return Boolean(row);
  }

  /** BR-21: Barcha ochiq invoicelarni oladi (avtomatik eslatmalar uchun). */
  async findAllOpenInvoicesWithDetails() {
    const rows = await this.db
      .select({
        invoiceId: invoices.id,
        studentId: invoices.studentId,
        studentName: students.fullName,
        branchId: invoices.branchId,
        period: invoices.period,
        dueDate: invoices.dueDate,
        outstanding: invoiceOutstandingSql(invoices.id, invoices.total),
      })
      .from(invoices)
      .innerJoin(students, eq(students.id, invoices.studentId))
      .where(and(inArray(invoices.status, ['open', 'partially_paid']), isNull(students.archivedAt)))
      .orderBy(desc(invoices.dueDate));
    return rows
      .map((r) => ({ ...r, outstanding: BigInt(r.outstanding) }))
      .filter((r) => r.outstanding > 0n);
  }
}
