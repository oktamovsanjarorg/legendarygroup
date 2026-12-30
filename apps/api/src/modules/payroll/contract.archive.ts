import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { type TeacherContractRow, teacherContracts, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { archiveConflict, ArchiveService } from '../archive/index.js';
import { overlaps } from './contract-overlap.js';
import { PayrollTermsRepository } from './payroll-terms.repository.js';

type Money = 'fixedAmount' | 'perLessonRate';
type Stored = Omit<TeacherContractRow, Money | 'createdAt' | 'updatedAt'> &
  Record<Money | 'createdAt', string>;

/** T-605: oʻchirilgan shartnoma arxivda — oylik hisobiga kirmaydi, qaytarsa boʻladi. */
@Injectable()
export class ContractArchive implements OnModuleInit {
  constructor(
    @Inject(ArchiveService) private readonly archive: ArchiveService,
    @Inject(PayrollTermsRepository) private readonly repo: PayrollTermsRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  onModuleInit(): void {
    this.archive.register('contract', (payload, { tx }) => this.restore(tx, payload as Stored));
  }

  async put(tx: Transaction, actorId: string, row: TeacherContractRow): Promise<void> {
    const found = (await this.repo.contracts(row.teacherId)).find((r) => r.c.id === row.id);
    await this.archive.put(tx, actorId, {
      kind: 'contract',
      entityId: row.id,
      summary: {
        title: found?.teacherName ?? '',
        detail: found?.groupName ?? undefined,
        date: row.validFrom,
      },
      payload: row,
    });
  }

  private async restore(tx: Transaction, row: Stored): Promise<void> {
    // Oʻrniga yangisi kiritilgan boʻlsa — ikki shartnoma birga hisoblanmaydi (Q-104).
    const same = await this.repo.sameScope(tx, row.teacherId, row.groupId);
    if (same.some((c) => overlaps(c, row.validFrom, row.validTo))) throw archiveConflict();
    await this.repo.invalidateDrafts(tx);
    await tx.insert(teacherContracts).values({
      ...row,
      fixedAmount: BigInt(row.fixedAmount),
      perLessonRate: BigInt(row.perLessonRate),
      createdAt: new Date(row.createdAt),
      updatedAt: this.clock.now(),
    });
  }
}
