import { Inject, Injectable } from '@nestjs/common';
import type { Transaction } from '@lg/db';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { DebtWriteOffRepository } from './debt-write-off.repository.js';

interface ReversedPayment {
  studentId: string;
  paymentId: string;
  reversalPaymentId: string;
}

/**
 * BR-39 (T-526): yopiq oyni yopgan to'lov storno qilinsa, o'sha oy qarzi qaytib chiqmaydi —
 * bo'shagan qoldiq shu tranzaksiyada `write_off` bilan kechiriladi. Oy yopilgandan keyin ataylab
 * kiritilgan eski qarz (T-145) va ochiq oylar tegilmaydi: ularning qarzi odatdagidek qaytadi.
 */
@Injectable()
export class ClosedMonthStornoService {
  constructor(
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
    @Inject(DebtWriteOffRepository) private readonly repo: DebtWriteOffRepository,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /** Teskari to'lov yozilgandan keyin, avans qo'llanishidan oldin (avans yopiq oyga ketmasin). */
  async forgive(tx: Transaction, p: ReversedPayment, ctx: AuditContext): Promise<void> {
    const closedThrough = await this.closed.through(tx);
    if (closedThrough === null) return;
    const settled = await this.closed.settledLineIds(tx, p.paymentId);
    if (settled.size === 0) return;
    const lines = (await this.repo.outstandingLines(closedThrough, tx, [p.studentId])).filter((l) =>
      settled.has(l.lineId),
    );
    if (lines.length === 0) return;
    await this.repo.writeOffLines(tx, lines);
    const amount = lines.reduce((sum, l) => sum + l.outstanding, 0n).toString();
    await this.audit.record(
      ctx,
      {
        action: 'billing.closed_month.forgive',
        entity: 'student',
        entityId: p.studentId,
        before: { debt: amount },
        after: {
          writtenOff: amount,
          closedThrough,
          periods: [...new Set(lines.map((l) => l.period))],
          paymentId: p.paymentId,
          reversalPaymentId: p.reversalPaymentId,
        },
      },
      tx,
    );
  }
}
