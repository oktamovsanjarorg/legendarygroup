import type { StudentListRow } from '@lg/contracts';
import {
  type Database,
  enrollmentFreezes,
  enrollments,
  guardians,
  studentGuardians,
  students,
} from '@lg/db';
import {
  and,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lte,
  notInArray,
  or,
  type SQL,
} from 'drizzle-orm';
import { studentNotArchived } from '../../common/db/archive.js';
import { guardianPhone, type Viewer } from './students.serializer.js';

type Extras = Pick<StudentListRow, 'groups' | 'frozen' | 'guardian' | 'guardianTelegram'>;

interface Params {
  ids: readonly string[];
  today: string;
  viewer: Viewer;
  /** Guruh nomlari — org public servisi (`GroupsQueryService.namesOf`). */
  groupNames: (ids: readonly string[]) => Promise<Map<string, string>>;
}

/** Birorta ota-onasi botga ulangan oʻquvchilar — subquery (roʻyxat filtri, T-318). */
const withParentOnBot = (db: Database) =>
  db
    .selectDistinct({ id: studentGuardians.studentId })
    .from(studentGuardians)
    .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(isNotNull(guardians.userId));

/** T-318: `missing` — ota-onasidan hech biri botda emas (ota-onasi umuman yoʻqlar ham). */
export function parentBotFilter(
  db: Database,
  value: 'linked' | 'missing' | undefined,
): SQL | undefined {
  if (!value) return undefined;
  const onBot = withParentOnBot(db);
  return value === 'linked' ? inArray(students.id, onBot) : notInArray(students.id, onBot);
}

/** Birorta ota-onasi botga ulangan oʻquvchilar (roʻyxat tegi). */
export async function guardiansOnBot(db: Database, ids: string[]): Promise<string[]> {
  const rows = await db
    .selectDistinct({ studentId: studentGuardians.studentId })
    .from(studentGuardians)
    .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(inArray(studentGuardians.studentId, ids), isNotNull(guardians.userId)));
  return rows.map((r) => r.studentId);
}

/**
 * Ro'yxat sahifasi uchun qo'shimcha ma'lumot (W-05) — sahifadagi o'quvchilar soniga bog'liq
 * bo'lmagan 3–4 so'rov (N+1 emas): asosiy ota-ona, bugungi guruhlar, muzlatish holati.
 */
export async function studentListExtras(db: Database, p: Params): Promise<Map<string, Extras>> {
  const out = new Map<string, Extras>(
    p.ids.map((id) => [id, { groups: [], frozen: false, guardian: null, guardianTelegram: false }]),
  );
  if (p.ids.length === 0) return out;
  const ids = [...p.ids];
  for (const id of await guardiansOnBot(db, ids)) {
    const e = out.get(id);
    if (e) e.guardianTelegram = true;
  }
  const primary = await db
    .select({
      studentId: studentGuardians.studentId,
      guardian: { id: guardians.id, fullName: guardians.fullName, phone: guardians.phone },
    })
    .from(studentGuardians)
    .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
    .where(and(inArray(studentGuardians.studentId, ids), eq(studentGuardians.isPrimary, true)));
  for (const r of primary) {
    const e = out.get(r.studentId);
    if (e) e.guardian = { fullName: r.guardian.fullName, phone: guardianPhone(r, p.viewer) };
  }
  const current = await db
    .select({ id: enrollments.id, studentId: enrollments.studentId, groupId: enrollments.groupId })
    .from(enrollments)
    .where(
      and(
        inArray(enrollments.studentId, ids),
        lte(enrollments.startDate, p.today),
        or(isNull(enrollments.endDate), gte(enrollments.endDate, p.today)),
        studentNotArchived(enrollments.studentId),
      ),
    );
  if (current.length === 0) return out;
  const names = await p.groupNames(current.map((c) => c.groupId));
  const frozen = await db
    .select({ enrollmentId: enrollmentFreezes.enrollmentId })
    .from(enrollmentFreezes)
    .where(
      and(
        inArray(
          enrollmentFreezes.enrollmentId,
          current.map((c) => c.id),
        ),
        lte(enrollmentFreezes.fromDate, p.today),
        gte(enrollmentFreezes.toDate, p.today),
      ),
    );
  const frozenIds = new Set(frozen.map((f) => f.enrollmentId));
  for (const id of ids) {
    const mine = current.filter((c) => c.studentId === id);
    const e = out.get(id);
    if (!e || mine.length === 0) continue;
    e.groups = mine
      .map((c) => ({ id: c.groupId, name: names.get(c.groupId) ?? '—' }))
      .sort((a, b) => a.name.localeCompare(b.name));
    e.frozen = mine.every((c) => frozenIds.has(c.id));
  }
  return out;
}
