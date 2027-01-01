import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type BotJoinInvitePeekResult,
  type GroupInvite,
  JOIN_INVITE_TTL_DAYS,
  type StudentInviteResult,
} from '@lg/contracts';
import { type Database, type JoinInviteRow, joinInvites, students, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { uuidv7 } from 'uuidv7';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import { EnvService } from '../../../config/env.service.js';
import type { RequestUser } from '../../auth/index.js';
import { GroupScopeService, GroupsQueryService } from '../../org/index.js';
import { StudentScopeService } from '../student-scope.service.js';
import { derivedToken, hashToken, inviteUrl, randomToken } from './invite-token.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Ishlaydigan havola: kimga (oʻquvchi yoki guruh) olib boradi. */
export interface UsableInvite {
  id: string;
  student: typeof students.$inferSelect | null;
  group: { id: string; name: string } | null;
}

/** Taklif faqat xodimdan: oʻquvchi va ota-onada ham `student.view` bor, lekin havola yaratmaydi. */
export function assertStaff(user: RequestUser): void {
  if (user.role === 'student' || user.role === 'guardian')
    throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
}

/**
 * T-558 (Q-147): oʻquvchining oʻzi va guruh uchun havola (QR). Havolaning oʻzi hech kimni
 * ulamaydi — faqat Telegram tasdiqlagan raqam bazadagiga mos kelsa ulanadi, aks holda xodim
 * tasdiqlaydi (`JoinRequestsService`). Havoladan faqat ism yoki guruh nomi koʻrinadi.
 */
@Injectable()
export class JoinInvitesService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StudentScopeService) private readonly studentScope: StudentScopeService,
    @Inject(GroupScopeService) private readonly groupScope: GroupScopeService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(EnvService) private readonly env: EnvService,
  ) {}

  /** Oʻquvchining oʻzi uchun: bir martalik, har ochilganda yangi. */
  async createForStudent(
    ctx: AuditContext,
    user: RequestUser,
    studentId: string,
    ttlDays: number = JOIN_INVITE_TTL_DAYS,
  ): Promise<StudentInviteResult> {
    assertStaff(user);
    await this.studentScope.assertVisible(user, studentId);
    const [s] = await this.db
      .select({ userId: students.userId, archivedAt: students.archivedAt })
      .from(students)
      .where(eq(students.id, studentId));
    if (!s || s.archivedAt) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    if (s.userId) throw new AppException(HttpStatus.CONFLICT, 'STUDENT_TELEGRAM_LINKED');
    const token = randomToken();
    const expiresAt = this.expiry(ttlDays);
    await this.db.transaction(async (tx) => {
      const id = uuidv7();
      await tx.insert(joinInvites).values({
        id,
        kind: 'student',
        studentId,
        tokenHash: hashToken(token),
        createdBy: user.id,
        expiresAt,
      });
      await this.record(ctx, tx, {
        action: 'student_invite.created',
        entity: 'student',
        entityId: studentId,
        after: {
          inviteId: id,
          expiresAt: expiresAt.toISOString(),
        },
      });
    });
    return {
      url: inviteUrl(this.env.get('TELEGRAM_BOT_USERNAME'), 'student', token),
      expiresAt: expiresAt.toISOString(),
    };
  }

  async groupInvite(user: RequestUser, groupId: string): Promise<GroupInvite> {
    await this.assertGroup(user, groupId);
    const [last] = await this.db
      .select()
      .from(joinInvites)
      .where(eq(joinInvites.groupId, groupId))
      .orderBy(desc(joinInvites.createdAt), desc(joinInvites.id))
      .limit(1);
    if (last?.disabledAt) return { status: 'off', url: null, expiresAt: null };
    return (last && this.shown(last)) ?? { status: 'none', url: null, expiresAt: null };
  }

  /** Amaldagi havola boʻlsa — oʻsha; yoʻq, eskirgan yoki `replace` — yangisi (eskisi oʻladi). */
  async openGroup(
    ctx: AuditContext,
    user: RequestUser,
    groupId: string,
    replace: boolean,
  ): Promise<GroupInvite> {
    await this.assertGroup(user, groupId);
    return this.db.transaction(async (tx) => {
      // Ikki xodim bir vaqtda ochsa ham guruhda bitta havola: guruh qatori navbat vazifasida
      const group = await this.groups.lockForEnrollment(tx, groupId);
      if (!group || group.status === 'finished')
        throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
      const current = await this.active(tx, groupId);
      const shown = current && this.shown(current);
      if (shown && !replace) return shown;
      if (current) await this.disable(tx, current.id);
      const id = uuidv7();
      const token = derivedToken(this.secret, id);
      const expiresAt = this.expiry();
      await tx.insert(joinInvites).values({
        id,
        kind: 'group',
        groupId,
        tokenHash: hashToken(token),
        createdBy: user.id,
        expiresAt,
      });
      await this.record(ctx, tx, {
        action: 'group_invite.created',
        entity: 'group',
        entityId: groupId,
        after: {
          inviteId: id,
          replaced: current?.id ?? null,
          expiresAt: expiresAt.toISOString(),
        },
      });
      return {
        status: 'active',
        url: inviteUrl(this.env.get('TELEGRAM_BOT_USERNAME'), 'group', token),
        expiresAt: expiresAt.toISOString(),
      };
    });
  }

  async disableGroup(ctx: AuditContext, user: RequestUser, groupId: string): Promise<GroupInvite> {
    await this.assertGroup(user, groupId);
    await this.db.transaction(async (tx) => {
      const current = await this.active(tx, groupId);
      if (!current) return;
      await this.disable(tx, current.id);
      await this.record(ctx, tx, {
        action: 'group_invite.disabled',
        entity: 'group',
        entityId: groupId,
        after: {
          inviteId: current.id,
        },
      });
    });
    return this.groupInvite(user, groupId);
  }

  /** Bot salomlashuvi: havola kimga — ismdan boshqa maʼlumot berilmaydi. */
  async peek(token: string): Promise<BotJoinInvitePeekResult> {
    const found = await this.find(token);
    if (found?.student) return { kind: 'student', name: found.student.fullName };
    if (found?.group) return { kind: 'group', name: found.group.name };
    return { kind: null };
  }

  /** Muddati oʻtmagan, oʻchirilmagan, ishlatilmagan; oʻquvchi faol va hali ulanmagan, guruh ochiq. */
  async find(token: string): Promise<UsableInvite | null> {
    const [row] = await this.db
      .select({ invite: joinInvites, student: students })
      .from(joinInvites)
      .leftJoin(students, eq(students.id, joinInvites.studentId))
      .where(eq(joinInvites.tokenHash, hashToken(token)));
    if (!row || !this.alive(row.invite) || row.invite.usedAt) return null;
    const { invite, student } = row;
    if (student) {
      const open = !student.archivedAt && !student.userId;
      return open ? { id: invite.id, student, group: null } : null;
    }
    const group = invite.groupId ? await this.groups.info(this.db, invite.groupId) : null;
    if (!group || group.status === 'finished') return null;
    return { id: invite.id, student: null, group: { id: group.id, name: group.name } };
  }

  /** Oʻquvchi ulandi — uning hamma ochiq havolalari yopiladi (boshqa odam ishlatolmaydi). */
  async consume(tx: Transaction, studentId: string): Promise<void> {
    await tx
      .update(joinInvites)
      .set({ usedAt: this.clock.now() })
      .where(and(eq(joinInvites.studentId, studentId), isNull(joinInvites.usedAt)));
  }

  private get secret(): string {
    return this.env.get('JWT_ACCESS_SECRET');
  }

  private expiry(ttlDays: number = JOIN_INVITE_TTL_DAYS): Date {
    return new Date(this.clock.now().getTime() + ttlDays * DAY_MS);
  }

  private alive(i: JoinInviteRow): boolean {
    return i.disabledAt === null && i.expiresAt.getTime() > this.clock.now().getTime();
  }

  private shown(i: JoinInviteRow): GroupInvite | null {
    const token = derivedToken(this.secret, i.id);
    // Server siri almashgan boʻlsa eski havolani qayta koʻrsatib boʻlmaydi — yangisi beriladi
    if (!this.alive(i) || hashToken(token) !== i.tokenHash) return null;
    return {
      status: 'active',
      url: inviteUrl(this.env.get('TELEGRAM_BOT_USERNAME'), 'group', token),
      expiresAt: i.expiresAt.toISOString(),
    };
  }

  private async active(tx: Transaction, groupId: string): Promise<JoinInviteRow | null> {
    const [row] = await tx
      .select()
      .from(joinInvites)
      .where(and(eq(joinInvites.groupId, groupId), isNull(joinInvites.disabledAt)));
    return row ?? null;
  }

  private async disable(tx: Transaction, id: string): Promise<void> {
    await tx
      .update(joinInvites)
      .set({ disabledAt: this.clock.now() })
      .where(eq(joinInvites.id, id));
  }

  private async assertGroup(user: RequestUser, groupId: string): Promise<void> {
    assertStaff(user);
    await this.groupScope.assertVisible(user, groupId);
  }

  private record(
    ctx: AuditContext,
    tx: Transaction,
    entry: {
      action: string;
      entity: 'student' | 'group';
      entityId: string;
      after: Record<string, unknown>;
    },
  ): Promise<void> {
    return this.audit.record(ctx, entry, tx);
  }
}
