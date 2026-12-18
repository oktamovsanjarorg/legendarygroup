import type { CreatePayrollPayoutRequest } from '@lg/contracts';
import type { PayrollRunRow } from '@lg/db';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import type { RequestUser } from '../auth/index.js';
import { PayrollPayoutsRepository } from './payroll-payouts.repository.js';

function assertFound(run: PayrollRunRow | undefined): asserts run is PayrollRunRow {
  if (!run) throw new NotFoundException({ code: 'PAYROLL_RUN_NOT_FOUND' });
}

/** BR-50: oylik berildi belgisi — har ustozga alohida, to'liq yoki bo'lib. */
@Injectable()
export class PayrollPayoutsService {
  constructor(
    @Inject(PayrollPayoutsRepository) private readonly repo: PayrollPayoutsRepository,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /** Faqat tasdiqlangan hisobga, qoldiqdan ko'p emas; oxirgisi berilsa — hisob PAID bo'ladi. */
  async pay(actor: RequestUser, runId: string, r: CreatePayrollPayoutRequest): Promise<void> {
    await this.repo.withRun(runId, async (tx, run) => {
      assertFound(run);
      if (run.status === 'draft') throw new BadRequestException({ code: 'PAYROLL_NOT_APPROVED' });
      const left = await this.repo.leftByTeacher(tx, runId);
      const amount = BigInt(r.amount);
      const mine = left.get(r.teacherId) ?? 0n;
      if (amount > mine) throw new BadRequestException({ code: 'PAYOUT_EXCEEDS_LEFT' });
      await this.repo.insert(tx, { runId, teacherId: r.teacherId, amount, createdBy: actor.id });
      if (amount === mine && left.size === 1) await this.repo.setPaid(tx, runId, actor.id);
    });
  }

  /** Hammaga qolgani berildi (BR-27: APPROVED → PAID); qayta chaqirish xavfsiz. */
  async payAll(actor: RequestUser, runId: string): Promise<void> {
    await this.repo.withRun(runId, async (tx, run) => {
      assertFound(run);
      if (run.status === 'paid') return;
      if (run.status === 'draft') throw new BadRequestException({ code: 'PAYROLL_NOT_APPROVED' });
      for (const [teacherId, amount] of await this.repo.leftByTeacher(tx, runId))
        await this.repo.insert(tx, { runId, teacherId, amount, createdBy: actor.id });
      await this.repo.setPaid(tx, runId, actor.id);
    });
  }

  /** Xato belgilangani olib tashlanadi; hisob yana «tasdiqlangan» holatga qaytadi. */
  async remove(ctx: AuditContext, runId: string, payoutId: string): Promise<void> {
    await this.repo.withRun(runId, async (tx, run) => {
      assertFound(run);
      const row = await this.repo.remove(tx, runId, payoutId);
      if (!row) throw new NotFoundException({ code: 'NOT_FOUND' });
      if (run.status === 'paid') await this.repo.setPaid(tx, runId, null);
      const before = {
        teacherId: row.teacherId,
        amount: row.amount.toString(),
        paidOn: row.paidOn,
      };
      await this.audit.record(
        ctx,
        { action: 'payroll.payout_remove', entity: 'payroll_run', entityId: runId, before },
        tx,
      );
    });
  }
}
