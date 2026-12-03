import type { StudentSort } from '@lg/contracts';
import { students } from '@lg/db';
import { asc, desc, type SQL, sql } from 'drizzle-orm';
import { currentCourseName } from '../org/index.js';

interface Order {
  by: SQL[];
  after: (id: string) => SQL;
}

/**
 * Ro'yxat tartibi va keyset cursor (T-177): har tartibda (kalit, id) juftligi — sahifalar
 * takrorlanmaydi va tushib qolmaydi. `after` — oldingi sahifaning oxirgi o'quvchisi.
 */
const STATIC: Record<Exclude<StudentSort, 'course'>, Order> = {
  newest: {
    by: [desc(students.createdAt), desc(students.id)],
    after: (id) =>
      sql`(${students.createdAt}, ${students.id}) < (select s.created_at, s.id from ${students} s where s.id = ${id}::uuid)`,
  },
  name: {
    by: [asc(students.fullName), asc(students.id)],
    after: (id) =>
      sql`(${students.fullName}, ${students.id}) > (select s.full_name, s.id from ${students} s where s.id = ${id}::uuid)`,
  },
  code: {
    by: [asc(students.code), asc(students.id)],
    after: (id) =>
      sql`(${students.code}, ${students.id}) > (select s.code, s.id from ${students} s where s.id = ${id}::uuid)`,
  },
};

/** T-187: fan (A–Z) → ism → id; fani yo'qlar oxirida. */
function byCourse(today: string): Order {
  const key = (sid: SQL) => {
    const k = currentCourseName(sid, today);
    return { missing: sql`(${k} is null)`, name: sql`coalesce(${k}, '')` };
  };
  const outer = key(sql`${students}.id`);
  const inner = key(sql`s.id`);
  return {
    by: [outer.missing, outer.name, asc(students.fullName), asc(students.id)],
    after: (id) =>
      sql`(${outer.missing}, ${outer.name}, ${students.fullName}, ${students.id}) > (select ${inner.missing}, ${inner.name}, s.full_name, s.id from ${students} s where s.id = ${id}::uuid)`,
  };
}

export const studentOrder = (sort: StudentSort, today: string): Order =>
  sort === 'course' ? byCourse(today) : STATIC[sort];
