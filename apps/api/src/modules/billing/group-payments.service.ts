import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  GroupPaymentRow,
  GroupPaymentsQueryInput,
  GroupPaymentsResponse,
  GroupPayStatus,
} from '@lg/contracts';
import { type Database, groups, lineAllocatedSql } from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';
import { diffInDays } from './debtors.service.js';
import { PaymentCoverageService } from './payment-coverage.service.js';

interface Row extends Record<string, unknown> {
  student_id: string;
  full_name: string;
  code: number;
  phone: string | null;
  due: string;
  paid: string;
  to_close: string;
  older: string;
  debt_periods: string[];
  advance: string;
  oldest_due: string | null;
  archived: boolean;
}

/** Oyning birinchi kuni va keyingi oyning birinchi kuni (`YYYY-MM-DD`). */
function monthBounds(period: string): { first: string; next: string } {
  const [y, m] = period.split('-').map(Number) as [number, number];
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return { first: `${period}-01`, next: `${ny}-${String(nm).padStart(2, '0')}-01` };
}

function statusOf(due: bigint, paid: bigint): GroupPayStatus {
  if (due <= 0n) return 'none';
  if (paid >= due) return 'paid';
  return paid > 0n ? 'partial' : 'unpaid';
}

/**
 * T-225 (Sherzod modeli): guruhning shu oydagi aʼzolari va har birining shu oy uchun
 * hisob/toʻlov holati. `toClose` — shu oygacha (shu oy ham) barcha qoldiq: toʻlov BR-12 boʻyicha
 * avval eski qarzni yopadi, shuning uchun shu oyni yopish uchun aynan shuncha kerak.
 * Arxivdagi oʻquvchi roʻyxatda yoʻq (FR-STU-6; qarzi — «Qarzdorlar»da), lekin uning toʻlagan puli
 * `collected`da qoladi: kassa tushumi kamayib koʻrinmasin.
 * Faqat markazni toʻliq koʻradigan xodim (Director/Admin) — boshqa oʻquvchilarning pul holati.
 */
@Injectable()
export class GroupPaymentsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(PaymentCoverageService) private readonly coverage: PaymentCoverageService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async list(user: RequestUser, q: GroupPaymentsQueryInput): Promise<GroupPaymentsResponse> {
    this.scope.assertUnrestricted(user);
    const [group] = await this.db
      .select({ id: groups.id, name: groups.name })
      .from(groups)
      .where(eq(groups.id, q.groupId));
    if (!group) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const raw = await this.rows(q.groupId, q.period);
    const today = this.clock.today();
    const rows = await Promise.all(raw.filter((r) => !r.archived).map((r) => this.row(r, today)));
    const billed = rows.filter((r) => r.status !== 'none');
    return {
      group,
      period: q.period,
      rows,
      totals: {
        paidCount: billed.filter((r) => r.status === 'paid').length,
        billedCount: billed.length,
        debtorCount: billed.filter((r) => r.status !== 'paid').length,
        collected: raw.reduce((s, r) => s + BigInt(r.paid), 0n).toString(),
      },
    };
  }

  private async row(r: Row, today: string): Promise<GroupPaymentRow> {
    const due = BigInt(r.due);
    const paid = BigInt(r.paid);
    const toClose = BigInt(r.to_close);
    return {
      studentId: r.student_id,
      fullName: r.full_name,
      code: r.code,
      phone: r.phone,
      due: due.toString(),
      paid: paid.toString(),
      status: statusOf(due, paid),
      toClose: (toClose > 0n ? toClose : 0n).toString(),
      olderDebt: r.older,
      debtPeriods: r.debt_periods,
      advance: r.advance,
      paidUntil: toClose > 0n ? null : await this.coverage.paidUntil(r.student_id),
      overdueDays: r.oldest_due ? Math.max(0, diffInDays(today, r.oldest_due)) : 0,
    };
  }

  private async rows(groupId: string, period: string): Promise<Row[]> {
    const { first, next } = monthBounds(period);
    return this.db.execute<Row>(sql`
      WITH members AS (
        SELECT DISTINCT e.student_id FROM enrollments e
        WHERE e.group_id = ${groupId} AND e.start_date < ${next}
          AND (e.end_date IS NULL OR e.end_date >= ${first})
      ),
      line_state AS (
        SELECT i.student_id, i.period, i.due_date, e.group_id, l.amount,
               ${lineAllocatedSql(sql`l.id`)} AS paid
        FROM invoice_lines l
        JOIN invoices i ON i.id = l.invoice_id AND i.status <> 'void'
        LEFT JOIN enrollments e ON e.id = l.enrollment_id
        WHERE i.student_id IN (SELECT student_id FROM members) AND i.period <= ${period}
      )
      SELECT s.id AS student_id, s.full_name, s.code, s.phone, s.archived_at IS NOT NULL AS archived,
        coalesce(sum(ls.amount) FILTER (WHERE ls.period = ${period} AND ls.group_id = ${groupId}), 0)::text AS due,
        coalesce(sum(ls.paid) FILTER (WHERE ls.period = ${period} AND ls.group_id = ${groupId}), 0)::text AS paid,
        coalesce(sum(ls.amount - ls.paid), 0)::text AS to_close,
        greatest(coalesce(sum(ls.amount - ls.paid) FILTER (WHERE ls.period < ${period}), 0), 0)::text AS older,
        ARRAY(SELECT d.period FROM line_state d WHERE d.student_id = s.id
              GROUP BY d.period HAVING sum(d.amount - d.paid) > 0 ORDER BY d.period) AS debt_periods,
        greatest(-(SELECT coalesce(sum(le.amount), 0) FROM ledger_entries le
                   WHERE le.student_id = s.id), 0)::text AS advance,
        (SELECT min(o.due_date) FROM (
           SELECT min(d.due_date) AS due_date FROM line_state d WHERE d.student_id = s.id
           GROUP BY d.period HAVING sum(d.amount - d.paid) > 0) o)::text AS oldest_due
      FROM members m
      JOIN students s ON s.id = m.student_id
      LEFT JOIN line_state ls ON ls.student_id = s.id
      GROUP BY s.id, s.full_name, s.code, s.phone, s.archived_at
      ORDER BY s.full_name
    `);
  }
}
