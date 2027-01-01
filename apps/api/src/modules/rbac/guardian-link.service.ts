import { Inject, Injectable } from '@nestjs/common';
import type {
  BotGuardianContactRequest,
  BotGuardianContactResult,
  BotTelegramStatusResult,
} from '@lg/contracts';
import {
  type Database,
  guardianLinkRequests,
  guardians,
  roles,
  studentGuardians,
  studentJoinRequests,
  students,
  type Transaction,
  userRoles,
  users,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, desc, eq } from 'drizzle-orm';
import { AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { OutboxService } from '../outbox/index.js';
import { normalizePhone } from './staff-link.service.js';
import { ownStudentOf } from './own-student.js';
import { claimGuardianTelegram } from './telegram-claim.js';

/**
 * Ota-onalarni bot orqali bog'lash servisi (T-110, FR-AUTH-1).
 */
@Injectable()
export class GuardianLinkService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(OutboxService) private readonly outbox: OutboxService,
  ) {}

  async checkTelegramStatus(telegramId: bigint): Promise<BotTelegramStatusResult> {
    const [user] = await this.db.select().from(users).where(eq(users.telegramId, telegramId));

    if (user) {
      const userRoleRows = await this.db
        .select({ code: roles.code })
        .from(userRoles)
        .innerJoin(roles, eq(roles.id, userRoles.roleId))
        .where(eq(userRoles.userId, user.id));
      const roleCodes = userRoleRows.map((r) => r.code);

      if (roleCodes.includes('guardian')) {
        const [guardian] = await this.db
          .select()
          .from(guardians)
          .where(eq(guardians.userId, user.id));

        let studentList: { id: string; fullName: string }[] = [];
        if (guardian) {
          studentList = await this.db
            .select({ id: students.id, fullName: students.fullName })
            .from(studentGuardians)
            .innerJoin(students, eq(students.id, studentGuardians.studentId))
            .where(eq(studentGuardians.guardianId, guardian.id));
        }

        return {
          status: 'linked',
          role: 'guardian',
          fullName: user.fullName,
          students: studentList,
        };
      }

      // T-237: rolsiz akkaunt (arxiv/oʻchirilgan oʻquvchi) — ulangan emas, yangi kelgan kabi
      if (roleCodes.length > 0)
        return { status: 'linked', role: roleCodes[0], fullName: user.fullName };
    }

    const [req] = await this.db
      .select()
      .from(guardianLinkRequests)
      .where(eq(guardianLinkRequests.telegramId, telegramId))
      .orderBy(desc(guardianLinkRequests.createdAt))
      .limit(1);

    // T-229: oʻquvchi soʻrovi ustoz kartasida kutilmoqda
    if (await this.hasPendingJoin(telegramId)) return { status: 'pending_approval' };

    if (req) {
      if (req.status === 'pending') {
        return { status: 'pending_approval' };
      }
      if (req.status === 'rejected') {
        return { status: 'rejected', rejectReason: req.rejectReason ?? undefined };
      }
    }

    return { status: 'not_registered' };
  }

  private async childrenOf(
    tx: Transaction,
    guardianId: string,
  ): Promise<{ id: string; fullName: string }[]> {
    return tx
      .select({ id: students.id, fullName: students.fullName })
      .from(studentGuardians)
      .innerJoin(students, eq(students.id, studentGuardians.studentId))
      .where(eq(studentGuardians.guardianId, guardianId));
  }

  private async hasPendingJoin(telegramId: bigint): Promise<boolean> {
    const [join] = await this.db
      .select({ id: studentJoinRequests.id })
      .from(studentJoinRequests)
      .where(
        and(
          eq(studentJoinRequests.telegramId, telegramId),
          eq(studentJoinRequests.status, 'pending'),
        ),
      );
    return join !== undefined;
  }

  async linkGuardianByContact(input: BotGuardianContactRequest): Promise<BotGuardianContactResult> {
    const phone = normalizePhone(input.phone);
    return this.db.transaction(async (tx) => {
      const [existingGuardian] = await tx
        .select()
        .from(guardians)
        .where(eq(guardians.phone, phone))
        .for('update');

      // T-236: farzandi yoʻq ota-ona yozuvi (uzilgan/eski) — ota-ona emas: boʻsh panel ochilmasin,
      // odam oʻquvchi oqimiga (T-229) oʻtadi
      const children = existingGuardian ? await this.childrenOf(tx, existingGuardian.id) : [];
      if (!existingGuardian || children.length === 0) return this.unknownPhone(tx, input, phone);

      const childIds = children.map((c) => c.id);
      if (await ownStudentOf(tx, input.telegramId, childIds)) return { result: 'own_phone' };

      const userId = await claimGuardianTelegram(tx, {
        guardian: { ...existingGuardian, phone },
        telegramId: input.telegramId,
        username: input.username ?? null,
        verifiedPhone: phone,
      });
      if (!userId) return { result: 'conflict' };

      await tx
        .update(guardianLinkRequests)
        .set({
          status: 'approved',
          resolvedGuardianId: existingGuardian.id,
          resolvedAt: this.clock.now(),
        })
        .where(
          and(
            eq(guardianLinkRequests.telegramId, input.telegramId),
            eq(guardianLinkRequests.status, 'pending'),
          ),
        );

      await this.audit.record(
        { actorId: userId, actorRole: 'guardian', ip: null, userAgent: null, requestId: null },
        { action: 'guardian.telegram_linked', entity: 'guardian', entityId: existingGuardian.id },
        tx,
      );

      return {
        result: 'guardian_linked',
        fullName: existingGuardian.fullName,
        students: children,
      };
    });
  }

  /**
   * T-223: raqam qoʻlda yozilgan (Telegram tasdiqlamagan) — bazadagi ota-onaga avtomatik
   * bogʻlanmaydi, faqat admin soʻrovi (admin raqamni koʻrib tasdiqlaydi).
   */
  async requestByTypedPhone(input: BotGuardianContactRequest): Promise<BotGuardianContactResult> {
    const phone = normalizePhone(input.phone);
    return this.db.transaction((tx) =>
      this.unknownPhone(tx, { ...input, createRequest: true }, phone),
    );
  }

  /** Raqam bazada yo'q: so'rov (so'ralgan bo'lsa) — admin navbatiga, T-110/T-126. */
  private async unknownPhone(
    tx: Transaction,
    input: BotGuardianContactRequest,
    phone: string,
  ): Promise<BotGuardianContactResult> {
    const [pendingReq] = await tx
      .select()
      .from(guardianLinkRequests)
      .where(
        and(
          eq(guardianLinkRequests.telegramId, input.telegramId),
          eq(guardianLinkRequests.status, 'pending'),
        ),
      );
    if (pendingReq) return { result: 'pending_approval' };
    if (!input.createRequest) return { result: 'not_found' };

    const [created] = await tx
      .insert(guardianLinkRequests)
      .values({
        telegramId: input.telegramId,
        phone,
        fullName: input.fullName,
        telegramUsername: input.username ?? null,
        status: 'pending',
      })
      .returning({ id: guardianLinkRequests.id });
    if (!created) throw new Error('bogʻlanish soʻrovi yaratilmadi');
    await this.outbox.publish('GuardianLinkRequested', { requestId: created.id }, tx);
    return { result: 'request_created' };
  }
}
