import { Inject, Injectable } from '@nestjs/common';
import type { ChatPersonRole, ChatTag } from '@lg/contracts';
import type { Database } from '@lg/db';
import { type Clock, personTags } from '@lg/domain';
import { sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Xabarlar roʻyxatidagi odam (T-561): botga kirgan akkaunt yoki ulanmagan oʻquvchi. */
export interface RosterPerson {
  /** `null` — botga ulanmagan oʻquvchi. */
  userId: string | null;
  studentId: string | null;
  name: string;
  role: ChatPersonRole;
  children: string[];
  groupIds: string[];
  tags: ChatTag[];
}

export interface RosterGroup {
  id: string;
  name: string;
}

type StudentFact = {
  id: string;
  name: string;
  user_id: string | null;
  linked: boolean;
  parent_on_bot: boolean;
  archived: boolean;
  /** Biror marta guruhga yozilgan. */
  enrolled: boolean;
  group_ids: string[] | null;
  joined_on: string | null;
  free: boolean | null;
};
type GuardianFact = { user_id: string; name: string; student_ids: string[] | null };

/** `teacherId` — faqat shu ustozning hozirgi guruhlaridagilar (FR-MSG-5); `null` — hamma. */
interface Scope {
  teacherId: string | null;
  /** Qarzdor oʻquvchilar (billing); `null` — soʻrovchi pulni koʻrmaydi: qarz va tekinlik tegi yoʻq. */
  debtors: ReadonlySet<string> | null;
}

/**
 * Xabarlar roʻyxati uchun odamlar (T-561) — faqat oʻqiladi. Bir foydalanuvchi ham ota-ona, ham
 * oʻquvchi boʻlsa — ota-ona sifatida (`PeopleDirectoryService` bilan bir xil).
 */
@Injectable()
export class PeopleRosterService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async list(scope: Scope): Promise<{ people: RosterPerson[]; groups: RosterGroup[] }> {
    const [students, guardians, groups] = await Promise.all([
      this.students(scope.teacherId),
      this.guardians(),
      this.groups(scope.teacherId),
    ]);
    const today = this.clock.today();
    const facts = new Map(students.map((s) => [s.id, { ...s, tags: tagsOf(s, scope, today) }]));
    const parents = guardians.flatMap((g): RosterPerson[] => {
      const kids = (g.student_ids ?? []).flatMap((id) => facts.get(id) ?? []);
      // Ustoz: farzandi uning guruhida emas — koʻrinmaydi. Rahbarga farzandsizi ham koʻrinadi.
      if (scope.teacherId && kids.length === 0) return [];
      return [
        {
          userId: g.user_id,
          studentId: null,
          name: g.name,
          role: 'guardian',
          children: kids.map((k) => k.name),
          groupIds: [...new Set(kids.flatMap((k) => k.group_ids ?? []))],
          tags: [...new Set(kids.flatMap((k) => k.tags))],
        },
      ];
    });
    const parentIds = new Set(parents.map((p) => p.userId));
    const own = [...facts.values()].flatMap((s): RosterPerson[] => {
      if (s.linked && parentIds.has(s.user_id)) return [];
      // Ulanmaganning qatori kartasini ochadi: karta faqat rahbarda, ketgani kerak emas.
      if (!s.linked && (scope.teacherId || !s.tags.includes('unlinked'))) return [];
      return [
        {
          userId: s.linked ? s.user_id : null,
          studentId: s.id,
          name: s.name,
          role: 'student',
          children: [],
          groupIds: s.group_ids ?? [],
          tags: s.tags,
        },
      ];
    });
    return { people: [...parents, ...own], groups };
  }

  private teacherGroups(teacherId: string) {
    const today = this.clock.today();
    return sql`SELECT gt.group_id FROM group_teachers gt WHERE gt.teacher_id = ${teacherId}
      AND gt.from_date <= ${today} AND (gt.to_date IS NULL OR gt.to_date >= ${today})`;
  }

  /** Oʻquvchilar va holati: hozirgi guruhlari (ustozda — faqat oʻziniki), ulangani, ota-onasi. */
  private async students(teacherId: string | null): Promise<StudentFact[]> {
    const today = this.clock.today();
    const mine = teacherId ? sql`AND e.group_id IN (${this.teacherGroups(teacherId)})` : sql``;
    const only = teacherId
      ? sql`WHERE now_in.group_ids IS NOT NULL AND s.archived_at IS NULL`
      : sql``;
    const rows = await this.db.execute<StudentFact>(sql`
      SELECT s.id, s.full_name AS name, s.user_id,
        u.telegram_id IS NOT NULL AS linked,
        EXISTS (SELECT 1 FROM student_guardians sg JOIN guardians g ON g.id = sg.guardian_id
          WHERE sg.student_id = s.id AND g.user_id IS NOT NULL) AS parent_on_bot,
        s.archived_at IS NOT NULL AS archived,
        EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = s.id) AS enrolled,
        now_in.group_ids, now_in.joined_on::text, now_in.free
      FROM students s
      LEFT JOIN users u ON u.id = s.user_id
      LEFT JOIN LATERAL (
        SELECT array_agg(DISTINCT e.group_id) AS group_ids, min(e.start_date) AS joined_on,
          bool_and(coalesce(e.discount_percent, 0) = 100) AS free
        FROM enrollments e
        WHERE e.student_id = s.id AND (e.end_date IS NULL OR e.end_date >= ${today})
          ${teacherId ? sql`AND e.start_date <= ${today}` : sql``} ${mine}
      ) now_in ON true
      ${only}
      ORDER BY s.full_name, s.id`);
    return [...rows];
  }

  private async guardians(): Promise<GuardianFact[]> {
    const rows = await this.db.execute<GuardianFact>(sql`
      SELECT g.user_id, g.full_name AS name,
        (SELECT array_agg(s.id ORDER BY s.full_name) FROM student_guardians sg
           JOIN students s ON s.id = sg.student_id WHERE sg.guardian_id = g.id) AS student_ids
      FROM guardians g JOIN users u ON u.id = g.user_id
      WHERE u.telegram_id IS NOT NULL
      ORDER BY g.full_name, g.id`);
    return [...rows];
  }

  private async groups(teacherId: string | null): Promise<RosterGroup[]> {
    const today = this.clock.today();
    const rows = await this.db.execute<{ id: string; name: string }>(sql`
      SELECT gr.id, gr.name FROM groups gr
      WHERE EXISTS (SELECT 1 FROM enrollments e WHERE e.group_id = gr.id
          AND (e.end_date IS NULL OR e.end_date >= ${today}))
        ${teacherId ? sql`AND gr.id IN (${this.teacherGroups(teacherId)})` : sql``}
      ORDER BY gr.name`);
    return [...rows];
  }
}

function tagsOf(s: StudentFact, scope: Scope, today: string): ChatTag[] {
  return personTags({
    debtor: scope.debtors?.has(s.id) ?? false,
    free: scope.debtors !== null && s.free === true,
    left: s.archived || (s.enrolled && s.group_ids === null),
    linked: s.linked,
    parentOnBot: s.parent_on_bot,
    joinedOn: s.joined_on,
    today,
  });
}
