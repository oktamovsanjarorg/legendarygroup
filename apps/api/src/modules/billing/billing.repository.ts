import { Inject, Injectable } from '@nestjs/common';
import type {
  InvoiceListQueryInput,
  LedgerListQueryInput,
  PaymentListQueryInput,
} from '@lg/contracts';
import {
  type Database,
  enrollments,
  groups,
  invoiceLines,
  type InvoiceLineRow,
  type InvoiceRow,
  invoices,
  ledgerEntries,
  type LedgerEntryRow,
  type NewInvoiceLineRow,
  type NewInvoiceRow,
  type NewLedgerEntryRow,
  type NewPaymentRow,
  paymentAllocations,
  payments,
  type PaymentRow,
  receiptCancellations,
  receiptCounters,
  receipts,
  type ReceiptRow,
  type Transaction,
} from '@lg/db';
import { and, desc, eq, gte, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import {
  billableGroup,
  billedChains,
  countPlannedLessons,
  notTransferredIn,
} from './group-billing.repository.js';
import type { ActiveEnrollmentInfo } from './billing.types.js';

@Injectable()
export class BillingRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async findInvoices(filter: InvoiceListQueryInput, studentIds?: string[]): Promise<InvoiceRow[]> {
    const conditions = [];
    if (filter.period) conditions.push(eq(invoices.period, filter.period));
    if (filter.studentId) conditions.push(eq(invoices.studentId, filter.studentId));
    if (filter.status) conditions.push(eq(invoices.status, filter.status));
    if (studentIds && studentIds.length > 0)
      conditions.push(inArray(invoices.studentId, studentIds));
    if (filter.cursor) conditions.push(sql`${invoices.createdAt} < ${filter.cursor}`);

    return this.db
      .select()
      .from(invoices)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(invoices.createdAt), desc(invoices.id))
      .limit(filter.limit);
  }

  async findInvoiceById(id: string): Promise<InvoiceRow | null> {
    const [row] = await this.db.select().from(invoices).where(eq(invoices.id, id));
    return row ?? null;
  }

  async findInvoiceLines(invoiceId: string): Promise<InvoiceLineRow[]> {
    return this.db
      .select()
      .from(invoiceLines)
      .where(eq(invoiceLines.invoiceId, invoiceId))
      .orderBy(invoiceLines.createdAt);
  }

  async findInvoiceByStudentAndPeriod(
    tx: Transaction | Database,
    studentId: string,
    period: string,
  ): Promise<InvoiceRow | null> {
    const [row] = await tx
      .select()
      .from(invoices)
      .where(and(eq(invoices.studentId, studentId), eq(invoices.period, period)));
    return row ?? null;
  }

  async findStudentLedger(
    studentId: string,
    filter: LedgerListQueryInput,
  ): Promise<LedgerEntryRow[]> {
    const conditions = [eq(ledgerEntries.studentId, studentId)];
    if (filter.entryType) conditions.push(eq(ledgerEntries.entryType, filter.entryType));
    if (filter.cursor) conditions.push(sql`${ledgerEntries.occurredAt} < ${filter.cursor}`);

    return this.db
      .select()
      .from(ledgerEntries)
      .where(and(...conditions))
      .orderBy(desc(ledgerEntries.occurredAt), desc(ledgerEntries.id))
      .limit(filter.limit);
  }

  async calculateStudentLedgerTotal(studentId: string): Promise<bigint> {
    const [row] = await this.db
      .select({ total: sql<string>`coalesce(sum(${ledgerEntries.amount}), 0)` })
      .from(ledgerEntries)
      .where(eq(ledgerEntries.studentId, studentId));
    return BigInt(row?.total ?? '0');
  }

  async findActiveEnrollmentsForMonth(
    monthStart: string,
    monthEnd: string,
    /** Bitta oʻquvchi, uning qulfi ostida (hisob yozilayotgan paytdagi holat). */
    one?: { studentId: string; tx: Transaction },
  ): Promise<ActiveEnrollmentInfo[]> {
    return (one?.tx ?? this.db)
      .select({
        enrollmentId: enrollments.id,
        studentId: enrollments.studentId,
        groupId: enrollments.groupId,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        discountPercent: enrollments.discountPercent,
        firstMonthFull: enrollments.firstMonthFull,
        monthlyPrice: groups.monthlyPrice,
        groupName: groups.name,
        groupStatus: groups.status,
      })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(
        and(
          one ? eq(enrollments.studentId, one.studentId) : undefined,
          lte(enrollments.startDate, monthEnd),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, monthStart)),
          // Q-102: to'xtatilgan va oy boshlanishidan oldin yakunlangan guruh — hisob yo'q.
          billableGroup(monthStart),
          notTransferredIn(monthStart),
        ),
      );
  }

  /** Q-95: bitta a'zolik (tranzaksiya ichida — yangi yozilgan qator ko'rinadi). */
  async findEnrollmentInfo(
    tx: Transaction,
    enrollmentId: string,
  ): Promise<ActiveEnrollmentInfo | null> {
    const [row] = await tx
      .select({
        enrollmentId: enrollments.id,
        studentId: enrollments.studentId,
        groupId: enrollments.groupId,
        startDate: enrollments.startDate,
        endDate: enrollments.endDate,
        discountPercent: enrollments.discountPercent,
        firstMonthFull: enrollments.firstMonthFull,
        monthlyPrice: groups.monthlyPrice,
        groupName: groups.name,
        groupStatus: groups.status,
      })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(eq(enrollments.id, enrollmentId));
    return row ?? null;
  }

  async findEnrollmentLine(tx: Transaction, invoiceId: string, enrollmentId: string) {
    const [row] = await tx
      .select({ id: invoiceLines.id, amount: invoiceLines.amount })
      .from(invoiceLines)
      .where(
        and(eq(invoiceLines.invoiceId, invoiceId), eq(invoiceLines.enrollmentId, enrollmentId)),
      )
      .limit(1);
    return row ?? null;
  }

  /**
   * Shu oy hisobi bor o'quvchilar: hisobda qatori bor a'zoliklar va (BR-4, Q-103) oyi eski guruhda
   * hisoblangan ko'chirilganlar — generator qolganlarini qo'shadi (BR-6).
   */
  async billedEnrollments(period: string): Promise<Map<string, Set<string>>> {
    const rows = await this.db.execute<{ student_id: string; ids: string[] }>(sql`
      SELECT i.student_id, array_remove(array_agg(il.enrollment_id) || array_agg(nx.id), NULL) AS ids
      FROM invoices i
      LEFT JOIN invoice_lines il ON il.invoice_id = i.id
      LEFT JOIN enrollments prev ON prev.id = il.enrollment_id AND prev.end_reason = 'transferred'
      LEFT JOIN enrollments nx
        ON nx.student_id = prev.student_id AND nx.start_date = prev.end_date + 1
      WHERE i.period = ${period} GROUP BY i.student_id`);
    const billed = new Map(rows.map((r) => [r.student_id, new Set(r.ids)]));
    for (const c of await billedChains(this.db, period))
      billed.get(c.studentId)?.add(c.enrollmentId);
    return billed;
  }

  async setLineAmount(tx: Transaction, id: string, amount: bigint, description: string) {
    await tx.update(invoiceLines).set({ amount, description }).where(eq(invoiceLines.id, id));
  }

  /** Bo'shab bekor qilingan (Q-96) hisobga qator qo'shilsa — qayta ochiladi: `void`ga to'lov tegmaydi. */
  async addToInvoiceTotal(tx: Transaction, invoiceId: string, amount: bigint): Promise<void> {
    await tx
      .update(invoices)
      .set({
        total: sql`${invoices.total} + ${amount}`,
        status: sql`CASE WHEN ${invoices.status} = 'void' AND ${invoices.total} + ${amount} > 0
          THEN 'open' ELSE ${invoices.status} END`,
      })
      .where(eq(invoices.id, invoiceId));
  }

  /**
   * BR-3 maxraji (T-190): oydagi asl jadval bo'yicha oddiy darslar, bekor qilinganlari bilan —
   * BR-5 krediti bilan bir xil. Bekor qilingan dars kredit bilan qoplanadi; maxrajdan chiqarilsa
   * oy o'rtasida kelgan o'quvchi bir darsga ko'proq to'lardi va kreditni ham olardi.
   */
  countPlannedLessons(groupId: string, fromDate: string, toDate: string): Promise<number> {
    return countPlannedLessons(this.db, groupId, fromDate, toDate);
  }

  async insertInvoice(tx: Transaction, row: NewInvoiceRow): Promise<InvoiceRow> {
    const [created] = await tx.insert(invoices).values(row).returning();
    if (!created) throw new Error('INVOICE_CREATE_FAILED');
    return created;
  }

  async insertInvoiceLines(tx: Transaction, lines: NewInvoiceLineRow[]): Promise<InvoiceLineRow[]> {
    if (lines.length === 0) return [];
    return tx.insert(invoiceLines).values(lines).returning();
  }

  async insertLedgerEntries(tx: Transaction, entries: NewLedgerEntryRow[]): Promise<void> {
    if (entries.length === 0) return;
    await tx.insert(ledgerEntries).values(entries);
  }

  async insertPayment(tx: Transaction, row: NewPaymentRow): Promise<PaymentRow> {
    const [created] = await tx.insert(payments).values(row).returning();
    if (!created) throw new Error('PAYMENT_CREATE_FAILED');
    return created;
  }

  async insertPaymentAllocations(
    tx: Transaction,
    allocs: { paymentId: string; invoiceLineId: string; amount: bigint }[],
  ): Promise<void> {
    if (allocs.length === 0) return;
    await tx.insert(paymentAllocations).values(allocs);
  }

  async updateInvoiceStatus(
    tx: Transaction,
    invoiceId: string,
    status: 'open' | 'paid' | 'partially_paid' | 'void',
  ): Promise<void> {
    await tx.update(invoices).set({ status }).where(eq(invoices.id, invoiceId));
  }

  async getNextReceiptNumber(tx: Transaction, year: number): Promise<string> {
    const [row] = await tx
      .insert(receiptCounters)
      .values({ year, last: 1 })
      .onConflictDoUpdate({
        target: receiptCounters.year,
        set: { last: sql`${receiptCounters.last} + 1` },
      })
      .returning({ last: receiptCounters.last });

    const num = row?.last ?? 1;
    return `LG-${year}-${String(num).padStart(6, '0')}`;
  }

  async insertReceipt(
    tx: Transaction,
    row: { id?: string; number: string; paymentId: string; verifyToken: string },
  ): Promise<ReceiptRow> {
    const [created] = await tx.insert(receipts).values(row).returning();
    if (!created) throw new Error('RECEIPT_CREATE_FAILED');
    return created;
  }

  async findReceiptByPaymentId(paymentId: string): Promise<ReceiptRow | null> {
    const [row] = await this.db.select().from(receipts).where(eq(receipts.paymentId, paymentId));
    return row ?? null;
  }

  async findReceiptByNumber(number: string): Promise<ReceiptRow | null> {
    const [row] = await this.db.select().from(receipts).where(eq(receipts.number, number));
    return row ?? null;
  }

  async findReceiptByVerifyToken(verifyToken: string): Promise<ReceiptRow | null> {
    const [row] = await this.db
      .select()
      .from(receipts)
      .where(eq(receipts.verifyToken, verifyToken));
    return row ?? null;
  }

  async isReceiptCancelled(
    receiptId: string,
  ): Promise<{ isCancelled: boolean; reason: string | null }> {
    const [row] = await this.db
      .select({ reason: receiptCancellations.reason })
      .from(receiptCancellations)
      .where(eq(receiptCancellations.receiptId, receiptId));
    return { isCancelled: !!row, reason: row?.reason ?? null };
  }

  async findPayments(filter: PaymentListQueryInput): Promise<PaymentRow[]> {
    const conditions = [];
    if (filter.studentId) conditions.push(eq(payments.studentId, filter.studentId));
    if (filter.method) conditions.push(eq(payments.method, filter.method));
    if (filter.cursor) conditions.push(sql`${payments.paidAt} < ${filter.cursor}`);

    return this.db
      .select()
      .from(payments)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(payments.paidAt), desc(payments.id))
      .limit(filter.limit);
  }

  async findPaymentById(id: string): Promise<PaymentRow | null> {
    const [row] = await this.db.select().from(payments).where(eq(payments.id, id));
    return row ?? null;
  }

  async findPaymentByIdempotencyKey(key: string): Promise<PaymentRow | null> {
    const [row] = await this.db.select().from(payments).where(eq(payments.idempotencyKey, key));
    return row ?? null;
  }

  /** Bekor qilingan toʻlov hech bir hisobni yopmaydi — boʻsh (BR-16, T-544). */
  async findAllocationsByPaymentId(
    paymentId: string,
  ): Promise<{ invoiceLineId: string; amount: bigint }[]> {
    const { invoiceLineId, amount } = paymentAllocations;
    const active = sql`NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = ${paymentId})`;
    return this.db
      .select({ invoiceLineId, amount })
      .from(paymentAllocations)
      .where(and(eq(paymentAllocations.paymentId, paymentId), active));
  }
}
