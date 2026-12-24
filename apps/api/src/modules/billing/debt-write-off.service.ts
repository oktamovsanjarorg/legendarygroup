import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { DebtWriteOffInput, DebtWriteOffPreview, DebtWriteOffResult } from '@lg/contracts';
import type { Database, Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { BillingBalanceRepository } from './billing-balance.repository.js';
import { ClosedMonthRepository } from './closed-month.repository.js';
import { DebtWriteOffRepository, type WriteOffLine } from './debt-write-off.repository.js';

interface StudentWriteOff {
  studentId: string;
  lines: readonly WriteOffLine[];
  input: DebtWriteOffInput;
  ctx: AuditContext;
}

const sum = (lines: readonly WriteOffLine[]): bigint =>
  lines.reduce((acc, l) => acc + l.outstanding, 0n);

function groupBy<K>(lines: readonly WriteOffLine[], key: (l: WriteOffLine) => K) {
  const map = new Map<K, WriteOffLine[]>();
  for (const l of lines) map.set(key(l), [...(map.get(key(l)) ?? []), l]);
  return map;
}

/**
 * BR-39 (T-193): "hisobni noldan boshlash". Qarz o'chirilmaydi — tanlangan oygacha har
 * to'lanmagan qator qoldig'i `write_off` yozuvi bilan kechiriladi (ledger o'zgarmaydi, tarix
 * qoladi). To'lov emas: kassaga, daromadga va ustoz foiziga (BR-24) kirmaydi. Avans va keyingi
 * oylar tegilmaydi. Qayta ishga tushirish xavfsiz: kechirilgan qatorda qoldiq qolmaydi.
 */
@Injectable()
export class DebtWriteOffService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(DebtWriteOffRepository) private readonly repo: DebtWriteOffRepository,
    @Inject(BillingBalanceRepository) private readonly balance: BillingBalanceRepository,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(ClosedMonthRepository) private readonly closed: ClosedMonthRepository,
  ) {}

  async preview(throughPeriod: string): Promise<DebtWriteOffPreview> {
    this.assertNotFuture(throughPeriod);
    const lines = await this.repo.outstandingLines(throughPeriod);
    const periods = [...groupBy(lines, (l) => l.period)]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, ls]) => ({
        period,
        studentCount: new Set(ls.map((l) => l.studentId)).size,
        amount: sum(ls).toString(),
      }));
    const students = [...groupBy(lines, (l) => l.studentId)].map(([studentId, ls]) => ({
      studentId,
      fullName: ls[0]?.fullName ?? '',
      amount: sum(ls).toString(),
    }));
    return {
      throughPeriod,
      studentCount: students.length,
      total: sum(lines).toString(),
      periods,
      students,
    };
  }

  async writeOff(input: DebtWriteOffInput, ctx: AuditContext): Promise<DebtWriteOffResult> {
    this.assertNotFuture(input.throughPeriod);
    return this.db.transaction(async (tx) => {
      await this.closed.lock(tx, 'closing');
      const candidates = await this.repo.outstandingLines(input.throughPeriod, tx);
      const studentIds = [...new Set(candidates.map((l) => l.studentId))].sort();
      // Har pul amali kabi — o'quvchi qulfi (bir xil tartibda: parallel amal bilan deadlock yo'q).
      for (const id of studentIds) await this.balance.lockStudent(tx, id);
      const lines =
        studentIds.length === 0
          ? []
          : await this.repo.outstandingLines(input.throughPeriod, tx, studentIds);
      const total = sum(lines);
      if (total.toString() !== input.expectedTotal)
        throw new AppException(HttpStatus.CONFLICT, 'WRITE_OFF_CHANGED');
      for (const [studentId, ls] of groupBy(lines, (l) => l.studentId))
        await this.writeOffStudent(tx, { studentId, lines: ls, input, ctx });
      return { studentCount: new Set(lines.map((l) => l.studentId)).size, total: total.toString() };
    });
  }

  private async writeOffStudent(
    tx: Transaction,
    { studentId, lines, input, ctx }: StudentWriteOff,
  ): Promise<void> {
    await this.repo.writeOffLines(tx, lines);
    await this.balance.refreshInvoiceStatuses(tx, studentId);
    await this.audit.record(
      ctx,
      {
        action: 'billing.debt.write_off',
        entity: 'student',
        entityId: studentId,
        before: { debt: sum(lines).toString() },
        after: {
          writtenOff: sum(lines).toString(),
          throughPeriod: input.throughPeriod,
          periods: [...new Set(lines.map((l) => l.period))],
          reason: input.reason,
        },
      },
      tx,
    );
  }

  /** Kelajak oy kechirilmaydi — hali yozilmagan hisob "noldan boshlash"ga kirmaydi. */
  private assertNotFuture(throughPeriod: string): void {
    if (throughPeriod > this.clock.today().slice(0, 7))
      throw new AppException(HttpStatus.BAD_REQUEST, 'WRITE_OFF_FUTURE_PERIOD');
  }
}
