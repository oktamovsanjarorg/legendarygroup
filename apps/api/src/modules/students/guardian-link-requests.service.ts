import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type {
  ApproveGuardianLinkRequest,
  GuardianLinkRequest,
  ListGuardianLinkRequestsQuery,
  RejectGuardianLinkRequest,
} from '@lg/contracts';
import { type Database, guardianLinkRequests, guardians, studentGuardians, students } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, count, desc, eq } from 'drizzle-orm';
import type { AuditContext } from '../../common/audit/audit.service.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { OutboxService } from '../outbox/index.js';
import { claimGuardianTelegram, normalizePhone } from '../rbac/index.js';
import { ensurePrimary } from './guardian-links.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

@Injectable()
export class GuardianLinkRequestsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  private formatRequest(r: typeof guardianLinkRequests.$inferSelect): GuardianLinkRequest {
    return {
      ...r,
      telegramId: String(r.telegramId),
      resolvedAt: r.resolvedAt ? r.resolvedAt.toISOString() : null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    };
  }

  async list(
    query: ListGuardianLinkRequestsQuery,
  ): Promise<{ items: GuardianLinkRequest[]; total: number }> {
    const where = query.status ? eq(guardianLinkRequests.status, query.status) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [countRow] = await this.db
      .select({ total: count() })
      .from(guardianLinkRequests)
      .where(where);
    const rows = await this.db
      .select()
      .from(guardianLinkRequests)
      .where(where)
      .orderBy(desc(guardianLinkRequests.createdAt))
      .limit(query.limit)
      .offset(offset);

    return {
      items: rows.map((r) => this.formatRequest(r)),
      total: Number(countRow?.total ?? 0),
    };
  }

  private async resolveStudentLink(
    tx: Tx,
    input: ApproveGuardianLinkRequest,
    req: typeof guardianLinkRequests.$inferSelect,
  ): Promise<string> {
    const [student] = await tx
      .select()
      .from(students)
      .where(eq(students.id, input.studentId ?? ''));
    if (!student) throw new AppException(HttpStatus.NOT_FOUND, 'STUDENT_NOT_FOUND');

    let [g] = await tx.select().from(guardians).where(eq(guardians.phone, req.phone));
    if (!g) {
      const [newG] = await tx
        .insert(guardians)
        .values({ fullName: req.fullName, phone: req.phone })
        .returning();
      if (!newG) throw new Error('Ota-ona yaratilmadi');
      g = newG;
    }

    await tx
      .insert(studentGuardians)
      .values({
        studentId: student.id,
        guardianId: g.id,
        relation: input.relation ?? 'guardian',
        isPrimary: false,
        notify: true,
      })
      .onConflictDoNothing();
    await ensurePrimary(tx, student.id);

    return g.id;
  }

  async approve(
    ctx: AuditContext,
    requestId: string,
    input: ApproveGuardianLinkRequest,
  ): Promise<GuardianLinkRequest> {
    return this.db.transaction(async (tx) => {
      const [req] = await tx
        .select()
        .from(guardianLinkRequests)
        .where(
          and(eq(guardianLinkRequests.id, requestId), eq(guardianLinkRequests.status, 'pending')),
        )
        .for('update');
      if (!req) throw new AppException(HttpStatus.NOT_FOUND, 'REQUEST_NOT_FOUND');

      const resolvedGuardianId =
        input.guardianId ?? (await this.resolveStudentLink(tx, input, req));
      const userId = await this.linkGuardianAccount(tx, resolvedGuardianId, req);

      const now = this.clock.now();
      const [updated] = await tx
        .update(guardianLinkRequests)
        .set({
          status: 'approved',
          resolvedGuardianId,
          resolvedBy: ctx.actorId,
          resolvedAt: now,
        })
        .where(eq(guardianLinkRequests.id, requestId))
        .returning();
      if (!updated) throw new Error('Soʻrov yangilanmadi');

      await this.audit.record(
        ctx,
        {
          action: 'guardian_link_request.approved',
          entity: 'guardian_link_request',
          entityId: requestId,
          after: { status: 'approved', resolvedGuardianId, studentId: input.studentId ?? null },
        },
        tx,
      );
      await this.outbox.publish('GuardianLinkApproved', { requestId, userId }, tx);

      return this.formatRequest(updated);
    });
  }

  async reject(
    ctx: AuditContext,
    requestId: string,
    input: RejectGuardianLinkRequest,
  ): Promise<GuardianLinkRequest> {
    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(guardianLinkRequests)
        .set({
          status: 'rejected',
          rejectReason: input.reason,
          resolvedBy: ctx.actorId,
          resolvedAt: this.clock.now(),
        })
        .where(
          and(eq(guardianLinkRequests.id, requestId), eq(guardianLinkRequests.status, 'pending')),
        )
        .returning();
      if (!updated) throw new AppException(HttpStatus.NOT_FOUND, 'REQUEST_NOT_FOUND');
      await this.audit.record(
        ctx,
        {
          action: 'guardian_link_request.rejected',
          entity: 'guardian_link_request',
          entityId: requestId,
          after: { status: 'rejected', reason: input.reason },
        },
        tx,
      );
      return this.formatRequest(updated);
    });
  }

  private async linkGuardianAccount(
    tx: Tx,
    guardianId: string,
    req: typeof guardianLinkRequests.$inferSelect,
  ): Promise<string> {
    const [guardian] = await tx.select().from(guardians).where(eq(guardians.id, guardianId));
    if (!guardian) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');

    // Admin tasdig'i xodim profilini begona Telegram'ga o'tkaza olmaydi (Q-98)
    const userId = await claimGuardianTelegram(tx, {
      guardian: { ...guardian, phone: normalizePhone(guardian.phone) },
      telegramId: req.telegramId,
      username: req.telegramUsername,
      verifiedPhone: normalizePhone(req.phone),
    });
    if (!userId) throw new AppException(HttpStatus.CONFLICT, 'TELEGRAM_LINK_CONFLICT');
    return userId;
  }
}
