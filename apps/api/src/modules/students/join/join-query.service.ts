import { Inject, Injectable } from '@nestjs/common';
import type { JoinSuggestion } from '@lg/contracts';
import { type Database, joinInvites, type Transaction, users } from '@lg/db';
import type { Clock } from '@lg/domain';
import { normalizeUz } from '@lg/i18n';
import { eq, sql } from 'drizzle-orm';
import { CLOCK_TOKEN } from '../../../common/clock/clock.tokens.js';
import { DB_TOKEN } from '../../../common/db/db.tokens.js';
import { GroupsQueryService } from '../../org/index.js';
import { StaffDirectoryService } from '../../rbac/index.js';

export interface JoinGroup {
  id: string;
  name: string;
}

/** Kartani oladigan xodim: Director/Admin — hamma tugma; ustoz — faqat oʻz guruhlari. */
export interface JoinRecipient {
  userId: string;
  manager: boolean;
  groups: JoinGroup[];
}

/** Qaror qiluvchi xodim: Director/Admin — hammasi; ustoz — oʻz guruhlari doirasida. */
export interface JoinActor {
  userId: string;
  role: 'director' | 'admin' | 'teacher';
}

/** Kutilmagan holat: qaror bajarilmadi (xabar — foydalanuvchiga). */
export class JoinRefused extends Error {}

/** Karta allaqachon hal qilingan: xabar tugmalari ham yopiladi (bot kartani tahrirlaydi). */
export class JoinAlreadyDone extends JoinRefused {}

/** 47-band: shundan yuqori — «kuchli» moslik (prod: aynan bir xil ism 1.00, aka-uka ~0.4–0.5). */
export const STRONG_SIMILARITY = 0.6;

/** Ustoz kartasida koʻp guruh tugmasi chat ekranini toʻldirmasin. */
const MAX_GROUP_BUTTONS = 6;

/** Havolasi bilan kelingan guruh birinchi tugma boʻladi (bir bosishda qoʻshish). */
function invitedFirst(all: readonly JoinGroup[], invited: JoinGroup | null): JoinGroup[] {
  const mine = invited && all.find((g) => g.id === invited.id);
  const rest = all.filter((g) => g.id !== mine?.id);
  return mine ? [mine, ...rest] : rest;
}

/**
 * T-229: soʻrov uchun oʻxshash oʻquvchilar (raqam aynan yoki ism oʻxshash — `pg_trgm`) va kartani
 * oluvchi xodimlar. Faqat oʻqish.
 */
@Injectable()
export class JoinQueryService {
  constructor(
    @Inject(DB_TOKEN) private readonly db: Database,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(GroupsQueryService) private readonly groups: GroupsQueryService,
  ) {}

  /** Xodimning ismi — karta ostidagi «kim bajardi» qatori uchun. */
  async userName(userId: string): Promise<string> {
    const [u] = await this.db.select({ n: users.fullName }).from(users).where(eq(users.id, userId));
    return u?.n ?? '—';
  }

  /** Telegram'ga hali ulanmagan faol oʻquvchilardan 3 ta eng oʻxshashi. */
  async suggestions(
    fullName: string,
    phone: string,
    db: Database | Transaction = this.db,
    /** T-558: havolasi bilan kelgan oʻquvchi — ismi oʻxshamasa ham birinchi. */
    invitedId: string | null = null,
  ): Promise<JoinSuggestion[]> {
    const name = normalizeUz(fullName);
    const today = this.clock.today();
    const rows = await db.execute<{
      id: string;
      full_name: string;
      group_id: string | null;
      group_name: string | null;
      by_phone: boolean;
      sim: number;
    }>(sql`
      SELECT s.id, s.full_name, (s.phone = ${phone}) AS by_phone,
        similarity(s.search_name, ${name}) AS sim,
        cur.group_id, cur.group_name
      FROM students s
      LEFT JOIN LATERAL (
        SELECT g.id AS group_id, g.name AS group_name FROM enrollments e
        JOIN groups g ON g.id = e.group_id
        WHERE e.student_id = s.id AND e.start_date <= ${today}
          AND (e.end_date IS NULL OR e.end_date >= ${today})
        ORDER BY e.start_date DESC LIMIT 1) cur ON true
      WHERE s.archived_at IS NULL AND s.user_id IS NULL
        AND (s.id = ${invitedId} OR s.phone = ${phone} OR similarity(s.search_name, ${name}) > 0.35)
      ORDER BY (s.id IS NOT DISTINCT FROM ${invitedId}) DESC, (s.phone = ${phone}) DESC, similarity(s.search_name, ${name}) DESC
      LIMIT 3
    `);
    return rows.map((r) => ({
      studentId: r.id,
      fullName: r.full_name,
      groupId: r.group_id,
      groupName: r.group_name,
      byPhone: r.by_phone,
      strong: r.id === invitedId || r.by_phone || Number(r.sim) >= STRONG_SIMILARITY,
      ...(r.id === invitedId ? { invited: true } : {}),
    }));
  }

  /** Soʻrov kartasi uchun hammasi: havolasi boʻlsa — oʻsha oʻquvchi yoki guruh birinchi (T-558). */
  async cardFor(req: {
    fullName: string;
    phone: string;
    inviteId: string | null;
  }): Promise<{ suggestions: JoinSuggestion[]; invitedGroup: JoinGroup | null }> {
    const target = req.inviteId ? await this.inviteTarget(req.inviteId) : null;
    return {
      suggestions: await this.suggestions(
        req.fullName,
        req.phone,
        this.db,
        target?.studentId ?? null,
      ),
      invitedGroup: target?.group ?? null,
    };
  }

  private async inviteTarget(id: string) {
    const [i] = await this.db.select().from(joinInvites).where(eq(joinInvites.id, id));
    if (!i) return null;
    const group = i.groupId ? await this.groups.info(this.db, i.groupId) : null;
    const open = group && group.status !== 'finished';
    return { studentId: i.studentId, group: open ? { id: group.id, name: group.name } : null };
  }

  /**
   * 47-band («Jasmina»): bazada shu oʻquvchi aniq bor boʻlsa, yangi yozuv faqat ilovada «bu boshqa
   * bola» tasdigʻi bilan — botdagi eski kartadagi guruh tugmasi dublikat yaratmaydi.
   */
  async refuseStrongMatch(fullName: string, phone: string, tx: Transaction): Promise<void> {
    const strong = (await this.suggestions(fullName, phone, tx)).filter((s) => s.strong);
    if (strong.length === 0) return;
    const names = strong.map((s) => s.fullName).join(', ');
    throw new JoinRefused(
      `⚠️ Bazada bor: ${names}. Oʻsha bola — «Bogʻlash». Boshqa bola — ilovada «Yangi oʻquvchilar»dan qoʻshing.`,
    );
  }

  /**
   * Kartani kim oladi: Director/Admin (botga ulangan) va ustozlar — oʻxshash oʻquvchi boʻlsa
   * uning guruhi ustozlari, boʻlmasa guruhi bor barcha ustozlar.
   */
  async recipients(
    suggested: readonly string[],
    invited: JoinGroup | null = null,
  ): Promise<JoinRecipient[]> {
    const managers = await this.staff.linkedManagerIds(['admin', 'director']);
    const allGroups = await this.currentGroups();
    const out = new Map<string, JoinRecipient>(
      managers.map((id) => [
        id,
        {
          userId: id,
          manager: true,
          groups: invitedFirst(allGroups, invited).slice(0, MAX_GROUP_BUTTONS),
        },
      ]),
    );
    for (const t of await this.teachers(suggested, invited)) {
      if (out.has(t.userId)) continue;
      out.set(t.userId, { ...t, groups: invitedFirst(t.groups, invited), manager: false });
    }
    return [...out.values()];
  }

  /** Ustozning bugungi guruhlari (qaror tekshiruvi uchun). */
  async teacherGroupIds(teacherId: string, tx: Transaction): Promise<string[]> {
    const today = this.clock.today();
    const rows = await tx.execute<{ id: string }>(sql`
      SELECT gt.group_id AS id FROM group_teachers gt
      WHERE gt.teacher_id = ${teacherId} AND gt.from_date <= ${today}
        AND (gt.to_date IS NULL OR gt.to_date >= ${today})`);
    return rows.map((r) => r.id);
  }

  /** Oʻquvchi bugun shu guruhlardan birida oʻqiydimi. */
  async enrolledIn(tx: Transaction, studentId: string, groupIds: string[]): Promise<boolean> {
    if (groupIds.length === 0) return false;
    const today = this.clock.today();
    const rows = await tx.execute<{ n: number }>(sql`
      SELECT 1 AS n FROM enrollments e
      WHERE e.student_id = ${studentId} AND e.start_date <= ${today}
        AND (e.end_date IS NULL OR e.end_date >= ${today})
        AND e.group_id IN (${sql.join(
          groupIds.map((g) => sql`${g}`),
          sql`, `,
        )})
      LIMIT 1`);
    return rows.length > 0;
  }

  private async currentGroups(): Promise<{ id: string; name: string }[]> {
    return this.db.execute<{ id: string; name: string }>(sql`
      SELECT g.id, g.name FROM groups g
      WHERE g.status NOT IN ('finished', 'paused') ORDER BY g.name`);
  }

  private async teachers(suggested: readonly string[], invited: JoinGroup | null) {
    const today = this.clock.today();
    const onlyFor = invited
      ? sql`AND gt.teacher_id IN (SELECT x.teacher_id FROM group_teachers x
          WHERE x.group_id = ${invited.id} AND x.from_date <= ${today}
            AND (x.to_date IS NULL OR x.to_date >= ${today}))`
      : suggested.length
        ? sql`AND g.id IN (SELECT e.group_id FROM enrollments e
          WHERE e.student_id IN (${sql.join(
            suggested.map((s) => sql`${s}`),
            sql`, `,
          )})
            AND e.start_date <= ${today} AND (e.end_date IS NULL OR e.end_date >= ${today}))`
        : sql``;
    const rows = await this.db.execute<{
      user_id: string;
      group_id: string;
      group_name: string;
    }>(sql`
      SELECT u.id AS user_id, g.id AS group_id, g.name AS group_name
      FROM group_teachers gt
      JOIN users u ON u.id = gt.teacher_id
      JOIN groups g ON g.id = gt.group_id
      WHERE u.status = 'active' AND u.telegram_id IS NOT NULL
        AND gt.from_date <= ${today} AND (gt.to_date IS NULL OR gt.to_date >= ${today})
        AND g.status NOT IN ('finished', 'paused') ${onlyFor}
      ORDER BY g.name`);
    const by = new Map<string, { userId: string; groups: { id: string; name: string }[] }>();
    for (const r of rows) {
      const t = by.get(r.user_id) ?? { userId: r.user_id, groups: [] };
      t.groups.push({ id: r.group_id, name: r.group_name });
      by.set(r.user_id, t);
    }
    return [...by.values()];
  }
}
