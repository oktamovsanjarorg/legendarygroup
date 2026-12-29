import { Inject, Injectable } from '@nestjs/common';
import { type Database, roles, students, userRoles, users } from '@lg/db';
import { eq } from 'drizzle-orm';
import { AuditService } from '../../common/audit/audit.service.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
type StudentRow = typeof students.$inferSelect;
type AttachResult = { result: 'linked' | 'already_linked' | 'in_use'; fullName?: string };

/**
 * Oʻquvchini Telegramʼga bogʻlash (T-126, T-229): raqami mos kelganda yoki xodim qarori bilan.
 */
@Injectable()
export class StudentLinkService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  /**
   * T-229: ustoz qaror qilgan oʻquvchini (soʻrov egasining) Telegram'iga bogʻlash — chaqiruvchi
   * tranzaksiyasi ichida. Arxivdagi/yoʻq oʻquvchi — `in_use` (bogʻlanmaydi).
   */
  async attachById(
    tx: Tx,
    studentId: string,
    telegramId: bigint,
    phone: string,
  ): Promise<AttachResult> {
    const [student] = await tx
      .select()
      .from(students)
      .where(eq(students.id, studentId))
      .for('update');
    if (!student || student.archivedAt !== null) return { result: 'in_use' };
    return this.attach(tx, student, telegramId, phone);
  }

  /** Topilgan oʻquvchini Telegram akkauntga bogʻlash. */
  private async attach(
    tx: Tx,
    student: StudentRow,
    telegramId: bigint,
    phone: string,
  ): Promise<AttachResult> {
    if (student.userId !== null) {
      const own = await this.isOwnTelegram(tx, student.userId, telegramId);
      return { result: own ? 'already_linked' : 'in_use' };
    }

    const user = await this.resolveStudentUser(tx, telegramId, phone, student.fullName);
    if (user === 'already_linked' || user === 'in_use') return { result: user };

    await this.attachStudentRole(tx, user.id);
    await tx.update(students).set({ userId: user.id }).where(eq(students.id, student.id));

    await this.audit.record(
      { actorId: user.id, actorRole: 'student', ip: null, userAgent: null, requestId: null },
      { action: 'student.telegram_linked', entity: 'student', entityId: student.id },
      tx,
    );
    return { result: 'linked', fullName: student.fullName };
  }

  private async resolveStudentUser(
    tx: Tx,
    telegramId: bigint,
    phone: string,
    studentFullName: string,
  ) {
    const [existingByTg] = await tx
      .select()
      .from(users)
      .where(eq(users.telegramId, telegramId))
      .for('update');

    if (existingByTg) {
      const [linkedStudent] = await tx
        .select({ id: students.id })
        .from(students)
        .where(eq(students.userId, existingByTg.id))
        .limit(1);
      if (linkedStudent) return 'already_linked';
      return existingByTg;
    }

    const [existingByPhone] = await tx
      .select()
      .from(users)
      .where(eq(users.phone, phone))
      .for('update');

    if (existingByPhone) {
      // Boshqa Telegram'ga bogʻlangan akkaunt (xodim — Telegram 2FA, T-122) oʻquvchi oqimida
      // qayta bogʻlanmaydi: Telegram almashtirish — faqat xodim/ota-ona oqimi orqali, auditli.
      if (existingByPhone.telegramId !== null) return 'in_use';
      const [linkedStudent] = await tx
        .select({ id: students.id })
        .from(students)
        .where(eq(students.userId, existingByPhone.id))
        .limit(1);
      if (linkedStudent) return 'in_use';

      await tx.update(users).set({ telegramId }).where(eq(users.id, existingByPhone.id));
      return existingByPhone;
    }

    const [created] = await tx
      .insert(users)
      .values({
        fullName: studentFullName,
        phone,
        telegramId,
        status: 'active',
      })
      .returning();
    if (!created) throw new Error('Foydalanuvchi yaratilmadi');
    return created;
  }

  private async isOwnTelegram(tx: Tx, userId: string, telegramId: bigint): Promise<boolean> {
    const [u] = await tx
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.id, userId));
    return u?.telegramId === telegramId;
  }

  private async attachStudentRole(tx: Tx, userId: string): Promise<void> {
    const [studentRole] = await tx.select().from(roles).where(eq(roles.code, 'student'));
    if (studentRole) {
      await tx.insert(userRoles).values({ userId, roleId: studentRole.id }).onConflictDoNothing();
    }
  }
}
