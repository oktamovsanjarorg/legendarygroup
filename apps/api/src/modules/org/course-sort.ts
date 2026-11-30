import { courses, enrollments, groups } from '@lg/db';
import { type SQL, sql } from 'drizzle-orm';

/**
 * T-187: o'quvchining bugungi fani (kurs nomi) — ro'yxatni «fan bo'yicha» saralash uchun SQL.
 * Bir nechta fanda bo'lsa — alifbo bo'yicha birinchisi; hech qayerda o'qimasa — NULL.
 * `studentId` — tashqi so'rovdagi o'quvchi id'si, jadval nomi bilan (masalan `"students".id`):
 * drizzle `select` ichida ustunlarni jadvalsiz yozadi, shuning uchun bu yerda aliaslar aniq.
 */
export const currentCourseName = (studentId: SQL, today: string) =>
  sql<string | null>`(select min(c_.name) from ${enrollments} e_
    join ${groups} g_ on g_.id = e_.group_id
    join ${courses} c_ on c_.id = g_.course_id
    where e_.student_id = ${studentId}
      and e_.start_date <= ${today}
      and (e_.end_date is null or e_.end_date >= ${today}))`;
