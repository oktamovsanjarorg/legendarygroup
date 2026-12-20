import { Inject, Injectable } from '@nestjs/common';
import type { UnpaidList, UnpaidListQueryInput } from '@lg/contracts';
import { type Database } from '@lg/db';
import { sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { StudentScopeService } from '../students/index.js';

interface Row extends Record<string, unknown> {
  student_id: string;
  full_name: string;
  group_name: string | null;
  due: string;
  paid: string;
}

/**
 * MS-24: shu oy uchun toʻlamagan/qisman toʻlagan oʻquvchilar — markaz boʻyicha.
 * Hisob `group-payments` bilan bir xil: oylik hisob qatori (`invoice_lines`) va unga taqsimlangan
 * toʻlov (`payment_allocations`); yangi hisob-kitob yoʻq. Arxivdagi oʻquvchi — «Qarzdorlar»da.
 */
@Injectable()
export class UnpaidListService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
  ) {}

  async list(user: RequestUser, q: UnpaidListQueryInput): Promise<UnpaidList> {
    this.scope.assertUnrestricted(user);
    const rows = await this.db.execute<Row>(sql`
      SELECT s.id AS student_id, s.full_name, g.name AS group_name,
        sum(l.amount)::text AS due,
        sum(coalesce((SELECT sum(a.amount) FROM payment_allocations a
                      WHERE a.invoice_line_id = l.id), 0))::text AS paid
      FROM invoice_lines l
      JOIN invoices i ON i.id = l.invoice_id AND i.status <> 'void' AND i.period = ${q.period}
      JOIN students s ON s.id = i.student_id AND s.archived_at IS NULL
      LEFT JOIN enrollments e ON e.id = l.enrollment_id
      LEFT JOIN groups g ON g.id = e.group_id
      GROUP BY s.id, s.full_name, g.id, g.name
      ORDER BY s.full_name, g.name
    `);
    const items = rows
      .map((r) => ({ r, due: BigInt(r.due), paid: BigInt(r.paid) }))
      .filter((x) => x.due > x.paid)
      .map(({ r, due, paid }) => ({
        studentId: r.student_id,
        student: r.full_name,
        group: r.group_name ?? '',
        due: due.toString(),
        paid: paid.toString(),
        remaining: (due - paid).toString(),
      }));
    const total = items.reduce((s, x) => s + BigInt(x.remaining), 0n);
    return { items, total: total.toString() };
  }
}
