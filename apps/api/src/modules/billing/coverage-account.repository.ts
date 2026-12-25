import { Inject, Injectable } from '@nestjs/common';
import type { Database, Transaction } from '@lg/db';
import {
  addMonthsClamped,
  type Clock,
  type CoverageAccount,
  type MonthBill,
  monthEndYmd,
  type OpenMonth,
} from '@lg/domain';
import { sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { FutureMonthsRepository } from './future-months.repository.js';

type Client = Database | Transaction;

export interface PaymentRef {
  paymentId: string;
  receiptNumber: string | null;
}

export interface AdvanceShare {
  studentId: string;
  before: bigint;
  amount: bigint;
}

/** Bekor qilinmagan (storno yo'q) to'lov. */
const EFFECTIVE = sql.raw('NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = p.id)');
const nextMonthStart = (period: string) => addMonthsClamped(`${period}-01`, 1);
const later = (a: string, b: string) => (a > b ? a : b);

/**
 * T-529 (BR-40): o'quvchi hisobining haqiqiy holati — hisoblar, samarali taqsimotlar va avansdan.
 * To'lov yozuvidagi `covers_*` manba emas: u noto'g'ri bo'lsa keyingi cheklarga ham ko'chardi.
 */
@Injectable()
export class CoverageAccountRepository {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
    @Inject(FutureMonthsRepository) private readonly future: FutureMonthsRepository,
  ) {}

  async account(studentId: string, client: Client = this.db): Promise<CoverageAccount> {
    const next = await this.nextUnbilled(client, studentId);
    return {
      open: await this.openMonths(client, studentId),
      next,
      future: await this.future.months(studentId, next, client),
      advance: await this.advance(client, studentId),
    };
  }

  /** Birorta samarali to'lovi bormi. */
  async hasPayment(studentId: string, client: Client = this.db): Promise<boolean> {
    const [row] = await client.execute<{ any: boolean }>(sql`
      SELECT EXISTS (SELECT 1 FROM payments p
        WHERE p.student_id = ${studentId} AND p.amount > 0 AND ${EFFECTIVE}) AS any`);
    return row?.any ?? false;
  }

  /** Oy hisobi: yozilgan va samarali to'langan; hisob yo'q yoki bekor (void) — `null`. */
  async monthBill(studentId: string, period: string): Promise<MonthBill | null> {
    const rows = await this.months(this.db, studentId, sql`AND i.period = ${period}`);
    const row = rows[0];
    return row ? { billed: row.billed, paid: row.paid } : null;
  }

  /** Shu oyga puli tekkan oxirgi samarali to'lov va cheki. */
  async lastPaymentOf(studentId: string, period: string): Promise<PaymentRef | null> {
    return this.lastPayment(sql`p.student_id = ${studentId} AND EXISTS (
      SELECT 1 FROM payment_allocations pa
      JOIN invoice_lines il ON il.id = pa.invoice_line_id
      JOIN invoices i ON i.id = il.invoice_id
      WHERE pa.payment_id = p.id AND pa.amount > 0 AND i.period = ${period})`);
  }

  /** Avansi qolgan oxirgi samarali to'lov (oldindan to'langan oylar cheki). */
  async lastAdvancePayment(studentId: string): Promise<PaymentRef | null> {
    return this.lastPayment(sql`p.student_id = ${studentId} AND p.amount >
      (SELECT coalesce(sum(pa.amount), 0) FROM payment_allocations pa WHERE pa.payment_id = p.id)`);
  }

  /** To'lov puli yopgan oylar (`YYYY-MM`), eskisidan. */
  async paymentPeriods(paymentId: string): Promise<string[]> {
    const rows = await this.db.execute<{ period: string }>(sql`
      SELECT DISTINCT i.period FROM payment_allocations pa
      JOIN invoice_lines il ON il.id = pa.invoice_line_id
      JOIN invoices i ON i.id = il.invoice_id
      WHERE pa.payment_id = ${paymentId} AND pa.amount > 0 ORDER BY i.period`);
    return rows.map((r) => r.period);
  }

  /** To'lovning hisobga hali o'tmagan qismi va undan oldingi to'lovlarniki (samaralilar). */
  async advanceShare(paymentId: string): Promise<AdvanceShare | null> {
    const [row] = await this.db.execute<{ student_id: string; before: string; amount: string }>(sql`
      WITH rest AS (
        SELECT p.id, p.student_id, p.paid_at, p.amount - (SELECT coalesce(sum(pa.amount), 0)
          FROM payment_allocations pa WHERE pa.payment_id = p.id) AS amount
        FROM payments p WHERE p.amount > 0 AND ${EFFECTIVE}
          AND p.student_id = (SELECT student_id FROM payments WHERE id = ${paymentId}))
      SELECT me.student_id, me.amount::text AS amount, coalesce((SELECT sum(o.amount) FROM rest o
        WHERE (o.paid_at, o.id) < (me.paid_at, me.id)), 0)::text AS before
      FROM rest me WHERE me.id = ${paymentId} AND me.amount > 0`);
    return row
      ? { studentId: row.student_id, before: BigInt(row.before), amount: BigInt(row.amount) }
      : null;
  }

  private async lastPayment(where: ReturnType<typeof sql>): Promise<PaymentRef | null> {
    const [row] = await this.db.execute<{ id: string; number: string | null }>(sql`
      SELECT p.id, rc.number FROM payments p LEFT JOIN receipts rc ON rc.payment_id = p.id
      WHERE p.amount > 0 AND ${EFFECTIVE} AND ${where}
      ORDER BY p.paid_at DESC, p.id DESC LIMIT 1`);
    return row ? { paymentId: row.id, receiptNumber: row.number } : null;
  }

  private async openMonths(client: Client, studentId: string): Promise<OpenMonth[]> {
    return (await this.months(client, studentId, sql``)).filter((m) => m.billed > m.paid);
  }

  /** Oylar eskisidan; `start` — oy boshi yoki shu oyda guruhga kelgan kun (BR-3). */
  private async months(
    client: Client,
    studentId: string,
    only: ReturnType<typeof sql>,
  ): Promise<OpenMonth[]> {
    const rows = await client.execute<{
      period: string;
      billed: string;
      paid: string;
      joined: string | null;
    }>(sql`
      SELECT i.period, sum(il.amount)::text AS billed, min(e.start_date)::text AS joined,
        sum((SELECT coalesce(sum(pa.amount), 0) FROM payment_allocations pa
          JOIN payments p ON p.id = pa.payment_id
          WHERE pa.invoice_line_id = il.id AND ${EFFECTIVE}))::text AS paid
      FROM invoices i JOIN invoice_lines il ON il.invoice_id = i.id
      LEFT JOIN enrollments e ON e.id = il.enrollment_id
      WHERE i.student_id = ${studentId} AND i.status <> 'void' ${only}
      GROUP BY i.period ORDER BY i.period`);
    return rows.map((r) => {
      const first = `${r.period}-01`;
      const joined = r.joined ?? first;
      const inMonth = joined > first && joined <= monthEndYmd(r.period);
      return {
        period: r.period,
        start: inMonth ? joined : first,
        billed: BigInt(r.billed),
        paid: BigInt(r.paid),
      };
    });
  }

  /** Taqsimlanmagan pul: balans musbat bo'lsa (qarz bor ekan avans turmaydi — BR-12). */
  private async advance(client: Client, studentId: string): Promise<bigint> {
    const [row] = await client.execute<{ advance: string }>(sql`
      SELECT greatest(-coalesce(sum(le.amount), 0), 0)::text AS advance
      FROM ledger_entries le WHERE le.student_id = ${studentId}`);
    return BigInt(row?.advance ?? '0');
  }

  /**
   * Hali hisob yozilmagan birinchi oy boshi: oxirgi hisob oyidan va yopiq oydan (BR-39) keyingi oy,
   * lekin joriy oydan oldin emas — o'tgan oyga hisob yozilmaydi (qaytgan o'quvchi).
   */
  private async nextUnbilled(client: Client, studentId: string): Promise<string> {
    const [row] = await client.execute<{ last: string | null }>(
      sql`SELECT max(i.period) AS last FROM invoices i WHERE i.student_id = ${studentId}`,
    );
    const current = `${this.clock.today().slice(0, 7)}-01`;
    const closed = await this.closed.through(client);
    return [row?.last, closed]
      .filter((x): x is string => Boolean(x))
      .map(nextMonthStart)
      .reduce(later, current);
  }
}
