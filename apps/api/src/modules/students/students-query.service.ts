import { BotBlocksService } from '../bot-blocks/index.js';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  type GuardianLookupResult,
  normalizePhone,
  type OrgListFilter,
  type StudentDetail,
  type StudentCounts,
  type StudentListResult,
  type StudentSort,
} from '@lg/contracts';
import { type Database, guardians, studentGuardians, students, type Transaction } from '@lg/db';
import type { Clock } from '@lg/domain';
import { normalizeUz, tidyLabel } from '@lg/i18n';
import {
  and,
  asc,
  desc,
  eq,
  exists,
  getTableColumns,
  ilike,
  inArray,
  isNull,
  notInArray,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';
import type { RequestUser } from '../auth/index.js';
import { archivedFilter } from '../../common/db/archive.js';
import { currentCourseName, GroupsQueryService } from '../org/index.js';
import { studentOrder } from './student-list-order.js';
import { parentBotFilter, studentListExtras } from './student-list-extras.js';
import { StudentScopeService } from './student-scope.service.js';
import { type GuardianLink, toDetail, toListItem } from './students.serializer.js';

const CODE_RE = /^(?:lg-?)?(\d{4,7})$/i;

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Qidiruv (FR-STU-5): kod → telefon (o'quvchi yoki ota-ona) → ism (normalizatsiya, trigram). */
export function searchCondition(db: Database, q: string | undefined): SQL | undefined {
  const text = q?.trim();
  if (!text) return undefined;
  const code = CODE_RE.exec(text);
  if (code?.[1]) return eq(students.code, Number(code[1]));
  const phone = normalizePhone(text);
  if (phone) {
    const byGuardian = exists(
      db
        .select({ one: sql`1` })
        .from(studentGuardians)
        .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
        .where(and(eq(studentGuardians.studentId, students.id), eq(guardians.phone, phone))),
    );
    return or(eq(students.phone, phone), byGuardian);
  }
  return ilike(students.searchName, `%${escapeLike(normalizeUz(text))}%`);
}

/**
 * Cursor — oxirgi qatorning `id`si; solishtirish DB'dagi aniq `created_at` bilan (mikrosoniya —
 * JS `Date` millisoniyaga qisqartiradi va sahifa chegarasida qator tushib qolardi).
 */
const encodeCursor = (id: string) => Buffer.from(id).toString('base64url');
function decodeCursor(raw: string): string {
  const id = Buffer.from(raw, 'base64url').toString();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))
    throw new AppException(HttpStatus.BAD_REQUEST, 'BAD_REQUEST');
  return id;
}

export interface StudentFilterParams {
  q?: string | undefined;
  groupId?: string | undefined;
  courseId?: string | undefined;
  /** T-524: guruh «Fan» yorligʻi. */
  subject?: string | undefined;
  /** T-318: ota-onasi botda emas/ulangan. */
  parentBot?: 'linked' | 'missing' | undefined;
  /** `none` — bugun hech bir guruhda emas. */
  group?: 'none' | undefined;
}

export interface StudentListParams extends StudentFilterParams {
  sort?: StudentSort | undefined;
  status: OrgListFilter;
  cursor?: string | undefined;
  limit: number;
}

/** O'quvchilarni o'qish (T-105): ro'yxat/qidiruv, kartochka, ota-onani telefon bo'yicha topish. */
@Injectable()
export class StudentsQueryService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(StudentScopeService) private readonly scope: StudentScopeService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
    @Inject(BotBlocksService) private readonly botBlocks: BotBlocksService,
  ) {}

  /** Roʻyxat filtrlari (holat va cursor'siz) — roʻyxat va bo'limlar soni uchun bir xil. */
  private async filters(user: RequestUser, p: StudentFilterParams): Promise<SQL[]> {
    const scope = this.scope.scopeFor(user);
    const courseGroups = await this.courseGroups(user, p);
    return [
      scope.kind === 'all' ? undefined : scope.where,
      searchCondition(this.db, p.q),
      p.groupId ? inArray(students.id, this.scope.enrolledOn([p.groupId])) : undefined,
      courseGroups ? inArray(students.id, this.scope.enrolledOn(courseGroups)) : undefined,
      parentBotFilter(this.db, p.parentBot),
      p.group === 'none' ? notInArray(students.id, this.scope.enrolledAnywhere()) : undefined,
    ].filter((x): x is SQL => x !== undefined);
  }

  /** Fan (kurs yoki guruh «Fan» yorligʻi) boʻyicha amaldagi guruhlar; filtr yoʻq — `null`. */
  private async courseGroups(user: RequestUser, p: StudentFilterParams): Promise<string[] | null> {
    if (!p.courseId && !p.subject) return null;
    const list = await this.groups.list(user, {
      status: 'current',
      ...(p.courseId ? { courseId: p.courseId } : {}),
    });
    const subject = p.subject && normalizeUz(tidyLabel(p.subject));
    return list
      .filter((g) => !subject || normalizeUz(tidyLabel(g.subject ?? '')) === subject)
      .map((g) => g.id);
  }

  /** Bo'limlar soni (T-524): faol · guruhsiz · arxiv — joriy qidiruv/filtr bilan. */
  async counts(user: RequestUser, p: StudentFilterParams): Promise<StudentCounts> {
    const where = await this.filters(user, { ...p, group: undefined });
    const noGroup = notInArray(students.id, this.scope.enrolledAnywhere());
    const active = isNull(students.archivedAt);
    const [row] = await this.db
      .select({
        active: sql<number>`count(*) filter (where ${active})::int`,
        noGroup: sql<number>`count(*) filter (where ${and(active, noGroup)})::int`,
        archived: sql<number>`count(*) filter (where ${students.archivedAt} is not null)::int`,
      })
      .from(students)
      .where(and(...where));
    return row ?? { active: 0, noGroup: 0, archived: 0 };
  }

  /** Saralash `created_at desc, id desc`, cursor pagination (12-ai-playbook.md §5). */
  async list(user: RequestUser, p: StudentListParams): Promise<StudentListResult> {
    const after = p.cursor ? decodeCursor(p.cursor) : null;
    const today = this.clock.today();
    const order = studentOrder(p.sort ?? 'newest', today);
    const where = await this.filters(user, p);
    const rows = await this.db
      .select({
        ...getTableColumns(students),
        course: currentCourseName(sql`${students}.id`, today),
      })
      .from(students)
      .where(
        and(
          ...where,
          archivedFilter(students.archivedAt, p.status),
          after ? order.after(after) : undefined,
        ),
      )
      .orderBy(...order.by)
      .limit(p.limit + 1);
    const page = rows.slice(0, p.limit);
    const last = page.at(-1);
    const extras = await studentListExtras(this.db, {
      ids: page.map((r) => r.id),
      today,
      viewer: { role: user.role, guardianId: await this.scope.guardianIdOf(user) },
      groupNames: (ids) => this.groups.namesOf(ids),
    });
    const none = { groups: [], frozen: false, guardian: null, guardianTelegram: false };
    return {
      items: page.map((r) => ({
        ...toListItem(r),
        ...(extras.get(r.id) ?? none),
        course: r.course,
        telegram: r.userId !== null,
      })),
      nextCursor: rows.length > p.limit && last ? encodeCursor(last.id) : null,
    };
  }

  async detail(user: RequestUser, id: string): Promise<StudentDetail> {
    await this.scope.assertVisible(user, id);
    const [row] = await this.db.select().from(students).where(eq(students.id, id));
    if (!row) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    const viewer = { role: user.role, guardianId: await this.scope.guardianIdOf(user) };
    const links = await this.links(id);
    const out = toDetail(row, links, viewer);
    if (user.role !== 'admin' && user.role !== 'director') return out;
    // T-523: «botni bloklagan» belgisi — faqat direktor/admin ko'radi.
    const own = row.userId ? [row.userId] : [];
    const blocked = await this.botBlocks.blockedAmong([
      ...links.flatMap((l) => l.guardian.userId ?? []),
      ...own,
    ]);
    return {
      ...out,
      botBlocked: blocked.size > 0,
      guardians: out.guardians.map((g, i) => ({
        ...g,
        botBlocked: blocked.has(links[i]?.guardian.userId ?? ''),
      })),
    };
  }

  async links(studentId: string, tx: Database | Transaction = this.db): Promise<GuardianLink[]> {
    return tx
      .select({
        relation: studentGuardians.relation,
        isPrimary: studentGuardians.isPrimary,
        notify: studentGuardians.notify,
        guardian: {
          id: guardians.id,
          fullName: guardians.fullName,
          phone: guardians.phone,
          userId: guardians.userId,
        },
      })
      .from(studentGuardians)
      .innerJoin(guardians, eq(guardians.id, studentGuardians.guardianId))
      .where(eq(studentGuardians.studentId, studentId))
      .orderBy(desc(studentGuardians.isPrimary), asc(guardians.fullName));
  }

  /** Forma uchun (FR-STU-2): shu telefonli ota-ona bormi va uning farzandlari. Faqat xodim. */
  async lookupGuardian(phone: string): Promise<GuardianLookupResult> {
    const [g] = await this.db.select().from(guardians).where(eq(guardians.phone, phone));
    if (!g) return { guardian: null };
    const children = await this.db
      .select({ id: students.id, fullName: students.fullName, code: students.code })
      .from(studentGuardians)
      .innerJoin(students, eq(students.id, studentGuardians.studentId))
      .where(eq(studentGuardians.guardianId, g.id))
      .orderBy(asc(students.fullName));
    return { guardian: { id: g.id, fullName: g.fullName, phone: g.phone, children } };
  }

  async photoFileId(user: RequestUser, id: string): Promise<string> {
    await this.scope.assertVisible(user, id);
    const [row] = await this.db
      .select({ photo: students.photoFileId })
      .from(students)
      .where(eq(students.id, id));
    if (!row?.photo) throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return row.photo;
  }
}
