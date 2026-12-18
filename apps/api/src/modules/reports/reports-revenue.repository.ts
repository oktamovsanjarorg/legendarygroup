import { REVENUE_UNASSIGNED, type RevenueGroupBy, type RevenueScope } from '@lg/contracts';
import type { Database } from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { sql, type SQL } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface RevenueRowItem {
  id: string;
  name: string;
  totalRevenue: bigint;
  paymentCount: number;
  studentCount: number;
}

export interface RevenueReport {
  items: RevenueRowItem[];
  totalRevenue: bigint;
  totalPayments: number;
}

export interface DateFilter {
  /** Toshkent kuni (`YYYY-MM-DD`), ikkala chegara kiradi. */
  from?: string | undefined;
  to?: string | undefined;
}

export type RevenueFilter = DateFilter & {
  [K in keyof RevenueScope]?: RevenueScope[K] | undefined;
};

interface Raw extends Record<string, unknown> {
  id: string | null;
  name: string | null;
  is_total: boolean;
  total: string;
  payments: number;
  students: number;
}

const toItem = (r: Raw): RevenueRowItem => ({
  id: r.id ?? REVENUE_UNASSIGNED,
  name: r.name ?? '',
  totalRevenue: BigInt(r.total),
  paymentCount: Number(r.payments),
  studentCount: Number(r.students),
});

/** Guruh bor, lekin belgisi yo'q — `unset`; guruhi aniqlanmagan — `NULL` (`unassigned`). */
const labelled = (value: SQL): SQL =>
  sql`CASE WHEN g.id IS NULL THEN NULL ELSE coalesce(${value}, 'unset') END`;

/** Kesim → kalit va nom. Ustoz — to'lov kunidagi asosiy ustoz. */
const DIMENSION: Record<RevenueGroupBy, { id: SQL; name: SQL }> = {
  month: { id: sql`to_char(a.day, 'YYYY-MM')`, name: sql`to_char(a.day, 'YYYY-MM')` },
  course: { id: sql`c.id::text`, name: sql`c.name` },
  group: { id: sql`g.id::text`, name: sql`g.name` },
  teacher: { id: labelled(sql`tch.id::text`), name: sql`tch.full_name` },
  place: { id: labelled(sql`g.place`), name: sql`g.place` },
  subject: {
    id: labelled(sql`g.subject || '|' || coalesce(g.place, '')`),
    name: sql`CASE WHEN g.subject IS NOT NULL THEN concat_ws(' · ', g.subject, g.place) END`,
  },
};

/**
 * Daromad (FR-DASH-2, BR-49): sof tushum — storno va qaytarish ayriladi (P&L bilan bir xil). Har
 * to'lov guruhga yoziladi, shuning uchun jami har kesimda bir xil.
 */
@Injectable()
export class ReportsRevenueRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /**
   * To'lovlar. `src`, `src_day` — storno uchun asl to'lov va uning kuni: storno pul qaysi guruh va
   * ustozga yozilgan bo'lsa, o'shandan ayriladi. `counted` — bekor qilinmagan kirim (sonlar uchun).
   */
  private source(branchId: string, { from, to }: DateFilter): SQL {
    return sql`SELECT p.id, p.student_id, p.amount, coalesce(p.reversal_of, p.id) AS src,
        (p.paid_at AT TIME ZONE 'Asia/Tashkent')::date AS day,
        (coalesce(o.paid_at, p.paid_at) AT TIME ZONE 'Asia/Tashkent')::date AS src_day,
        (p.amount > 0 AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = p.id)) AS counted
      FROM payments p
      LEFT JOIN payments o ON o.id = p.reversal_of
      WHERE p.branch_id = ${branchId}
        ${from ? sql`AND p.paid_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Tashkent')` : sql``}
        ${to ? sql`AND p.paid_at < ((${to}::date + 1)::timestamp AT TIME ZONE 'Asia/Tashkent')` : sql``}`;
  }

  /**
   * BR-49: taqsimlangan qism — hisob qatori guruhiga; qolgani (avans, qaytarish) — o'quvchining
   * shu kungi yagona guruhiga (hali boshlamagan bo'lsa — yagona yozilgan guruhiga).
   */
  private attributed(branchId: string, filter: DateFilter): SQL {
    return sql`WITH x AS (${this.source(branchId, filter)}),
      allocated AS (
        SELECT x.id, e.group_id, (sign(x.amount) * sum(pa.amount))::bigint AS part
        FROM x
        JOIN payment_allocations pa ON pa.payment_id = x.src
        JOIN invoice_lines il ON il.id = pa.invoice_line_id
        JOIN enrollments e ON e.id = il.enrollment_id
        GROUP BY x.id, x.amount, e.group_id
      ),
      parts AS (
        SELECT id, group_id, part FROM allocated
        UNION ALL
        SELECT x.id, solo.group_id, rest.part
        FROM x
        CROSS JOIN LATERAL (
          SELECT x.amount - coalesce(sum(al.part), 0)::bigint AS part
          FROM allocated al WHERE al.id = x.id
        ) rest
        LEFT JOIN LATERAL (
          SELECT CASE
            WHEN cardinality(s.active) = 1 THEN s.active[1]
            WHEN s.active IS NULL AND cardinality(s.every) = 1 THEN s.every[1]
          END AS group_id
          FROM (
            SELECT array_agg(DISTINCT e.group_id) AS every,
              array_agg(DISTINCT e.group_id) FILTER (
                WHERE e.start_date <= x.src_day AND (e.end_date IS NULL OR e.end_date >= x.src_day)
              ) AS active
            FROM enrollments e WHERE e.student_id = x.student_id
          ) s
        ) solo ON true
        WHERE rest.part <> 0
      ),
      a AS (
        SELECT x.id, x.student_id, x.day, x.src_day, x.counted, parts.group_id, parts.part
        FROM parts JOIN x ON x.id = parts.id
      )`;
  }

  async report(
    branchId: string,
    groupBy: RevenueGroupBy,
    filter: RevenueFilter,
  ): Promise<RevenueReport> {
    const { id, name } = DIMENSION[groupBy];
    const { place, subject, teacherId } = filter;
    const order = groupBy === 'month' ? sql`1 DESC` : sql`sum(a.part) DESC, 2`;
    const rows = await this.db.execute<Raw>(sql`
      ${this.attributed(branchId, filter)}
      SELECT ${id} AS id, ${name} AS name, GROUPING(${id}) = 1 AS is_total,
        coalesce(sum(a.part), 0)::bigint::text AS total,
        (count(DISTINCT a.id) FILTER (WHERE a.counted))::int AS payments,
        (count(DISTINCT a.student_id) FILTER (WHERE a.counted))::int AS students
      FROM a
      LEFT JOIN groups g ON g.id = a.group_id
      LEFT JOIN courses c ON c.id = g.course_id
      LEFT JOIN LATERAL (
        SELECT u.id, u.full_name FROM group_teachers gt JOIN users u ON u.id = gt.teacher_id
        WHERE gt.group_id = g.id AND gt.role = 'main' AND gt.from_date <= a.src_day
          AND (gt.to_date IS NULL OR gt.to_date >= a.src_day)
        ORDER BY gt.from_date DESC LIMIT 1
      ) tch ON true
      WHERE true
        ${place ? sql`AND g.place = ${place}` : sql``}
        ${subject ? sql`AND g.subject = ${subject}` : sql``}
        ${teacherId ? sql`AND tch.id = ${teacherId}` : sql``}
      GROUP BY GROUPING SETS ((1, 2), ())
      ORDER BY ${order}`);
    const all = [...rows];
    const total = all.find((r) => r.is_total);
    return {
      items: all.filter((r) => !r.is_total).map(toItem),
      totalRevenue: BigInt(total?.total ?? '0'),
      totalPayments: Number(total?.payments ?? 0),
    };
  }
}
