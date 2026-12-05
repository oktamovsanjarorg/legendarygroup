import { type Database, enrollments, groups, students, tests, type TestRow, users } from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, isNotNull, isNull, lte, or } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';

/** ADR 0010: utest bog'lanishi uchun so'rovlar (testlar moduli jadvallari + o'quvchi Telegram'i). */
@Injectable()
export class UtestRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async telegramIdOf(userId: string): Promise<bigint | null> {
    const [row] = await this.db
      .select({ telegramId: users.telegramId })
      .from(users)
      .where(eq(users.id, userId));
    return row?.telegramId ?? null;
  }

  async findLinked(groupId: string, code: string): Promise<TestRow | undefined> {
    const [row] = await this.db
      .select()
      .from(tests)
      .where(and(eq(tests.groupId, groupId), eq(tests.externalCode, code)));
    return row;
  }

  /**
   * Test kuni guruhda bo'lgan, Mini App'ga ulangan (Q-90) o'quvchilar: Telegram ID → student.
   * Ulanmagan o'quvchi utest'da topshirgan bo'lsa ham bu yerda yo'q — `unmatched`ga tushadi.
   */
  async studentsByTelegram(groupId: string, date: string): Promise<Map<string, string>> {
    const rows = await this.linkedStudents(groupId, date);
    return new Map(rows.map((r) => [String(r.telegramId), r.id]));
  }

  /** T-199: test havolasi yuboriladigan o'quvchi foydalanuvchilari (o'zi, ota-onasi emas). */
  async studentUserIds(groupId: string, date: string): Promise<string[]> {
    return (await this.linkedStudents(groupId, date)).map((r) => r.userId);
  }

  private async linkedStudents(groupId: string, date: string) {
    return this.db
      .select({ id: students.id, userId: users.id, telegramId: users.telegramId })
      .from(enrollments)
      .innerJoin(students, eq(students.id, enrollments.studentId))
      .innerJoin(users, eq(users.id, students.userId))
      .where(
        and(
          eq(enrollments.groupId, groupId),
          lte(enrollments.startDate, date),
          or(isNull(enrollments.endDate), gte(enrollments.endDate, date)),
          isNull(students.archivedAt),
          isNotNull(users.telegramId),
        ),
      );
  }

  async groupName(groupId: string): Promise<string> {
    const [row] = await this.db
      .select({ name: groups.name })
      .from(groups)
      .where(eq(groups.id, groupId));
    return row?.name ?? '';
  }

  /** Cron: oxirgi kunlarda ulangan, hali e'lon qilinmagan utest testlari (qisman indeks). */
  async syncCandidates(since: Date): Promise<TestRow[]> {
    return this.db
      .select()
      .from(tests)
      .where(
        and(eq(tests.source, 'utest'), eq(tests.status, 'draft'), gte(tests.createdAt, since)),
      );
  }
}
