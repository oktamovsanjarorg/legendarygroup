import { Inject, Injectable } from '@nestjs/common';
import type { PaymentHistory, PaymentHistoryItem, PaymentHistoryQueryInput } from '@lg/contracts';
import { type Database, payments, receiptCancellations, receipts, students } from '@lg/db';
import { tashkentDayRange } from '@lg/domain';
import { and, desc, eq, gte, isNotNull, isNull, lt, sql } from 'drizzle-orm';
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

/** MS-24 (T-153): markazning barcha to'lovlari — faqat markazni to'liq ko'radigan xodimga. */
@Injectable()
export class PaymentHistoryService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
  ) {}

  async list(user: RequestUser, q: PaymentHistoryQueryInput): Promise<PaymentHistory> {
    this.studentScope.assertUnrestricted(user);
    const period = and(
      gte(payments.paidAt, tashkentDayRange(q.from).start),
      lt(payments.paidAt, tashkentDayRange(q.to).end),
      q.method ? eq(payments.method, q.method) : undefined,
    );
    const view = q.view === 'paid' ? accepted : q.view === 'cancelled' ? cancelled : undefined;
    const after = q.cursor
      ? sql`(${payments.paidAt}, ${payments.id}) < (select c.paid_at, c.id from payments c where c.id = ${q.cursor})`
      : undefined;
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
      .where(and(period, view, after))
      .orderBy(desc(payments.paidAt), desc(payments.id))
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
      counts: await this.counts(period),
      nextCursor: rows.length > q.limit ? (page.at(-1)?.p.id ?? null) : null,
    };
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
