import { Inject, Injectable } from '@nestjs/common';
import type {
  PaymentHistory,
  PaymentHistoryItem,
  PaymentHistoryQueryInput,
  PaymentMethod,
} from '@lg/contracts';
import { type Database, payments, receiptCancellations, receipts, students } from '@lg/db';
import { tashkentDayRange } from '@lg/domain';
import { and, asc, desc, eq, gte, isNotNull, isNull, lt, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { paymentKind } from './payment-kind.js';

/** Haqiqiy qabul qilingan toʻlov: storno/qaytarish emas va chek bekor qilinmagan. */
const accepted = and(
  isNull(payments.reversalOf),
  sql`${payments.amount} > 0`,
  isNull(receiptCancellations.receiptId),
);
const cancelled = isNotNull(receiptCancellations.receiptId);

const inRange = (q: PaymentHistoryQueryInput) =>
  and(
    gte(payments.paidAt, tashkentDayRange(q.from).start),
    lt(payments.paidAt, tashkentDayRange(q.to).end),
  );

/** Tartib va keyset cursor: har tartibda (kalit, id) — sahifalar takrorlanmaydi, tushib qolmaydi. */
function orderOf(q: PaymentHistoryQueryInput) {
  const way = q.dir === 'asc' ? asc : desc;
  const beyond = sql.raw(q.dir === 'asc' ? '>' : '<');
  // Ism kaliti «Oʻquvchilar» roʻyxati bilan bir xil: apostrof shakllari farqsiz.
  const key = {
    date: { now: sql`${payments.paidAt}`, then: sql`c.paid_at` },
    amount: { now: sql`${payments.amount}`, then: sql`c.amount` },
    name: {
      now: sql`translate(${students.searchName}, '''', '') collate "C"`,
      then: sql`translate(s.search_name, '''', '') collate "C"`,
    },
  }[q.sort];
  return {
    by: [way(key.now), way(payments.id)],
    after: (id: string) =>
      sql`(${key.now}, ${payments.id}) ${beyond} (select ${key.then}, c.id from payments c join students s on s.id = c.student_id where c.id = ${id}::uuid)`,
  };
}

/** MS-24 (T-153): markazning barcha to'lovlari — faqat markazni to'liq ko'radigan xodimga. */
@Injectable()
export class PaymentHistoryService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
  ) {}

  async list(user: RequestUser, q: PaymentHistoryQueryInput): Promise<PaymentHistory> {
    this.studentScope.assertUnrestricted(user);
    const period = and(inRange(q), q.method ? eq(payments.method, q.method) : undefined);
    const view = q.view === 'paid' ? accepted : q.view === 'cancelled' ? cancelled : undefined;
    const order = orderOf(q);
    const rows = await this.db
      .select({
        p: payments,
        student: students.fullName,
        receiptNumber: receipts.number,
        cancelledId: receiptCancellations.receiptId,
        cancelReason: receiptCancellations.reason,
        cancelledAt: receiptCancellations.createdAt,
      })
      .from(payments)
      .innerJoin(students, eq(students.id, payments.studentId))
      .leftJoin(receipts, eq(receipts.paymentId, payments.id))
      .leftJoin(receiptCancellations, eq(receiptCancellations.receiptId, receipts.id))
      .where(and(period, view, q.cursor ? order.after(q.cursor) : undefined))
      .orderBy(...order.by)
      .limit(q.limit + 1);
    const [sum] = await this.db
      .select({ total: sql<string>`coalesce(sum(${payments.amount}), 0)::text` })
      .from(payments)
      .where(period);
    const page = rows.slice(0, q.limit);
    return {
      items: page.map((r): PaymentHistoryItem => ({
        id: r.p.id,
        studentId: r.p.studentId,
        student: r.student,
        kind: paymentKind(r.p),
        amount: r.p.amount.toString(),
        method: r.p.method,
        paidAt: r.p.paidAt.toISOString(),
        receiptNumber: r.receiptNumber,
        cancelled: r.cancelledId !== null,
        cancelReason: r.cancelReason,
        cancelledAt: r.cancelledAt?.toISOString() ?? null,
        coversFrom: r.p.coversFrom,
        coversUntil: r.p.coversUntil,
      })),
      total: sum?.total ?? '0',
      byMethod: await this.byMethod(q),
      counts: await this.counts(period),
      nextCursor: rows.length > q.limit ? (page.at(-1)?.p.id ?? null) : null,
    };
  }

  /** Davrdagi sof tushum har usul boʻyicha. */
  private async byMethod(q: PaymentHistoryQueryInput): Promise<PaymentHistory['byMethod']> {
    const rows = await this.db
      .select({
        method: payments.method,
        total: sql<string>`coalesce(sum(${payments.amount}), 0)::text`,
      })
      .from(payments)
      .where(inRange(q))
      .groupBy(payments.method);
    const of = new Map(rows.map((r) => [r.method, r.total]));
    const at = (m: PaymentMethod) => of.get(m) ?? '0';
    return { cash: at('cash'), card: at('card'), bank: at('bank'), other: at('other') };
  }

  /** Davrdagi (usul filtri bilan) qabul qilingan va bekor qilingan toʻlovlar soni. */
  private async counts(period: ReturnType<typeof and>): Promise<PaymentHistory['counts']> {
    const [n] = await this.db
      .select({
        paid: sql<number>`count(*) filter (where ${accepted})::int`,
        cancelled: sql<number>`count(*) filter (where ${cancelled})::int`,
      })
      .from(payments)
      .leftJoin(receipts, eq(receipts.paymentId, payments.id))
      .leftJoin(receiptCancellations, eq(receiptCancellations.receiptId, receipts.id))
      .where(period);
    return { paid: n?.paid ?? 0, cancelled: n?.cancelled ?? 0 };
  }
}
