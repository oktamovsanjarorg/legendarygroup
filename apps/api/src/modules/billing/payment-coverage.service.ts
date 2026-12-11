import { Inject, Injectable } from '@nestjs/common';
import type { PaymentPreview } from '@lg/contracts';
import type { Database, Transaction } from '@lg/db';
import {
  addDaysYmd,
  addMonthsClamped,
  calculateDiscountAmount,
  type Clock,
  coverageWithDebt,
  monthEndYmd,
  type OpenPeriod,
} from '@lg/domain';
import { sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { ClosedMonthRepository } from './closed-month.repository.js';

export type Coverage = PaymentPreview['coverage'];
type Client = Database | Transaction;

const EFFECTIVE = sql.raw('NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = p.id)');
const nextMonthStart = (period: string) => addMonthsClamped(`${period}-01`, 1);

/**
 * T-195 (BR-40): to'lov qaysi muddat uchun — taklif. Boshlanish: oxirgi to'langan kundan keyingi
 * kun, lekin hisob-kitob holatidan oldin emas (qarz bo'lsa — eng eski qarz oyi boshi yoki shu oyda
 * kelgan kun; qarz yo'q — oxirgi yozilgan hisob oyidan keyingi oy; hisob yo'q — bugun; yopiq oydan
 * (BR-39) keyin). Ochiq oy o'z qoldig'i to'langanda tugaydi: oy o'rtasida kelgan, kreditli yoki
 * qisman to'langan oyda ham chekdagi sana qarz yopilgan oyga mos. Pul taqsimotiga (BR-12) ta'sir
 * qilmaydi — faqat "qaysi muddat uchun" yozuvi.
 */
@Injectable()
export class PaymentCoverageService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
  ) {}

  async suggest(studentId: string, amount: bigint, client: Client = this.db): Promise<Coverage> {
    const paidUntil = await this.paidUntil(client, studentId);
    const open = await this.openPeriods(client, studentId);
    const next = await this.nextUnbilled(client, studentId);
    const billing = open[0]?.start ?? next;
    const afterPaid = paidUntil ? addDaysYmd(paidUntil, 1) : null;
    const from = afterPaid && afterPaid > billing ? afterPaid : billing;
    const monthlyPrice = await this.monthlyPrice(client, studentId, from);
    return {
      from,
      until: coverageWithDebt({ from, amount, monthlyPrice, open, next }),
      paidUntil,
      monthlyPrice: monthlyPrice.toString(),
    };
  }

  private async paidUntil(client: Client, studentId: string): Promise<string | null> {
    const [row] = await client.execute<{ until: string | null }>(sql`
      SELECT max(p.covers_until)::text AS until FROM payments p
      WHERE p.student_id = ${studentId} AND p.amount > 0 AND ${EFFECTIVE}`);
    return row?.until ?? null;
  }

  /** To'lanmagan oylar, eskisidan; `start` — oy boshi yoki shu oyda guruhga kelgan kun (BR-3). */
  private async openPeriods(
    client: Client,
    studentId: string,
  ): Promise<(OpenPeriod & { start: string })[]> {
    const rows = await client.execute<{ period: string; left: string; joined: string | null }>(sql`
      SELECT x.period, sum(x.left_amount)::text AS left, min(x.joined)::text AS joined FROM (
        SELECT i.period, e.start_date AS joined, il.amount -
          (SELECT coalesce(sum(pa.amount), 0) FROM payment_allocations pa
            WHERE pa.invoice_line_id = il.id
              AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = pa.payment_id)
          ) AS left_amount
        FROM invoices i JOIN invoice_lines il ON il.invoice_id = i.id
        LEFT JOIN enrollments e ON e.id = il.enrollment_id
        WHERE i.student_id = ${studentId} AND i.status <> 'void') x
      WHERE x.left_amount > 0 GROUP BY x.period ORDER BY x.period`);
    return rows.map((r) => {
      const first = `${r.period}-01`;
      const joined = r.joined ?? first;
      const inMonth = joined > first && joined <= monthEndYmd(r.period);
      return { period: r.period, outstanding: BigInt(r.left), start: inMonth ? joined : first };
    });
  }

  /** Hali hisob yozilmagan birinchi kun. */
  private async nextUnbilled(client: Client, studentId: string): Promise<string> {
    const [row] = await client.execute<{ last: string | null }>(sql`
      SELECT max(i.period) AS last FROM invoices i WHERE i.student_id = ${studentId}`);
    const start = row?.last ? nextMonthStart(row.last) : this.clock.today();
    const closed = await this.closed.through(client);
    const afterClosed = closed ? nextMonthStart(closed) : start;
    return afterClosed > start ? afterClosed : start;
  }

  /** `from` kuni faol a'zoliklar narxi (chegirma bilan); to'xtatilgan/yakunlangan guruh — yo'q. */
  private async monthlyPrice(client: Client, studentId: string, from: string): Promise<bigint> {
    const rows = await client.execute<{ price: string; pct: number | null }>(sql`
      SELECT g.monthly_price::text AS price, e.discount_percent AS pct
      FROM enrollments e JOIN groups g ON g.id = e.group_id
      WHERE e.student_id = ${studentId} AND g.status IN ('forming', 'active')
        AND (e.end_date IS NULL OR e.end_date >= ${from}::date)`);
    return rows.reduce((sum, r) => {
      const base = BigInt(r.price);
      const off = calculateDiscountAmount(base, { type: 'percent', percent: r.pct ?? 0 });
      return sum + base - off;
    }, 0n);
  }
}
