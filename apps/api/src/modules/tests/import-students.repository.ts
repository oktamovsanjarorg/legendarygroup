import { type Database, enrollments, groups, groupTeachers, students, type TestRow } from '@lg/db';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gte, inArray, isNull, lte, or, type SQL, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { GroupScopeService } from '../org/index.js';
import { receives } from './test-targets.repository.js';

export interface DirectoryStudent {
  id: string;
  code: number;
  fullName: string;
  archived: boolean;
  /** Test kuni yoki bugun oʻqiydigan guruhlari; `ofTest` — test shu guruhga berilgan. */
  groups: { id: string; name: string; ofTest: boolean }[];
}

/** Excel importi (FR-GRD-4): fayldagi oʻquvchi test roʻyxatida boʻlmasa, u kim va qayerda. */
@Injectable()
export class ImportStudentsRepository {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** Test oluvchilari oʻqiydigan guruhlarning test kunidagi asosiy ustozlari — titul kodlari shularniki. */
  async codeOwners(test: Pick<TestRow, 'id' | 'date' | 'createdBy'>): Promise<string[]> {
    const day = { from: test.date, to: test.date };
    const audience = this.db
      .select({ groupId: enrollments.groupId })
      .from(enrollments)
      .where(receives(test.id, enrollments.studentId, { window: day }));
    const rows = await this.db
      .selectDistinct({ id: groupTeachers.teacherId })
      .from(groupTeachers)
      .where(
        and(
          eq(groupTeachers.role, 'main'),
          lte(groupTeachers.fromDate, test.date),
          or(isNull(groupTeachers.toDate), gte(groupTeachers.toDate, test.date)),
          or(
            sql`${groupTeachers.groupId} in (select tt_.group_id from test_targets tt_ where tt_.test_id = ${test.id})`,
            and(
              sql`not exists (select 1 from test_targets tt_ where tt_.test_id = ${test.id} and tt_.group_id is not null)`,
              inArray(groupTeachers.groupId, audience),
            ),
          ),
        ),
      );
    return [test.createdBy, ...rows.map((r) => r.id)];
  }

  /** Shu guruhlarda oʻqib, arxivga oʻtganlar: ustoz faylidagi eski oʻquvchisini «Arxivda» deb koʻradi. */
  archivedOf(groupIds: ReturnType<GroupScopeService['activeAssignments']>): SQL {
    const once = this.db
      .select({ id: enrollments.studentId })
      .from(enrollments)
      .where(inArray(enrollments.groupId, groupIds));
    return sql`(${students.archivedAt} is not null and ${inArray(students.id, once)})`;
  }

  /** Xodim koʻra oladigan hamma oʻquvchi (`scope` yoʻq — arxivdagilar ham), guruhlari bilan. */
  async directory(
    test: Pick<TestRow, 'id' | 'date'>,
    today: string,
    scope?: SQL,
  ): Promise<DirectoryStudent[]> {
    const on = (day: string) =>
      and(
        lte(enrollments.startDate, day),
        or(isNull(enrollments.endDate), gte(enrollments.endDate, day)),
      );
    const ofTest = sql<boolean>`exists (select 1 from test_targets tt_
      where tt_.test_id = ${test.id} and tt_.group_id = ${groups.id})`;
    const rows = await this.db
      .selectDistinct({
        id: students.id,
        code: students.code,
        fullName: students.fullName,
        archivedAt: students.archivedAt,
        groupId: groups.id,
        group: groups.name,
        ofTest,
      })
      .from(students)
      .leftJoin(
        enrollments,
        and(eq(enrollments.studentId, students.id), or(on(test.date), on(today))),
      )
      .leftJoin(groups, eq(groups.id, enrollments.groupId))
      .where(scope);
    const out = new Map<string, DirectoryStudent>();
    for (const r of rows) {
      const one = out.get(r.id) ?? {
        id: r.id,
        code: Number(r.code),
        fullName: r.fullName,
        archived: r.archivedAt !== null,
        groups: [],
      };
      if (r.groupId !== null && r.group !== null)
        one.groups.push({ id: r.groupId, name: r.group, ofTest: r.ofTest });
      out.set(r.id, one);
    }
    return [...out.values()];
  }
}
