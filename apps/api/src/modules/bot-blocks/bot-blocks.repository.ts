import { Inject, Injectable } from '@nestjs/common';
import {
  type Database,
  enrollments,
  groups,
  guardians,
  studentGuardians,
  students,
  users,
} from '@lg/db';
import { and, asc, eq, inArray, isNotNull, isNull, or, type SQL, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

type Executor = Pick<Database, 'update'>;

export interface BlockedPerson {
  userId: string;
  kind: 'guardian' | 'student';
  name: string;
  phone: string;
  blockedAt: Date | null;
  studentIds: string[];
}

/** `users.bot_blocked_at` va uni o'qish: kim botni bloklagan (T-523). */
@Injectable()
export class BotBlocksRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** 403: shu Telegram chatdagi foydalanuvchi — birinchi marta bloklangan vaqti saqlanadi. */
  async markBlocked(telegramId: bigint, at: Date, db: Executor = this.db): Promise<void> {
    await db
      .update(users)
      .set({ botBlockedAt: at })
      .where(and(eq(users.telegramId, telegramId), isNull(users.botBlockedAt)));
  }

  async clearByTelegram(telegramId: bigint): Promise<void> {
    await this.db
      .update(users)
      .set({ botBlockedAt: null })
      .where(and(eq(users.telegramId, telegramId), isNotNull(users.botBlockedAt)));
  }

  /** Bildirishnoma egasi — muvaffaqiyatli yuborilgan: bitta shartli UPDATE. */
  async clearByNotification(notificationId: string): Promise<void> {
    await this.db.execute(sql`
      update users set bot_blocked_at = null
      where bot_blocked_at is not null
        and id = (select user_id from notifications where id = ${notificationId})`);
  }

  async blockedAmong(userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.id, userIds), isNotNull(users.botBlockedAt)));
    return new Set(rows.map((r) => r.id));
  }

  /** Bloklagan ota-onalar va o'quvchilar (eng yangisi birinchi). */
  async blockedPeople(): Promise<BlockedPerson[]> {
    const people = await this.people(isNotNull(users.botBlockedAt));
    return people.sort((a, b) => (b.blockedAt?.getTime() ?? 0) - (a.blockedAt?.getTime() ?? 0));
  }

  /** Shu foydalanuvchilar orasidagi ota-ona va o'quvchilar (avval ota-ona yozuvlari). */
  async peopleByIds(userIds: string[]): Promise<BlockedPerson[]> {
    return userIds.length === 0 ? [] : this.people(inArray(users.id, userIds));
  }

  private async people(where: SQL): Promise<BlockedPerson[]> {
    const guardianRows = await this.db
      .select({
        userId: users.id,
        name: guardians.fullName,
        phone: users.phone,
        blockedAt: users.botBlockedAt,
        studentId: studentGuardians.studentId,
      })
      .from(users)
      .innerJoin(guardians, eq(guardians.userId, users.id))
      .leftJoin(studentGuardians, eq(studentGuardians.guardianId, guardians.id))
      .where(where);
    const studentRows = await this.db
      .select({
        userId: users.id,
        name: students.fullName,
        phone: users.phone,
        blockedAt: users.botBlockedAt,
        studentId: students.id,
      })
      .from(users)
      .innerJoin(students, eq(students.userId, users.id))
      .where(where);
    const out = new Map<string, BlockedPerson>();
    const add = (kind: BlockedPerson['kind']) => (r: (typeof guardianRows)[number]) => {
      const key = `${kind}-${r.userId}`;
      const p = out.get(key) ?? {
        userId: r.userId,
        kind,
        name: r.name,
        phone: r.phone,
        blockedAt: r.blockedAt,
        studentIds: [],
      };
      if (r.studentId && !p.studentIds.includes(r.studentId)) p.studentIds.push(r.studentId);
      out.set(key, p);
    };
    guardianRows.forEach(add('guardian'));
    studentRows.forEach(add('student'));
    return [...out.values()];
  }

  async studentNames(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ id: students.id, name: students.fullName })
      .from(students)
      .where(inArray(students.id, ids));
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  /** Hozirgi (tugamagan) guruh nomlari — o'quvchi bo'yicha. */
  async groupNames(studentIds: string[], today: string): Promise<Map<string, string[]>> {
    const map = new Map<string, string[]>();
    if (studentIds.length === 0) return map;
    const rows = await this.db
      .select({ studentId: enrollments.studentId, name: groups.name })
      .from(enrollments)
      .innerJoin(groups, eq(groups.id, enrollments.groupId))
      .where(
        and(
          inArray(enrollments.studentId, studentIds),
          or(isNull(enrollments.endDate), sql`${enrollments.endDate} >= ${today}`),
        ),
      )
      .orderBy(asc(groups.name));
    for (const r of rows) map.set(r.studentId, [...(map.get(r.studentId) ?? []), r.name]);
    return map;
  }

  /** Bloklagan ota-onaning farzandi bo'lgan o'quvchilar (kartada 🚫) — `studentId` to'plami. */
  async blockedStudentIds(studentIds: string[]): Promise<Set<string>> {
    if (studentIds.length === 0) return new Set();
    const viaGuardian = await this.db
      .select({ id: studentGuardians.studentId })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .innerJoin(users, eq(users.id, guardians.userId))
      .where(and(inArray(studentGuardians.studentId, studentIds), isNotNull(users.botBlockedAt)));
    const own = await this.db
      .select({ id: students.id })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(and(inArray(students.id, studentIds), isNotNull(users.botBlockedAt)));
    return new Set([...viaGuardian, ...own].map((r) => r.id));
  }
}
