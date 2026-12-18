import { DEFAULT_BRANCH_ID } from '@lg/contracts';
import {
  attendance,
  courses,
  type Database,
  enrollments,
  groups,
  lessons,
  roles,
  rooms,
  students,
  userRoles,
  users,
} from '@lg/db';
import { addDays, isoWeekday, tashkentInstant } from '@lg/domain';
import { normalizeUz } from '@lg/i18n';
import { and, eq, isNull, ne, sql } from 'drizzle-orm';
import type { AuditContext } from '../common/audit/audit.service.js';
import type { GroupsService } from '../modules/org/index.js';
import {
  DEMO_COURSES,
  DEMO_GROUPS,
  DEMO_NOTE,
  DEMO_ROOMS,
  DEMO_TEACHERS,
  demoAttendance,
  type DemoGroup,
  demoStudentName,
  roll,
} from './demo-data.js';

export interface StructureDeps {
  db: Database;
  groupsService: GroupsService;
  ctx: AuditContext;
  /** Yozilish sanasi (oʻtgan oyning 1-kuni) va bugun (Toshkent). */
  start: string;
  today: string;
}
interface SeededGroup extends DemoGroup {
  id: string;
  roomId: string;
  teacherId: string;
}

async function roomId(db: Database, name: string): Promise<string> {
  const where = and(eq(sql`lower(${rooms.name})`, name.toLowerCase()), isNull(rooms.archivedAt));
  const [found] = await db.select({ id: rooms.id }).from(rooms).where(where);
  if (found) return found.id;
  const [r] = await db.insert(rooms).values({ name, capacity: 20 }).returning({ id: rooms.id });
  if (!r) throw new Error(`xona yaratilmadi: ${name}`);
  return r.id;
}

async function courseId(db: Database, c: (typeof DEMO_COURSES)[number]): Promise<string> {
  const where = and(
    eq(sql`lower(${courses.name})`, c.name.toLowerCase()),
    isNull(courses.archivedAt),
  );
  const [found] = await db.select({ id: courses.id }).from(courses).where(where);
  if (found) return found.id;
  const [row] = await db
    .insert(courses)
    .values({ name: c.name, defaultMonthlyPrice: c.price, lessonDurationMin: 90 })
    .returning({ id: courses.id });
  if (!row) throw new Error(`kurs yaratilmadi: ${c.name}`);
  return row.id;
}

async function teacherId(db: Database, t: (typeof DEMO_TEACHERS)[number]): Promise<string> {
  await db.insert(users).values(t).onConflictDoNothing({ target: users.phone });
  const [u] = await db.select({ id: users.id }).from(users).where(eq(users.phone, t.phone));
  const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.code, 'teacher'));
  if (!u || !r) throw new Error('ustoz yaratilmadi (rollar seed qilinganmi?)');
  await db.insert(userRoles).values({ userId: u.id, roleId: r.id }).onConflictDoNothing();
  return u.id;
}

/** Guruh haqiqiy `GroupsService` orqali: slotlar, bandlik va bugundan keyingi darslar bilan. */
async function ensureGroup(
  d: StructureDeps,
  g: DemoGroup,
  ids: Omit<SeededGroup, keyof DemoGroup | 'id'> & { courseId: string },
): Promise<SeededGroup> {
  const current = and(eq(groups.name, g.name), ne(groups.status, 'finished'));
  const [found] = await d.db.select({ id: groups.id }).from(groups).where(current);
  if (found) return { ...g, ...ids, id: found.id };
  const created = await d.groupsService.create(d.ctx, {
    courseId: ids.courseId,
    name: g.name,
    roomId: ids.roomId,
    maxStudents: 15,
    startDate: d.start,
    endDate: null,
    slots: g.weekdays.map((weekday) => ({ weekday, startTime: g.startTime, endTime: g.endTime })),
    teachers: [{ teacherId: ids.teacherId, role: 'main' }],
  });
  await d.groupsService.changeStatus(d.ctx, created.id, 'active');
  return { ...g, ...ids, id: created.id };
}

/** Oʻtgan darslar (`start` … kecha) va ularning davomati; takror ishga tushsa — tegmaydi. */
async function pastLessons(d: StructureDeps, g: SeededGroup, studentIds: string[]): Promise<void> {
  for (let date = d.start, n = 0; date < d.today; date = addDays(date, 1)) {
    if (!g.weekdays.includes(isoWeekday(date))) continue;
    n += 1;
    const [lesson] = await d.db
      .insert(lessons)
      .values({
        groupId: g.id,
        date,
        startTime: g.startTime,
        endTime: g.endTime,
        roomId: g.roomId,
        teacherId: g.teacherId,
        status: 'done',
      })
      .onConflictDoNothing()
      .returning({ id: lessons.id });
    if (!lesson) continue;
    const markedAt = new Date(tashkentInstant(date, g.startTime).getTime() + 2 * 60_000);
    await d.db.insert(attendance).values(
      studentIds.map((studentId, i) => {
        const status = demoAttendance(roll(n, i + g.size));
        return {
          lessonId: lesson.id,
          studentId,
          status,
          lateMinutes: status === 'late' ? 10 : null,
          markedBy: g.teacherId,
          markedAt,
        };
      }),
    );
  }
}

async function enroll(d: StructureDeps, g: SeededGroup, offset: number): Promise<string[]> {
  const ids: string[] = [];
  for (let i = offset; i < offset + g.size; i += 1) {
    const { fullName, gender } = demoStudentName(i);
    const [s] = await d.db
      .insert(students)
      .values({
        branchId: DEFAULT_BRANCH_ID,
        fullName,
        searchName: normalizeUz(fullName),
        gender,
        notes: DEMO_NOTE,
      })
      .returning({ id: students.id });
    if (!s) throw new Error(`oʻquvchi yaratilmadi: ${fullName}`);
    await d.db.insert(enrollments).values({ groupId: g.id, studentId: s.id, startDate: d.start });
    ids.push(s.id);
  }
  return ids;
}

/** Namunaviy oʻquvchilar (yaratilish tartibida); boʻsh — hali seed qilinmagan. */
export async function demoStudentIds(db: Database): Promise<string[]> {
  const rows = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.notes, DEMO_NOTE))
    .orderBy(students.code);
  return rows.map((r) => r.id);
}

/** Xona, kurs, ustoz, 3 guruh, 40 oʻquvchi, oʻtgan darslar va davomat. Bor boʻlsa — oʻtkaziladi. */
export async function seedStructure(d: StructureDeps): Promise<boolean> {
  if ((await demoStudentIds(d.db)).length > 0) return false;
  const roomIds = await Promise.all(DEMO_ROOMS.map((n) => roomId(d.db, n)));
  const courseIds = [];
  for (const c of DEMO_COURSES) courseIds.push(await courseId(d.db, c));
  const teacherIds = [];
  for (const t of DEMO_TEACHERS) teacherIds.push(await teacherId(d.db, t));
  let offset = 0;
  for (const g of DEMO_GROUPS) {
    const pick = <T>(list: T[], i: number): T => {
      const v = list[i];
      if (v === undefined) throw new Error(`demo maʼlumoti notoʻgʻri: ${g.name}`);
      return v;
    };
    const seeded = await ensureGroup(d, g, {
      courseId: pick(courseIds, g.course),
      roomId: pick(roomIds, g.room),
      teacherId: pick(teacherIds, g.teacher),
    });
    await pastLessons(d, seeded, await enroll(d, seeded, offset));
    offset += g.size;
  }
  return true;
}
