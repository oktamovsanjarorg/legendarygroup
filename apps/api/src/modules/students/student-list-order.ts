import type { StudentSort } from '@lg/contracts';
import { students } from '@lg/db';
import { asc, desc, type SQL, sql } from 'drizzle-orm';
import { currentCourseName } from '../org/index.js';

interface Order {
  by: SQL[];
  after: (id: string) => SQL;
}

/**
 * Ism tartibi kaliti (T-524): `search_name` (apostrof shakllari bir xil, kichik harf) apostrofsiz,
 * `C` tartibida — «Oʻrinboyeva», «O'rinboyev», «O’rinov» bir joyda, «aliyev» — «A»da.
 * `sortKeyUz` (`@lg/i18n`) bilan bir xil qoida. `alias` — ichki so'rovdagi jadval nomi.
 */
const nameKey = (alias?: string) =>
  alias
    ? sql`translate(${sql.raw(alias)}.search_name, '''', '') collate "C"`
    : sql`translate(${students.searchName}, '''', '') collate "C"`;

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
    by: [asc(nameKey()), asc(students.id)],
    after: (id) =>
      sql`(${nameKey()}, ${students.id}) > (select ${nameKey('s')}, s.id from ${students} s where s.id = ${id}::uuid)`,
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
    by: [outer.missing, outer.name, asc(nameKey()), asc(students.id)],
    after: (id) =>
      sql`(${outer.missing}, ${outer.name}, ${nameKey()}, ${students.id}) > (select ${inner.missing}, ${inner.name}, ${nameKey('s')}, s.id from ${students} s where s.id = ${id}::uuid)`,
  };
}

export const studentOrder = (sort: StudentSort, today: string): Order =>
  sort === 'course' ? byCourse(today) : STATIC[sort];
