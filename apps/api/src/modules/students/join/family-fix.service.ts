import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  guardians,
  roles,
  studentGuardians,
  students,
  type Transaction,
  userRoles,
  users,
} from '@lg/db';
import type { Clock } from '@lg/domain';
import { and, eq, inArray } from 'drizzle-orm';
import { type AuditContext, AuditService } from '../../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { StudentLinkService, unlinkTelegram } from '../../rbac/index.js';
import { ensurePrimary } from '../guardian-links.js';
import type { FamilyFix } from './join-codec.js';
import { FamilyPhoneService } from './family-phone.service.js';
import { JoinQueryService } from './join-query.service.js';
import { type JoinActor, JoinRefused } from './join-requests.service.js';

const ctxOf = (a: JoinActor): AuditContext => ({
  actorId: a.userId,
  actorRole: a.role,
  ip: null,
  userAgent: null,
  requestId: null,
});

/**
 * T-232 (Q-133): avtomatik ulanish (T-221/T-231) xato chiqsa — ustoz/admin botdagi xabardan
 * bekor qiladi yoki rolni almashtiradi. Ustoz — faqat oʻz guruhidagi oʻquvchilar.
 */
@Injectable()
export class FamilyFixService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(JoinQueryService) private readonly query: JoinQueryService,
    @Inject(StudentLinkService) private readonly link: StudentLinkService,
    @Inject(FamilyPhoneService) private readonly family: FamilyPhoneService,
  ) {}

  async apply(actor: JoinActor, f: FamilyFix): Promise<string> {
    if (f.op === 'studentIsGuardian') return this.studentIsGuardian(actor, f.studentId);
    return this.db.transaction(async (tx) => {
      if (f.op === 'undoStudent') {
        await this.assertMine(tx, actor, [f.studentId]);
        await this.unlinkStudent(tx, actor, f.studentId);
        return '↩️ Oʻquvchi botdan uzildi';
      }
      const tg = await this.undoGuardian(tx, actor, f.guardianId);
      if (f.op === 'undoGuardian') return '↩️ Ota-ona ulanishi bekor qilindi';
      if (tg === null) throw new JoinRefused('Telegram akkaunt topilmadi');
      const [s] = await tx.select().from(students).where(eq(students.id, f.studentId));
      const r = await this.link.attachById(tx, f.studentId, tg, s?.phone ?? '');
      if (r.result === 'in_use') throw new JoinRefused('Oʻquvchi boshqa Telegramga ulangan');
      return `🎓 ${s?.fullName ?? ''} — oʻquvchi sifatida ulandi`;
    });
  }

  /** Ota-ona → farzandlari (shu raqamdagi) bilan bogʻlanish uziladi; boshqa farzandi yoʻq boʻlsa — Telegram ham. */
  private async undoGuardian(tx: Transaction, actor: JoinActor, guardianId: string) {
    const [g] = await tx.select().from(guardians).where(eq(guardians.id, guardianId)).for('update');
    if (!g) throw new JoinRefused('Allaqachon bekor qilingan');
    const kids = await tx
      .select({ id: students.id })
      .from(studentGuardians)
      .innerJoin(students, eq(students.id, studentGuardians.studentId))
      .where(and(eq(studentGuardians.guardianId, g.id), eq(students.phone, g.phone)));
    if (kids.length === 0) throw new JoinRefused('Allaqachon bekor qilingan');
    const ids = kids.map((k) => k.id);
    await this.assertMine(tx, actor, ids);
    await tx
      .delete(studentGuardians)
      .where(and(eq(studentGuardians.guardianId, g.id), inArray(studentGuardians.studentId, ids)));
    for (const id of ids) await ensurePrimary(tx, id);
    const tg = await this.releaseGuardianUser(tx, g);
    await this.audit.record(
      ctxOf(actor),
      {
        action: 'guardian.family_phone_undone',
        entity: 'guardian',
        entityId: g.id,
        before: { studentIds: ids },
      },
      tx,
    );
    return tg;
  }

  /** Boshqa farzandi qolmagan ota-ona akkaunti: rol olinadi, Telegram uziladi. */
  private async releaseGuardianUser(tx: Transaction, g: typeof guardians.$inferSelect) {
    if (!g.userId) return null;
    const [left] = await tx
      .select({ id: studentGuardians.studentId })
      .from(studentGuardians)
      .where(eq(studentGuardians.guardianId, g.id))
      .limit(1);
    const [u] = await tx.select({ tg: users.telegramId }).from(users).where(eq(users.id, g.userId));
    if (left) return u?.tg ?? null;
    const [role] = await tx.select().from(roles).where(eq(roles.code, 'guardian'));
    if (role)
      await tx
        .delete(userRoles)
        .where(and(eq(userRoles.userId, g.userId), eq(userRoles.roleId, role.id)));
    await tx.update(guardians).set({ userId: null }).where(eq(guardians.id, g.id));
    await unlinkTelegram(tx, g.userId, this.clock.now());
    return u?.tg ?? null;
  }

  private async unlinkStudent(tx: Transaction, actor: JoinActor, studentId: string) {
    const [s] = await tx.select().from(students).where(eq(students.id, studentId)).for('update');
    if (!s?.userId) throw new JoinRefused('Allaqachon bekor qilingan');
    const [role] = await tx.select().from(roles).where(eq(roles.code, 'student'));
    if (role)
      await tx
        .delete(userRoles)
        .where(and(eq(userRoles.userId, s.userId), eq(userRoles.roleId, role.id)));
    await tx.update(students).set({ userId: null }).where(eq(students.id, studentId));
    await unlinkTelegram(tx, s.userId, this.clock.now());
    await this.audit.record(
      ctxOf(actor),
      { action: 'student.telegram_unlinked', entity: 'student', entityId: studentId },
      tx,
    );
    return s;
  }

  /** Oʻquvchi deb ulangan — aslida ota-ona: uziladi va shu raqamdagi farzandlarga ota-ona boʻladi. */
  private async studentIsGuardian(actor: JoinActor, studentId: string): Promise<string> {
    const { s, tg } = await this.db.transaction(async (tx) => {
      await this.assertMine(tx, actor, [studentId]);
      const [row] = await tx
        .select({ tg: users.telegramId, username: users.telegramUsername })
        .from(students)
        .innerJoin(users, eq(users.id, students.userId))
        .where(eq(students.id, studentId));
      const st = await this.unlinkStudent(tx, actor, studentId);
      return { s: st, tg: row?.tg ?? null };
    });
    if (tg === null || !s.phone) throw new JoinRefused('Telegram akkaunt topilmadi');
    const m = await this.family.match(s.phone, '');
    const children = m.kind === 'guardian' ? m.children : [];
    const { res: r } = await this.family.linkGuardian(
      { telegramId: tg, fullName: `${s.fullName} ota-onasi`, phone: s.phone },
      children,
    );
    if (r.result !== 'guardian_linked') throw new JoinRefused('Ota-ona sifatida ulab boʻlmadi');
    return `👨‍👩‍👧 Ota-ona sifatida ulandi: ${r.children?.join(', ')}`;
  }

  private async assertMine(tx: Transaction, actor: JoinActor, studentIds: string[]) {
    if (actor.role !== 'teacher') return;
    const mine = await this.query.teacherGroupIds(actor.userId, tx);
    for (const id of studentIds) if (await this.query.enrolledIn(tx, id, mine)) return;
    throw new JoinRefused('Bu oʻquvchi sizning guruhingizda emas');
  }
}
