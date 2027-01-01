import { createHash, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import {
  type BotGuardianInviteAcceptRequest,
  type BotGuardianInviteAcceptResult,
  type BotGuardianInvitePeekResult,
  GUARDIAN_INVITE_START_PREFIX,
  GUARDIAN_INVITE_TTL_DAYS,
  type GuardianInviteResult,
} from '@lg/contracts';
import {
  type Database,
  guardianInvites,
  guardianLinkRequests,
  studentGuardians,
  students,
  type Transaction,
  users,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import { EnvService } from '../../config/env.service.js';
import type { RequestUser } from '../auth/index.js';
import { claimGuardianTelegram, normalizePhone, ownStudentOf } from '../rbac/index.js';
import { ensurePrimary, findOrCreateGuardian } from './guardian-links.js';
import { StudentScopeService } from './student-scope.service.js';
import { typedPhoneAllowed } from './typed-phone.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

/** Tranzaksiyani orqaga qaytarish uchun (Telegram boshqa akkauntga band — Q-98). */
class ClaimConflict extends Error {}

type InviteRow = typeof guardianInvites.$inferSelect;
type StudentRow = typeof students.$inferSelect;

/**
 * Ota-onani havola bilan taklif qilish (T-222, Q-129). Havolani oʻquvchi (oʻzi uchun), ustoz
 * (oʻz guruhidagi oʻquvchi), admin/direktor yaratadi — scope `StudentScopeService` orqali.
 * Ota-ona botda raqamini ulashadi: raqam Telegram imzolagan, havola esa farzandni koʻrsatadi —
 * shuning uchun admin tasdigʻi kerak emas.
 */
@Injectable()
export class GuardianInvitesService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(EnvService) private readonly env: EnvService,
  ) {}

  async create(
    ctx: AuditContext,
    user: RequestUser,
    studentId: string,
    ttlDays: number = GUARDIAN_INVITE_TTL_DAYS,
  ): Promise<GuardianInviteResult> {
    await this.scope.assertVisible(user, studentId);
    const token = randomBytes(24).toString('base64url');
    const expiresAt = new Date(this.clock.now().getTime() + ttlDays * DAY_MS);
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(guardianInvites)
        .values({ studentId, tokenHash: hashToken(token), createdBy: user.id, expiresAt })
        .returning({ id: guardianInvites.id });
      await this.audit.record(
        ctx,
        {
          action: 'guardian_invite.created',
          entity: 'student',
          entityId: studentId,
          after: { inviteId: row?.id ?? null, expiresAt: expiresAt.toISOString() },
        },
        tx,
      );
    });
    const bot = this.env.get('TELEGRAM_BOT_USERNAME');
    return {
      url: `https://t.me/${bot}?start=${GUARDIAN_INVITE_START_PREFIX}${token}`,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /** Bot salomlashuvi uchun: havola amal qiladimi va kimning farzandi. */
  async peek(token: string): Promise<BotGuardianInvitePeekResult> {
    const found = await this.findUsable(this.db, token, false);
    return found ? { result: 'valid', studentName: found.student.fullName } : { result: 'invalid' };
  }

  async accept(input: BotGuardianInviteAcceptRequest): Promise<BotGuardianInviteAcceptResult> {
    const phone = normalizePhone(input.phone);
    try {
      return await this.db.transaction(async (tx) => {
        const found = await this.findUsable(tx, input.token, true);
        if (!found) return { result: 'invalid' };
        const { invite, student } = found;
        // T-231: farzandga ota-ona raqami yozilgan boʻlishi mumkin — raqam oʻquvchiniki deb
        // faqat u shu raqam bilan botga ulangan boʻlsa hisoblanadi
        if (student.phone === phone && student.userId !== null) return { result: 'own_phone' };
        // T-632: raqam boshqa boʻlsa ham Telegram oʻquvchining oʻziniki boʻlishi mumkin
        if (await ownStudentOf(tx, input.telegramId, [student.id])) return { result: 'own_phone' };
        const verified = input.phoneVerified !== false;
        const who = { phone, studentId: student.id, telegramId: input.telegramId };
        if (!verified && !(await typedPhoneAllowed(tx, who))) return { result: 'phone_taken' };
        return this.linkGuardian(tx, invite, student, { ...input, phone });
      });
    } catch (err) {
      if (err instanceof ClaimConflict) return { result: 'conflict' };
      throw err;
    }
  }

  private async linkGuardian(
    tx: Transaction,
    invite: InviteRow,
    student: StudentRow,
    input: BotGuardianInviteAcceptRequest & { phone: string },
  ): Promise<BotGuardianInviteAcceptResult> {
    const studentName = student.fullName;
    const { guardian } = await findOrCreateGuardian(tx, input);
    const [link] = await tx
      .select()
      .from(studentGuardians)
      .where(
        and(
          eq(studentGuardians.studentId, student.id),
          eq(studentGuardians.guardianId, guardian.id),
        ),
      );
    if (link && (await this.ownsGuardian(tx, guardian.userId, input.telegramId)))
      return { result: 'already_linked', studentName };

    const userId = await claimGuardianTelegram(tx, {
      guardian,
      telegramId: input.telegramId,
      username: input.username ?? null,
      // Yozilgan raqam xodim akkauntini ochmasin (Q-98): tasdiqlanmagan — boʻsh
      verifiedPhone: input.phoneVerified === false ? '' : input.phone,
    });
    if (!userId) throw new ClaimConflict();

    if (!link) {
      await tx
        .insert(studentGuardians)
        .values({ studentId: student.id, guardianId: guardian.id, relation: 'guardian' });
      await ensurePrimary(tx, student.id);
    }
    const now = this.clock.now();
    await tx
      .update(guardianInvites)
      .set({ usedAt: now, usedGuardianId: guardian.id })
      .where(eq(guardianInvites.id, invite.id));
    // Shu Telegram'dan kutilayotgan «ota-ona soʻrovi» boʻlsa — endi ortiqcha
    await tx
      .update(guardianLinkRequests)
      .set({ status: 'approved', resolvedGuardianId: guardian.id, resolvedAt: now })
      .where(
        and(
          eq(guardianLinkRequests.telegramId, input.telegramId),
          eq(guardianLinkRequests.status, 'pending'),
        ),
      );
    await this.audit.record(
      { actorId: userId, actorRole: 'guardian', ip: null, userAgent: null, requestId: null },
      {
        action: 'guardian_invite.accepted',
        entity: 'student',
        entityId: student.id,
        after: { inviteId: invite.id, guardianId: guardian.id, invitedBy: invite.createdBy },
      },
      tx,
    );
    return { result: 'linked', studentName };
  }

  private async ownsGuardian(
    tx: Transaction,
    userId: string | null,
    telegramId: bigint,
  ): Promise<boolean> {
    if (!userId) return false;
    const [u] = await tx
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.id, userId));
    return u?.telegramId === telegramId;
  }

  /** Ishlatilmagan, muddati oʻtmagan havola va faol oʻquvchi; boʻlmasa `null`. */
  private async findUsable(
    db: Database | Transaction,
    token: string,
    lock: boolean,
  ): Promise<{ invite: InviteRow; student: StudentRow } | null> {
    const q = db
      .select({ invite: guardianInvites, student: students })
      .from(guardianInvites)
      .innerJoin(students, eq(students.id, guardianInvites.studentId))
      .where(eq(guardianInvites.tokenHash, hashToken(token)));
    const [row] = lock ? await q.for('update', { of: guardianInvites }) : await q;
    if (!row || row.invite.usedAt !== null || row.student.archivedAt !== null) return null;
    if (row.invite.expiresAt.getTime() <= this.clock.now().getTime()) return null;
    return row;
  }
}
