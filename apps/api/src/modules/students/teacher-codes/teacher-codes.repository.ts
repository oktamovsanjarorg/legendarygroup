import {
  type Database,
  enrollments,
  students,
  teacherStudentCodes,
  type Transaction,
} from '@lg/db';
import { and, asc, eq, gte, inArray, isNull, or, sql } from 'drizzle-orm';
import { suggestCodes } from './teacher-codes.policy.js';

type Db = Database | Transaction;

/**
 * Bitta ustozning kod bazasi — navbat bilan: ikki xodim bir vaqtda qoʻshsa ham bir xil kod
 * chiqmaydi. Avval oʻquvchi qatorlari (`FOR KEY SHARE`), keyin ustoz: guruhga yozish ham shu
 * tartibda qulflaydi, aks holda oʻzaro kutib qolish (deadlock) boʻlardi.
 */
export async function lockCodes(
  tx: Transaction,
  teacherId: string,
  studentIds: readonly string[],
): Promise<void> {
  if (studentIds.length > 0)
    await tx
      .select({ id: students.id })
      .from(students)
      .where(inArray(students.id, [...studentIds]))
      .orderBy(asc(students.id))
      .for('key share');
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext('teacher-codes'), hashtext(${teacherId}))`,
  );
}

/** Guruhga yozilgan (yoki shu kunlarda boshlaydigan) faol oʻquvchilar, ism boʻyicha. */
export function groupStudents(db: Db, groupId: string, today: string) {
  return db
    .selectDistinct({ studentId: enrollments.studentId, fullName: students.fullName })
    .from(enrollments)
    .innerJoin(students, eq(students.id, enrollments.studentId))
    .where(
      and(
        eq(enrollments.groupId, groupId),
        or(isNull(enrollments.endDate), gte(enrollments.endDate, today)),
        isNull(students.archivedAt),
      ),
    )
    .orderBy(asc(students.fullName), asc(enrollments.studentId));
}

/** Ustozning hamma kodlari: oʻquvchi → kod. */
export async function codesOf(db: Db, teacherId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ studentId: teacherStudentCodes.studentId, code: teacherStudentCodes.code })
    .from(teacherStudentCodes)
    .where(eq(teacherStudentCodes.teacherId, teacherId));
  return new Map(rows.map((r) => [r.studentId, r.code]));
}

/** Shu ustozda kod kimda (`null` — boʻsh). */
export async function ownerOf(db: Db, teacherId: string, code: number) {
  const [row] = await db
    .select({ studentId: students.id, fullName: students.fullName })
    .from(teacherStudentCodes)
    .innerJoin(students, eq(students.id, teacherStudentCodes.studentId))
    .where(and(eq(teacherStudentCodes.teacherId, teacherId), eq(teacherStudentCodes.code, code)));
  return row ?? null;
}

/** Guruhdagi `studentIds` uchun boʻsh kodlar (qolgan guruhdoshlari yuzlikni koʻrsatadi). */
export async function freeCodes(
  db: Db,
  p: { teacherId: string; groupId: string; today: string; studentIds: readonly string[] },
): Promise<Map<string, number | null>> {
  const codes = await codesOf(db, p.teacherId);
  const mates = await groupStudents(db, p.groupId, p.today);
  const rows = mates
    .flatMap((m) => {
      const code = codes.get(m.studentId);
      return code === undefined ? [] : [{ studentId: m.studentId, code: code as number | null }];
    })
    .concat(
      p.studentIds
        .filter((id) => !codes.has(id))
        .map((studentId) => ({ studentId, code: null as number | null })),
    );
  return suggestCodes(rows, new Set(codes.values()));
}
