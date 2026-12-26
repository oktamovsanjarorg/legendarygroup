import { Inject, Injectable } from '@nestjs/common';
import type { AbsenceReasonBy } from '@lg/contracts';
import { type Database, guardians, studentGuardians, students, users } from '@lg/db';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

export interface AbsenceRecipient {
  userId: string;
  /** Oʻquvchining oʻzi (ota-ona emas). */
  self: boolean;
  onTelegram: boolean;
}

export interface AbsenceStudent {
  id: string;
  fullName: string;
  self: boolean;
}

/** Kelmaslik sababi kimdan soʻraladi va kim ayta oladi — oila chegarasi (BR-31a, FR-ATT-7). */
@Injectable()
export class AbsencePeopleRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** «Xabar oladi» (T-191) belgili ota-onalar va oʻquvchining oʻzi. */
  async recipientsOf(studentId: string): Promise<AbsenceRecipient[]> {
    const parents = await this.db
      .select({ userId: users.id, telegramId: users.telegramId })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .innerJoin(users, eq(users.id, guardians.userId))
      .where(and(eq(studentGuardians.studentId, studentId), eq(studentGuardians.notify, true)));
    const own = await this.db
      .select({ userId: users.id, telegramId: users.telegramId })
      .from(students)
      .innerJoin(users, eq(users.id, students.userId))
      .where(eq(students.id, studentId));
    const parentIds = new Set(parents.map((p) => p.userId));
    const list = [
      ...parents.map((p) => ({ ...p, self: false })),
      ...own.filter((o) => !parentIds.has(o.userId)).map((o) => ({ ...o, self: true })),
    ];
    return list.map(({ userId, telegramId, self }) => ({
      userId,
      self,
      onTelegram: telegramId !== null,
    }));
  }

  /** Shu odam shu oʻquvchiga kim: oʻzi yoki ota-onasi; begona — `null`. */
  async relationOf(userId: string, studentId: string): Promise<AbsenceReasonBy | null> {
    const [parent] = await this.db
      .select({ relation: studentGuardians.relation })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(and(eq(guardians.userId, userId), eq(studentGuardians.studentId, studentId)));
    if (parent) return parent.relation;
    const [own] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.userId, userId)));
    return own ? 'student' : null;
  }

  /** Bot «Darsga kelolmayman»: farzandlari yoki oʻzi (arxivdagilarsiz). */
  async studentsOf(userId: string): Promise<AbsenceStudent[]> {
    const cols = { id: students.id, fullName: students.fullName };
    const kids = await this.db
      .select(cols)
      .from(students)
      .innerJoin(studentGuardians, eq(studentGuardians.studentId, students.id))
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(and(eq(guardians.userId, userId), isNull(students.archivedAt)))
      .orderBy(asc(students.fullName));
    const own = await this.db
      .select(cols)
      .from(students)
      .where(and(eq(students.userId, userId), isNull(students.archivedAt)));
    const kidIds = new Set(kids.map((k) => k.id));
    return [
      ...kids.map((k) => ({ ...k, self: false })),
      ...own.filter((o) => !kidIds.has(o.id)).map((o) => ({ ...o, self: true })),
    ];
  }
}
