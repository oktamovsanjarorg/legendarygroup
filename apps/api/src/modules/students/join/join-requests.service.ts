import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type BotJoinRequest,
  type BotJoinResult,
  CreateStudentRequest,
  type JoinDecision,
  normalizePhone,
  type StudentJoinRequestItem,
} from '@lg/contracts';
import { type Database, studentJoinRequests, students, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, desc, eq } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { AppException } from '../../../common/errors/app.exception.js';
import { NotificationCardService } from '../../notifications/index.js';
import { StudentLinkService } from '../../rbac/index.js';
import { EnrollmentsService } from '../enrollments.service.js';
import { JoinInvitesService } from '../invites/index.js';
import { ParentInviteNoticeService } from '../parent-invite-notice.service.js';
import { StudentsService } from '../students.service.js';
import { familyData } from './join-codec.js';
import { JoinNoticesService } from './join-notices.service.js';
import { FamilyPhoneService } from './family-phone.service.js';
import {
  type JoinActor,
  JoinAlreadyDone,
  JoinQueryService,
  JoinRefused,
} from './join-query.service.js';
import { withWho } from './join-result.js';

type JoinRow = typeof studentJoinRequests.$inferSelect;

export { type JoinActor, JoinRefused } from './join-query.service.js';

/**
 * T-229 (Q-131): havolasiz kelgan oʻquvchi. Telegram tasdiqlagan raqam bazadagi oʻquvchiga mos
 * kelsa — darhol ulanadi (T-221) va ustozga xabar; aks holda soʻrov ustoz/admin kartasiga.
 */
@Injectable()
export class JoinRequestsService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(JoinNoticesService) private readonly notices: JoinNoticesService,
    @Inject(NotificationCardService) private readonly cards: NotificationCardService,
    @Inject(StudentLinkService) private readonly link: StudentLinkService,
    @Inject(StudentsService) private readonly students: StudentsService,
    @Inject(EnrollmentsService) private readonly enrollments: EnrollmentsService,
    @Inject(JoinQueryService) private readonly query: JoinQueryService,
    @Inject(FamilyPhoneService) private readonly family: FamilyPhoneService,
    @Inject(JoinInvitesService) private readonly invites: JoinInvitesService,
    @Inject(ParentInviteNoticeService) private readonly parent: ParentInviteNoticeService,
  ) {}

  async submit(input: BotJoinRequest): Promise<BotJoinResult> {
    const phone = normalizePhone(input.phone);
    if (!phone) throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR');
    // Yaroqsiz havola — havolasiz kelgandek: soʻrov baribir yoʻqolmaydi
    const invite = input.inviteToken ? await this.invites.find(input.inviteToken) : null;
    if (input.phoneVerified) {
      const done = invite?.student
        ? await this.byInvitedPhone({ ...input, phone }, invite.student)
        : await this.byFamilyPhone({ ...input, phone });
      if (done) return done;
    }
    const row = await this.upsertPending({ ...input, phone, inviteId: invite?.id ?? null });
    await this.notices.sendCards(row);
    return { result: 'pending' };
  }

  /**
   * T-558: oʻquvchining oʻz havolasi. Raqami bazadagiga mos — oʻzi tasdiqlanadi; mos emas — xodim
   * bir bosishda (havola begonaga tushgan boʻlishi mumkin).
   */
  private async byInvitedPhone(
    input: BotJoinRequest & { phone: string },
    student: { id: string; phone: string | null },
  ): Promise<BotJoinResult | null> {
    return student.phone === input.phone ? this.linkStudent(input, student.id) : null;
  }

  /** T-231 (Q-133): raqam bazadagi oʻquvchi(lar)niki — oʻquvchi yoki ota-ona; `null` — yoʻq. */
  private async byFamilyPhone(input: BotJoinRequest & { phone: string }) {
    const m = await this.family.match(input.phone, input.fullName);
    if (m.kind === 'none') return null;
    if (m.kind === 'guardian') {
      const { res, guardianId } = await this.family.linkGuardian(input, m.children);
      if (guardianId)
        await this.notices.linked({
          title: `👨‍👩‍👧 ${input.fullName} — ota-ona sifatida botga ulandi`,
          body: `📞 Raqam mos. Farzandlari: ${res.children?.join(', ')}\n\nBu bolaning oʻzi yoki xato boʻlsa — tugmani bosing.`,
          studentIds: m.children.map((c) => c.id),
          actions: [
            ...m.children.slice(0, 3).map((c) => [
              {
                text: `🎓 Bu — ${c.fullName} oʻzi`,
                data: familyData.guardianIsStudent(guardianId, c.id),
              },
            ]),
            [{ text: '↩️ Bekor qilish', data: familyData.undoGuardian(guardianId) }],
          ],
        });
      return res;
    }
    return this.linkStudent(input, m.studentId);
  }

  /** Telegram tasdiqlagan raqam bazadagi bilan bir xil — oʻquvchi darhol ulanadi, xodimga xabar. */
  private async linkStudent(
    input: BotJoinRequest & { phone: string },
    studentId: string,
  ): Promise<BotJoinResult> {
    const r = await this.db.transaction(async (tx) => {
      const res = await this.link.attachById(tx, studentId, input.telegramId, input.phone);
      if (res.result === 'linked') await this.invites.consume(tx, studentId);
      return res;
    });
    if (r.result === 'linked') {
      await this.parent.afterLink(studentId);
      await this.notices.linked({
        title: `✅ ${r.fullName ?? input.fullName} botga ulandi`,
        body: '📞 Raqami bazadagiga mos.\n\nBu ota-onasi yoki xato boʻlsa — tugmani bosing.',
        studentIds: [studentId],
        actions: [
          [{ text: '👨‍👩‍👧 Bu — ota-onasi', data: familyData.studentIsGuardian(studentId) }],
          [{ text: '↩️ Bekor qilish', data: familyData.undoStudent(studentId) }],
        ],
      });
    }
    return { result: r.result, fullName: r.fullName };
  }

  /** Kutilayotgan soʻrovlar (Mini App «Bugun») — oʻxshash oʻquvchilar bilan. */
  async list(): Promise<StudentJoinRequestItem[]> {
    const rows = await this.db
      .select()
      .from(studentJoinRequests)
      .where(eq(studentJoinRequests.status, 'pending'))
      .orderBy(desc(studentJoinRequests.createdAt));
    return Promise.all(
      rows.map(async (r) => ({
        ...(await this.query.cardFor(r)),
        id: r.id,
        fullName: r.fullName,
        phone: r.phone,
        phoneVerified: r.phoneVerified,
        username: r.telegramUsername,
        createdAt: r.createdAt.toISOString(),
      })),
    );
  }

  /**
   * Qaror: bogʻlash / guruhga yangi oʻquvchi / rad. Natija matni — kartaga yoziladi.
   * Allaqachon hal qilingan — `JoinRefused`.
   */
  async decide(
    actor: JoinActor,
    requestId: string,
    d: JoinDecision,
    /** Qarorni bosgan botdagi Telegram — uning kartasini bot oʻzi tahrirlaydi. */
    fromTelegramId?: bigint,
  ): Promise<string> {
    const ctx: AuditContext = {
      actorId: actor.userId,
      actorRole: actor.role,
      ip: null,
      userAgent: null,
      requestId: null,
    };
    // T-532: to'lov tanlovi — `student.manage` ishi, ustozga yo'q
    if (actor.role === 'teacher' && d.action === 'group' && d.firstMonthFull)
      throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
    const done = await this.db.transaction(async (tx) => {
      const req = await this.lockPending(tx, requestId);
      const { studentId, text, groupName } = await this.apply({ tx, ctx, actor, req, d });
      await tx
        .update(studentJoinRequests)
        .set({
          status: d.action === 'reject' ? 'rejected' : 'approved',
          studentId,
          resolvedBy: actor.userId,
          resolvedAt: this.clock.now(),
        })
        .where(eq(studentJoinRequests.id, req.id));
      const action = d.action === 'reject' ? 'student_join.rejected' : 'student_join.approved';
      await this.audit.record(
        ctx,
        { action, entity: 'student_join_request', entityId: req.id, after: { ...d, studentId } },
        tx,
      );
      return { req, text, groupName, studentId };
    });
    if (d.action === 'reject') await this.notices.rejected(done.req);
    else {
      await this.notices.welcome(done.req.telegramId, done.groupName);
      if (done.studentId) await this.parent.afterLink(done.studentId);
    }
    const line = withWho(done.text, await this.query.userName(actor.userId), this.clock.now());
    await this.cards.settle(`join-${done.req.id}-`, line, fromTelegramId?.toString());
    return line;
  }

  private async apply({
    tx,
    ctx,
    actor,
    req,
    d,
  }: {
    tx: Transaction;
    ctx: AuditContext;
    actor: JoinActor;
    req: JoinRow;
    d: JoinDecision;
  }): Promise<{ studentId: string | null; text: string; groupName: string | null }> {
    if (d.action === 'reject')
      return { studentId: null, text: '🚫 Begona deb belgilandi', groupName: null };
    const mine =
      actor.role === 'teacher' ? await this.query.teacherGroupIds(actor.userId, tx) : null;
    if (d.action === 'link') {
      if (mine && !(await this.query.enrolledIn(tx, d.studentId, mine)))
        throw new JoinRefused('Bu oʻquvchi sizning guruhingizda emas');
      await this.attach(tx, d.studentId, req);
      const [s] = await tx
        .select({ n: students.fullName })
        .from(students)
        .where(eq(students.id, d.studentId));
      return { studentId: d.studentId, text: `🔗 Bogʻlandi: ${s?.n ?? ''}`, groupName: null };
    }
    if (mine && !mine.includes(d.groupId)) throw new JoinRefused('Bu guruh sizniki emas');
    if (!d.confirmNew) await this.query.refuseStrongMatch(req.fullName, req.phone, tx);
    const input = CreateStudentRequest.parse({ fullName: req.fullName, phone: req.phone });
    const { enrollment: _e, ...student } = input;
    const created = await this.students.create(ctx, { ...student, allowDuplicate: true }, tx);
    const today = this.clock.today();
    const e = await this.enrollments.enroll(
      ctx,
      {
        studentId: created.id,
        groupId: d.groupId,
        startDate: today,
        firstMonthFull: d.firstMonthFull,
      },
      tx,
    );
    await this.attach(tx, created.id, req);
    return {
      studentId: created.id,
      text: `✅ ${e.group.name} guruhiga qoʻshildi`,
      groupName: e.group.name,
    };
  }

  private async attach(tx: Transaction, studentId: string, req: JoinRow): Promise<void> {
    const r = await this.link.attachById(tx, studentId, req.telegramId, req.phone);
    if (r.result === 'in_use')
      throw new JoinRefused('Bu oʻquvchi yoki raqam boshqa Telegram akkauntga ulangan');
    await this.invites.consume(tx, studentId);
  }

  private async lockPending(tx: Transaction, id: string): Promise<JoinRow> {
    const [req] = await tx
      .select()
      .from(studentJoinRequests)
      .where(and(eq(studentJoinRequests.id, id), eq(studentJoinRequests.status, 'pending')))
      .for('update');
    if (!req) throw await this.alreadyDone(tx, id);
    return req;
  }

  /** «Allaqachon bajarilgan: <kim>» — hal qilgan xodim ismi bilan. */
  private async alreadyDone(tx: Transaction, id: string): Promise<JoinRefused> {
    const [r] = await tx
      .select({ by: studentJoinRequests.resolvedBy })
      .from(studentJoinRequests)
      .where(eq(studentJoinRequests.id, id));
    const who = r?.by ? await this.query.userName(r.by) : null;
    return new JoinAlreadyDone(who ? `Allaqachon bajarilgan: ${who}` : 'Allaqachon bajarilgan');
  }

  private async upsertPending(
    input: BotJoinRequest & { phone: string; inviteId: string | null },
  ): Promise<JoinRow> {
    const values = {
      fullName: input.fullName,
      phone: input.phone,
      phoneVerified: input.phoneVerified,
      telegramUsername: input.username ?? null,
      inviteId: input.inviteId,
    };
    return this.db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(studentJoinRequests)
        .where(
          and(
            eq(studentJoinRequests.telegramId, input.telegramId),
            eq(studentJoinRequests.status, 'pending'),
          ),
        )
        .for('update');
      const [row] = existing
        ? await tx
            .update(studentJoinRequests)
            .set(values)
            .where(eq(studentJoinRequests.id, existing.id))
            .returning()
        : await tx
            .insert(studentJoinRequests)
            .values({ ...values, telegramId: input.telegramId })
            .returning();
      if (!row) throw new Error('soʻrov yozilmadi');
      return row;
    });
  }
}
