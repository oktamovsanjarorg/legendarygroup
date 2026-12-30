import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type ExpenseRow, expenses, files, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { eq } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { ArchiveService } from '../archive/index.js';

/** jsonb dan qaytgan koʻrinish: bigint va vaqt — satr. */
type Stored = Omit<ExpenseRow, 'amount' | 'createdAt'> & { amount: string; createdAt: string };

/** T-605: oʻchirilgan xarajat arxivda — hisobotga kirmaydi, qaytarsa boʻladi. */
@Injectable()
export class ExpenseArchive implements OnModuleInit {
  constructor(
    @Inject(ArchiveService) private readonly archive: ArchiveService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.archive.register('expense', (payload, { tx }) => this.restore(tx, payload as Stored));
  }

  put(tx: Transaction, actorId: string | null, row: ExpenseRow): Promise<void> {
    return this.archive.put(tx, actorId, {
      kind: 'expense',
      entityId: row.id,
      summary: {
        title: row.note ?? '',
        category: row.category,
        amount: row.amount.toString(),
        date: row.date,
      },
      payload: row,
    });
  }

  private async restore(tx: Transaction, row: Stored): Promise<void> {
    // Fayl saqlash muddati tugab oʻchirilgan boʻlishi mumkin — xarajat baribir qaytadi.
    const [file] = row.fileId
      ? await tx.select({ id: files.id }).from(files).where(eq(files.id, row.fileId))
      : [];
    await tx.insert(expenses).values({
      ...row,
      amount: BigInt(row.amount),
      fileId: file?.id ?? null,
      createdAt: new Date(row.createdAt),
      updatedAt: this.clock.now(),
    });
  }
}
