import { Inject, Injectable } from '@nestjs/common';
import type { ChatPersonRole } from '@lg/contracts';
import type { Database } from '@lg/db';
import type { Clock } from '@lg/domain';
import { normalizeUz } from '@lg/i18n';
import { sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

/** Yozishma egasi (ADR 0012): ota-ona (farzandlari bilan) yoki oʻquvchi (guruhi bilan). */
export interface PersonCard {
  userId: string;
  name: string;
  role: ChatPersonRole;
  /** Ota-ona: «Ali, Vali»; oʻquvchi: hozirgi guruh(lar)i. */
  about: string | null;
  phone: string | null;
  reachable: boolean;
  /** Botni toʻxtatgan (T-523) — xabar yetmaydi. */
  blocked: boolean;
  students: { studentId: string; name: string }[];
}

type Row = {
  user_id: string;
  name: string;
  phone: string | null;
  reachable: boolean;
  blocked: boolean;
  kids: { studentId: string; name: string }[] | null;
  groups: string | null;
};

const SEARCH_LIMIT = 20;
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
/** SQL tomonda ham `normalizeUz` kabi: apostroflar bitta, kichik harf. */
const norm = (col: ReturnType<typeof sql>) =>
  sql`lower(translate(${col}, ${'‘’ʻʼ`´'}, ${"''''''"}))`;

/**
 * Ota-ona va oʻquvchi foydalanuvchilari haqida (Xabarlar uchun) — faqat oʻqiladi. Bitta
 * foydalanuvchi ham ota-ona, ham oʻquvchi boʻlsa (A-9 D5) — ota-ona sifatida.
 */
@Injectable()
export class PeopleDirectoryService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async describe(userIds: readonly string[]): Promise<Map<string, PersonCard>> {
    if (userIds.length === 0) return new Map();
    const ids = sql.join(
      userIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    );
    const today = this.clock.today();
    const rows = await this.db.execute<Row & { role: ChatPersonRole }>(sql`
      SELECT g.user_id, g.full_name AS name, g.phone, u.telegram_id IS NOT NULL AS reachable,
        u.bot_blocked_at IS NOT NULL AS blocked,
        'guardian' AS role,
        (SELECT json_agg(json_build_object('studentId', s.id, 'name', s.full_name) ORDER BY s.full_name)
           FROM student_guardians sg JOIN students s ON s.id = sg.student_id
           WHERE sg.guardian_id = g.id) AS kids,
        NULL AS groups
      FROM guardians g JOIN users u ON u.id = g.user_id
      WHERE g.user_id IN (${ids})
      UNION ALL
      SELECT s.user_id, s.full_name, COALESCE(s.phone, u.phone), u.telegram_id IS NOT NULL,
        u.bot_blocked_at IS NOT NULL,
        'student', json_build_array(json_build_object('studentId', s.id, 'name', s.full_name)),
        (SELECT string_agg(gr.name, ', ' ORDER BY gr.name) FROM enrollments e
           JOIN groups gr ON gr.id = e.group_id
           WHERE e.student_id = s.id AND e.start_date <= ${today}
             AND (e.end_date IS NULL OR e.end_date >= ${today}))
      FROM students s JOIN users u ON u.id = s.user_id
      WHERE s.user_id IN (${ids})
        AND NOT EXISTS (SELECT 1 FROM guardians g2 WHERE g2.user_id = s.user_id)`);
    return new Map(rows.map((r) => [r.user_id, toCard(r)]));
  }

  /**
   * «Yangi xabar» va roʻyxat qidiruvi: ism, telefon, farzand ismi yoki hozirgi guruh nomi boʻyicha
   * (Telegram'ga ulanganlar).
   * `within` — ustoz uchun ruxsat etilgan egalar (boshqalar uchun `null` — hammasi).
   */
  async search(q: string, within: readonly string[] | null): Promise<PersonCard[]> {
    if (within && within.length === 0) return [];
    const term = `%${escapeLike(normalizeUz(q))}%`;
    const today = this.clock.today();
    const digits = q.replace(/\D/g, '');
    const phone = digits.length >= 4 ? `%${digits}%` : null;
    const only = within
      ? sql`AND x.user_id IN (${sql.join(
          within.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`
      : sql``;
    const rows = await this.db.execute<{ user_id: string }>(sql`
      SELECT DISTINCT x.user_id FROM (
        SELECT g.user_id, g.full_name AS name, g.phone FROM guardians g WHERE g.user_id IS NOT NULL
        UNION ALL
        SELECT g.user_id, s.full_name, NULL FROM guardians g
          JOIN student_guardians sg ON sg.guardian_id = g.id
          JOIN students s ON s.id = sg.student_id WHERE g.user_id IS NOT NULL
        UNION ALL
        SELECT s.user_id, s.full_name, s.phone FROM students s
          WHERE s.user_id IS NOT NULL AND s.archived_at IS NULL
        UNION ALL
        SELECT s.user_id, gr.name, NULL FROM students s
          JOIN enrollments e ON e.student_id = s.id AND e.start_date <= ${today}
            AND (e.end_date IS NULL OR e.end_date >= ${today})
          JOIN groups gr ON gr.id = e.group_id
          WHERE s.user_id IS NOT NULL AND s.archived_at IS NULL
        UNION ALL
        SELECT g.user_id, gr.name, NULL FROM guardians g
          JOIN student_guardians sg ON sg.guardian_id = g.id
          JOIN students s ON s.id = sg.student_id AND s.archived_at IS NULL
          JOIN enrollments e ON e.student_id = s.id AND e.start_date <= ${today}
            AND (e.end_date IS NULL OR e.end_date >= ${today})
          JOIN groups gr ON gr.id = e.group_id
          WHERE g.user_id IS NOT NULL
      ) x
      WHERE (${norm(sql`x.name`)} LIKE ${term} ${phone ? sql`OR x.phone LIKE ${phone}` : sql``}) ${only}
      LIMIT ${SEARCH_LIMIT}`);
    const cards = await this.describe(rows.map((r) => r.user_id));
    return [...cards.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  /** FR-MSG-5: ustozning hozirgi guruhlaridagi oʻquvchilar va ularning ota-onalari. */
  async ownersForTeacher(teacherId: string): Promise<string[]> {
    const today = this.clock.today();
    const rows = await this.db.execute<{ user_id: string }>(sql`
      WITH kids AS (
        SELECT DISTINCT e.student_id FROM enrollments e
        JOIN group_teachers gt ON gt.group_id = e.group_id
        JOIN students s ON s.id = e.student_id AND s.archived_at IS NULL
        WHERE gt.teacher_id = ${teacherId} AND gt.from_date <= ${today}
          AND (gt.to_date IS NULL OR gt.to_date >= ${today})
          AND e.start_date <= ${today} AND (e.end_date IS NULL OR e.end_date >= ${today})
      )
      SELECT s.user_id FROM students s JOIN kids k ON k.student_id = s.id WHERE s.user_id IS NOT NULL
      UNION
      SELECT g.user_id FROM guardians g JOIN student_guardians sg ON sg.guardian_id = g.id
      JOIN kids k ON k.student_id = sg.student_id WHERE g.user_id IS NOT NULL`);
    return rows.map((r) => r.user_id);
  }

  /** Karta kimga (ADR 0012 §3): egasi bilan bogʻliq oʻquvchilarning hozirgi asosiy ustozlari. */
  async mainTeachersOf(ownerUserId: string): Promise<string[]> {
    const today = this.clock.today();
    const rows = await this.db.execute<{ id: string }>(sql`
      WITH kids AS (
        SELECT s.id FROM students s WHERE s.user_id = ${ownerUserId}
        UNION
        SELECT sg.student_id FROM student_guardians sg
        JOIN guardians g ON g.id = sg.guardian_id WHERE g.user_id = ${ownerUserId}
      )
      SELECT DISTINCT u.id FROM enrollments e
      JOIN kids k ON k.id = e.student_id
      JOIN group_teachers gt ON gt.group_id = e.group_id AND gt.role = 'main'
      JOIN users u ON u.id = gt.teacher_id
      WHERE u.status = 'active' AND u.telegram_id IS NOT NULL
        AND e.start_date <= ${today} AND (e.end_date IS NULL OR e.end_date >= ${today})
        AND gt.from_date <= ${today} AND (gt.to_date IS NULL OR gt.to_date >= ${today})`);
    return rows.map((r) => r.id);
  }
}

function toCard(r: Row & { role: ChatPersonRole }): PersonCard {
  const students = r.kids ?? [];
  const about = r.role === 'guardian' ? students.map((k) => k.name).join(', ') : r.groups;
  return {
    userId: r.user_id,
    name: r.name,
    role: r.role,
    about: about || null,
    phone: r.phone,
    reachable: r.reachable,
    blocked: r.blocked,
    students,
  };
}
