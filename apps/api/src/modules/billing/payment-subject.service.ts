import { Inject, Injectable } from '@nestjs/common';
import type { PaymentMethod } from '@lg/contracts';
import {
  type Database,
  enrollments,
  groups,
  invoiceLines,
  paymentAllocations,
  payments,
} from '@lg/db';
import { eq, inArray } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface PaymentSubject {
  studentId: string;
  amount: bigint;
  method: PaymentMethod;
  paidAt: Date;
  /** To'lov taqsimlangan guruh(lar); avansda — `null`. */
  groupName: string | null;
}

/** «Qaysi to'lov» — boshqa modullar uchun (tasdiqlash so'rovi), faqat o'qiladi. */
@Injectable()
export class PaymentSubjectService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async byId(ids: readonly string[]): Promise<Map<string, PaymentSubject>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({
        id: payments.id,
        studentId: payments.studentId,
        amount: payments.amount,
        method: payments.method,
        paidAt: payments.paidAt,
        groupName: groups.name,
      })
      .from(payments)
      .leftJoin(paymentAllocations, eq(paymentAllocations.paymentId, payments.id))
      .leftJoin(invoiceLines, eq(invoiceLines.id, paymentAllocations.invoiceLineId))
      .leftJoin(enrollments, eq(enrollments.id, invoiceLines.enrollmentId))
      .leftJoin(groups, eq(groups.id, enrollments.groupId))
      .where(inArray(payments.id, [...ids]))
      .orderBy(groups.name);
    const found = new Map<string, PaymentSubject>();
    for (const { id, ...r } of rows) {
      const before = found.get(id)?.groupName?.split(', ') ?? [];
      const names = [...new Set([...before, ...(r.groupName ? [r.groupName] : [])])];
      found.set(id, { ...r, groupName: names.join(', ') || null });
    }
    return found;
  }
}
