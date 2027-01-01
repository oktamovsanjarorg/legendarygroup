import { Inject, Injectable } from '@nestjs/common';
import { type Database } from '@lg/db';
import { tashkentMonthRange, type TeacherLessonMetrics } from '@lg/domain';
import { sql, type SQL } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Shartnoma qaysi guruhlarga tegishli: bitta guruh yoki "qolgan hammasi". */
export interface GroupScope {
  only?: string;
  exclude: string[];
}

/** Kunlar oralig'i (`to` — kirmaydi) va guruhlar doirasi. */
export interface DayRange {
  from: string;
  to: string;
  scope: GroupScope;
}

/** `YYYY-MM` → oyning birinchi kuni va keyingi oyning birinchi kuni (`date` taqqoslash uchun). */
export function periodDays(period: string): { first: string; next: string } {
  const [y, m] = period.split('-').map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`;
  return { first: `${period}-01`, next };
}

function scopeSql(column: SQL, scope: GroupScope): SQL {
  if (scope.only) return sql`AND ${column} = ${scope.only}`;
  if (scope.exclude.length === 0) return sql``;
  return sql`AND ${column} NOT IN (${sql.join(
    scope.exclude.map((id) => sql`${id}::uuid`),
    sql`, `,
  )})`;
}

const toInt = (v: unknown): number => Number(v ?? 0);

/**
 * Oylik hisobi uchun o'qish so'rovlari (BR-23…BR-25). Ustoz guruhi — `group_teachers.role = 'main'`
 * va tayinlov muddati (`from_date`…`to_date`) dars/to'lov sanasini qamraydi.
 */
@Injectable()
export class PayrollMetricsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async lessonMetrics(
    teacherId: string,
    { from, to, scope }: DayRange,
  ): Promise<Omit<TeacherLessonMetrics, 'substituteLessonsTaughtAsSub'>> {
    const rows = await this.db.execute<{ total: number; by_others: number }>(sql`
      SELECT count(DISTINCT l.id)::int AS total,
             count(DISTINCT l.id) FILTER (WHERE l.teacher_id <> ${teacherId})::int AS by_others
      FROM lessons l
      WHERE l.date >= ${from} AND l.date < ${to} AND l.status <> 'cancelled'
        ${scopeSql(sql`l.group_id`, scope)}
        AND EXISTS (
          SELECT 1 FROM group_teachers gt
          WHERE gt.group_id = l.group_id AND gt.teacher_id = ${teacherId} AND gt.role = 'main'
            AND gt.from_date <= l.date AND (gt.to_date IS NULL OR gt.to_date >= l.date)
        )
    `);
    const row = rows[0];
    return {
      totalScheduledLessons: toInt(row?.total),
      substituteLessonsTaughtByOthers: toInt(row?.by_others),
    };
  }

  async substituteLessonsTaught(teacherId: string, period: string): Promise<number> {
    const { first, next } = periodDays(period);
    const rows = await this.db.execute<{ n: number }>(sql`
      SELECT count(*)::int AS n FROM lessons l
      WHERE l.teacher_id = ${teacherId} AND l.is_substitute
        AND l.date >= ${first} AND l.date < ${next} AND l.status <> 'cancelled'
    `);
    return toInt(rows[0]?.n);
  }

  /**
   * BR-24: shu oyda (Toshkent) ustoz guruhlariga taqsimlangan to'lovlar — taqsimlangan kun
   * bo'yicha (Q-104): oldindan to'langan avans keyingi oylarda hisobga tushganda ham sanaladi.
   * Taqsimot emas, uning harakatlari qo'shiladi (T-636): hisob tuzatilib bo'shagan pul o'sha kuni
   * ayriladi, qayta qo'llangani qo'shiladi — bir pul ikki oyda sanalmaydi, o'tgan oy o'zgarmaydi.
   * Shu oy oxirigacha storno qilingan to'lov hisobga olinmaydi; oldingi oyda taqsimlangani shu
   * oyda storno qilinsa — shu oy bazasidan ayriladi (yopilgan hisob o'zgarmaydi, BR-27).
   */
  async collectedBase(teacherId: string, period: string, days: DayRange): Promise<bigint> {
    const month = tashkentMonthRange(period);
    const monthStart = sql`${month.start.toISOString()}::timestamptz`;
    const monthEnd = sql`${month.end.toISOString()}::timestamptz`;
    const from = sql`(${days.from}::date::timestamp AT TIME ZONE 'Asia/Tashkent')`;
    const to = sql`(${days.to}::date::timestamp AT TIME ZONE 'Asia/Tashkent')`;
    const teacherOwns = sql`EXISTS (
      SELECT 1 FROM group_teachers gt
      WHERE gt.group_id = m.group_id AND gt.teacher_id = ${teacherId} AND gt.role = 'main'
        AND gt.from_date <= (m.created_at AT TIME ZONE 'Asia/Tashkent')::date
        AND (gt.to_date IS NULL OR gt.to_date >= (m.created_at AT TIME ZONE 'Asia/Tashkent')::date)
    ) ${scopeSql(sql`m.group_id`, days.scope)}`;
    const rows = await this.db.execute<{ total: string }>(sql`
      SELECT (
        COALESCE((SELECT sum(m.amount) FROM payment_allocation_moves m
          WHERE m.created_at >= ${from} AND m.created_at < ${to} AND ${teacherOwns}
            AND NOT EXISTS (SELECT 1 FROM payments r
              WHERE r.reversal_of = m.payment_id AND r.paid_at < ${monthEnd})
        ), 0)
        - COALESCE((SELECT sum(m.amount) FROM payment_allocation_moves m
          JOIN payments r ON r.reversal_of = m.payment_id
          WHERE r.paid_at >= ${from} AND r.paid_at < ${to}
            AND m.created_at < ${monthStart} AND ${teacherOwns}
        ), 0)
      )::text AS total
    `);
    return BigInt(rows[0]?.total ?? '0');
  }

  /**
   * BR-24 muqobil baza (sozlama): shu davr uchun chiqarilgan invoice qatorlari jami (void
   * bo'lmagan), davrdagi birinchi asosiy ustozga.
   */
  async accruedBase(teacherId: string, period: string, scope: GroupScope): Promise<bigint> {
    const { first, next } = periodDays(period);
    // Hisob bitta ustozga: davrdagi birinchi asosiy ustoz (oy o'rtasida almashsa — ikki marta
    // hisoblanmaydi; collectedBase to'lov kunidagi ustozga beradi).
    const teacherOwns = sql`${teacherId} = (
      SELECT gt.teacher_id FROM group_teachers gt
      WHERE gt.group_id = e.group_id AND gt.role = 'main'
        AND gt.from_date < ${next}::date
        AND (gt.to_date IS NULL OR gt.to_date >= ${first}::date)
      ORDER BY gt.from_date, gt.id
      LIMIT 1
    ) ${scopeSql(sql`e.group_id`, scope)}`;

    const rows = await this.db.execute<{ total: string }>(sql`
      SELECT COALESCE(sum(il.amount), 0)::text AS total
      FROM invoice_lines il
      JOIN invoices inv ON inv.id = il.invoice_id
      JOIN enrollments e ON e.id = il.enrollment_id
      WHERE inv.period = ${period}
        AND inv.status <> 'void'
        AND ${teacherOwns}
    `);
    const total = BigInt(rows[0]?.total ?? '0');
    return total > 0n ? total : 0n;
  }
}
