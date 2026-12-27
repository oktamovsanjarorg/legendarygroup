import { Inject, Injectable } from '@nestjs/common';
import { type Database, guardians, studentGuardians, students } from '@lg/db';
import { and, eq, isNotNull } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';

/** BR-52: oʻquvchining natijalari birorta ota-onasi botga ulangachgina ochiladi. */
@Injectable()
export class ParentLinkService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /**
   * Faqat oʻquvchi roliga tegishli. Keshlanmaydi: ota-ona ulangan zahoti ochiladi, uzilsa — yopiladi.
   * Kartochkaga bogʻlanmagan akkaunt — `false` (uni oʻquvchi doirasi baribir 403/404 qiladi).
   */
  async resultsLocked(user: RequestUser): Promise<boolean> {
    if (user.role !== 'student') return false;
    const own = await this.db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.userId, user.id))
      .limit(1);
    if (own.length === 0) return false;
    const linked = await this.db
      .select({ id: students.id })
      .from(students)
      .innerJoin(studentGuardians, eq(studentGuardians.studentId, students.id))
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(and(eq(students.userId, user.id), isNotNull(guardians.userId)))
      .limit(1);
    return linked.length === 0;
  }
}
