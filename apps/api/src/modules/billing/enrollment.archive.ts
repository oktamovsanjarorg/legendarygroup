import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { invoiceLines, invoices, type Transaction } from '@lg/db';
import { computeInvoiceTotal } from '@lg/domain';
import { and, eq, gt } from 'drizzle-orm';
import { archiveConflict, ArchiveService, type RestoreContext } from '../archive/index.js';
import { EnrollmentsService, type Removed } from '../students/index.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { DiscountsRepository } from './discounts.repository.js';

interface Line {
  id: string;
  invoiceId: string;
  branchId: string;
  amount: bigint;
}

type Stored = Removed & {
  /** Aʼzolikka bogʻlangan barcha qatorlar (oʻchirishda `enrollment_id` boʻshaydi). */
  lineIds: string[];
  /** Nolga tushirilgan qatorlarning oldingi summasi. */
  lines: (Omit<Line, 'amount'> & { amount: string })[];
};

/** T-605: «butunlay olib tashlash» arxivda — qaytarilsa aʼzolik va hisob qatorlari tiklanadi. */
@Injectable()
export class EnrollmentArchive implements OnModuleInit {
  constructor(
    @Inject(ArchiveService) private readonly archive: ArchiveService,
    @Inject(EnrollmentsService) private readonly enrollments: EnrollmentsService,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(DiscountsRepository) private readonly repo: DiscountsRepository,
  ) {}

  onModuleInit(): void {
    this.archive.register('enrollment', (payload, at) => this.restore(payload as Stored, at));
  }

  async lineIds(tx: Transaction, enrollmentId: string): Promise<string[]> {
    const rows = await tx
      .select({ id: invoiceLines.id })
      .from(invoiceLines)
      .where(eq(invoiceLines.enrollmentId, enrollmentId));
    return rows.map((r) => r.id);
  }

  put(
    tx: Transaction,
    actorId: string | null,
    { removed, lineIds, lines }: { removed: Removed; lineIds: string[]; lines: readonly Line[] },
  ): Promise<void> {
    const amounts = lines.map(({ id, invoiceId, branchId, amount }) => ({
      id,
      invoiceId,
      branchId,
      amount,
    }));
    return this.archive.put(tx, actorId, {
      kind: 'enrollment',
      entityId: removed.enrollment.id,
      summary: {
        title: removed.studentName,
        detail: removed.groupName,
        date: removed.enrollment.startDate,
      },
      payload: { ...removed, lineIds, lines: amounts },
    });
  }

  private async restore(stored: Stored, { tx, archivedAt }: RestoreContext): Promise<void> {
    const { studentId, id } = stored.enrollment;
    await this.balance.lockStudent(tx, studentId);
    if (stored.reopened) await this.assertNotBilled(tx, stored.reopened.id, archivedAt);
    await this.enrollments.restoreRemoved(tx, stored);
    for (const lineId of stored.lineIds) {
      await tx.update(invoiceLines).set({ enrollmentId: id }).where(eq(invoiceLines.id, lineId));
    }
    for (const l of stored.lines) await this.recharge(tx, studentId, l);
    await this.balance.applyAdvance(tx, studentId);
    await this.balance.refreshInvoiceStatuses(tx, studentId);
  }

  /** Eski guruhda keyin yangi hisob yozilgan boʻlsa, qaytarish oyni ikki marta hisoblardi. */
  private async assertNotBilled(tx: Transaction, enrollmentId: string, since: Date): Promise<void> {
    const [later] = await tx
      .select({ id: invoiceLines.id })
      .from(invoiceLines)
      .where(
        and(
          eq(invoiceLines.enrollmentId, enrollmentId),
          gt(invoiceLines.createdAt, since),
          gt(invoiceLines.amount, 0n),
        ),
      )
      .limit(1);
    if (later) throw archiveConflict();
  }

  /** Nolga tushirilgan qator oʻz summasiga qaytadi; ledger'da teskari yozuv. */
  private async recharge(tx: Transaction, studentId: string, l: Stored['lines'][number]) {
    const amount = BigInt(l.amount);
    await this.repo.setInvoiceLineAmount(l.id, amount, tx);
    const total = computeInvoiceTotal(await this.repo.findInvoiceLines(l.invoiceId, tx));
    await this.repo.updateInvoiceTotal(l.invoiceId, total, tx);
    // Bekor qilingan hisob yana ochiladi; aniq holatini `refreshInvoiceStatuses` qoʻyadi.
    await tx.update(invoices).set({ status: 'open' }).where(eq(invoices.id, l.invoiceId));
    await this.repo.insertLedgerEntry(
      {
        branchId: l.branchId,
        studentId,
        entryType: 'discount',
        amount,
        refTable: 'invoice_lines',
        refId: l.id,
      },
      tx,
    );
  }
}
