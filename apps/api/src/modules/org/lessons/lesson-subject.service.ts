import { Inject, Injectable } from '@nestjs/common';
import { type Database, groups, lessons } from '@lg/db';
import { eq, inArray } from 'drizzle-orm';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';

export interface LessonSubject {
  date: string;
  groupName: string;
}

/** «Qaysi dars» — boshqa modullar uchun (tasdiqlash so'rovi), faqat o'qiladi. */
@Injectable()
export class LessonSubjectService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  async byId(ids: readonly string[]): Promise<Map<string, LessonSubject>> {
    if (ids.length === 0) return new Map();
    const rows = await this.db
      .select({ id: lessons.id, date: lessons.date, groupName: groups.name })
      .from(lessons)
      .innerJoin(groups, eq(groups.id, lessons.groupId))
      .where(inArray(lessons.id, [...ids]));
    return new Map(rows.map((r) => [r.id, r]));
  }
}
