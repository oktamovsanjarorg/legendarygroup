import { Inject, Injectable } from '@nestjs/common';
import type { BotJoinDecideResult, BotSelfInviteResult, JoinDecision } from '@lg/contracts';
import { type Database, roles, students, userRoles, users } from '@lg/db';
import { and, eq, inArray } from 'drizzle-orm';
import type { Clock } from '@lg/domain';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { NotificationCardService } from '../../notifications/index.js';
import { GuardianInvitesService } from '../guardian-invites.service.js';
import { ParentInviteNoticeService } from '../parent-invite-notice.service.js';
import { FamilyFixService } from './family-fix.service.js';
import { type FamilyFix, familyData, parseFamilyData, parseJoinData } from './join-codec.js';
import { JoinAlreadyDone, JoinQueryService } from './join-query.service.js';
import { type JoinActor, JoinRefused, JoinRequestsService } from './join-requests.service.js';
import { withWho } from './join-result.js';

const STAFF = ['director', 'admin', 'teacher'] as const;

/** T-229: botdagi tugmalar — ustoz kartasi (`jr:*`) va oʻquvchining «Ota-onangizni ulang». */
@Injectable()
export class JoinBotService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(JoinRequestsService) private readonly joins: JoinRequestsService,
    @Inject(GuardianInvitesService) private readonly invites: GuardianInvitesService,
    @Inject(FamilyFixService) private readonly fixes: FamilyFixService,
    @Inject(JoinQueryService) private readonly query: JoinQueryService,
    @Inject(NotificationCardService) private readonly cards: NotificationCardService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(ParentInviteNoticeService) private readonly parent: ParentInviteNoticeService,
  ) {}

  async decide(telegramId: bigint, data: string): Promise<BotJoinDecideResult> {
    const fix = parseFamilyData(data);
    const a = parseJoinData(data);
    if (!a && !fix) return { toast: 'Tugma eskirgan' };
    const actor = await this.actor(telegramId);
    if (!actor) return { toast: 'Bu amal faqat xodim uchun' };
    if (fix) return this.refusable(() => this.applyFix(actor, telegramId, fix));
    if (!a) return { toast: 'Tugma eskirgan' };
    // `op` qiymatlari — qaror turlari bilan bir xil
    const d: JoinDecision =
      a.op === 'link'
        ? { action: a.op, studentId: a.studentId }
        : a.op === 'group'
          ? { action: a.op, groupId: a.groupId }
          : { action: a.op };
    return this.refusable(() => this.joins.decide(actor, a.requestId, d, telegramId));
  }

  private async refusable(run: () => Promise<string>): Promise<BotJoinDecideResult> {
    try {
      return { toast: 'Bajarildi', result: await run() };
    } catch (err) {
      // Allaqachon bajarilgan — bosgan xodimning kartasi ham yopiladi (tugmalar qolmasin)
      if (err instanceof JoinAlreadyDone)
        return { toast: err.message, result: `ℹ️ ${err.message}` };
      if (err instanceof JoinRefused) return { toast: err.message };
      throw err;
    }
  }

  /** T-232 tuzatish + kartani hamma xodimda yopish (karta kaliti — `join-linked-<bekor tugmasi>-`). */
  private async applyFix(actor: JoinActor, telegramId: bigint, fix: FamilyFix): Promise<string> {
    const text = await this.fixes.apply(actor, fix);
    if (fix.op === 'guardianIsStudent') await this.parent.afterLink(fix.studentId);
    const line = withWho(text, await this.query.userName(actor.userId), this.clock.now());
    const undo =
      'guardianId' in fix
        ? familyData.undoGuardian(fix.guardianId)
        : familyData.undoStudent(fix.studentId);
    await this.cards.settle(`join-linked-${undo}-`, line, telegramId.toString());
    return line;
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
