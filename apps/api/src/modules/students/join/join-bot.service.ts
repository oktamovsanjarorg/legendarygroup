import { Inject, Injectable } from '@nestjs/common';
import type { BotJoinDecideResult, BotSelfInviteResult, JoinDecision } from '@lg/contracts';
import { type Database, roles, students, userRoles, users } from '@lg/db';
import { and, eq, inArray } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { GuardianInvitesService } from '../guardian-invites.service.js';
import { parseJoinData } from './join-codec.js';
import { type JoinActor, JoinRefused, JoinRequestsService } from './join-requests.service.js';

const STAFF = ['director', 'admin', 'teacher'] as const;

/** T-229: botdagi tugmalar — ustoz kartasi (`jr:*`) va oʻquvchining «Ota-onangizni ulang». */
@Injectable()
export class JoinBotService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(JoinRequestsService) private readonly joins: JoinRequestsService,
    @Inject(GuardianInvitesService) private readonly invites: GuardianInvitesService,
  ) {}

  async decide(telegramId: bigint, data: string): Promise<BotJoinDecideResult> {
    const a = parseJoinData(data);
    if (!a) return { toast: 'Tugma eskirgan' };
    const actor = await this.actor(telegramId);
    if (!actor) return { toast: 'Bu amal faqat xodim uchun' };
    // `op` qiymatlari — qaror turlari bilan bir xil
    const d: JoinDecision =
      a.op === 'link'
        ? { action: a.op, studentId: a.studentId }
        : a.op === 'group'
          ? { action: a.op, groupId: a.groupId }
          : { action: a.op };
    try {
      const result = await this.joins.decide(actor, a.requestId, d);
      return { toast: 'Bajarildi', result };
    } catch (err) {
      if (err instanceof JoinRefused) return { toast: err.message };
      throw err;
    }
  }

  /** Oʻquvchi oʻzi uchun ota-ona taklif havolasini oladi (T-222). */
  async selfInvite(telegramId: bigint): Promise<BotSelfInviteResult> {
    const [row] = await this.db
      .select({ userId: users.id, studentId: students.id })
      .from(users)
      .innerJoin(students, eq(students.userId, users.id))
      .where(eq(users.telegramId, telegramId));
    if (!row) return { result: 'not_student' };
    const ctx = {
      actorId: row.userId,
      actorRole: 'student' as const,
      ip: null,
      userAgent: null,
      requestId: null,
    };
    const user = { id: row.userId, role: 'student' as const, sessionId: null, pv: 0 };
    const r = await this.invites.create(ctx, user, row.studentId);
    return { result: 'ok', url: r.url };
  }

  /** Eng katta rol: Director > Admin > ustoz. Xodim emas — `null`. */
  private async actor(telegramId: bigint): Promise<JoinActor | null> {
    const rows = await this.db
      .select({ id: users.id, code: roles.code })
      .from(users)
      .innerJoin(userRoles, eq(userRoles.userId, users.id))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(
        and(
          eq(users.telegramId, telegramId),
          eq(users.status, 'active'),
          inArray(roles.code, [...STAFF]),
        ),
      );
    const first = rows[0];
    if (!first) return null;
    const role = STAFF.find((r) => rows.some((x) => x.code === r));
    return role ? { userId: first.id, role } : null;
  }
}
