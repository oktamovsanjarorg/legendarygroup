import { Inject, Injectable } from '@nestjs/common';
import {
  CHILD_NOTIFICATION_TYPES,
  type ChildNotificationType,
  DEFAULT_WEEKLY_REPORT_DAY,
  type NotificationType,
} from '@lg/contracts';
import { childNotificationPreferences, type Database, notificationSettings } from '@lg/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { DB_TOKEN } from '../../common/db/db.tokens.js';

const CHILD_TYPES: ReadonlySet<string> = new Set(CHILD_NOTIFICATION_TYPES);

export const isChildType = (t: NotificationType): t is ChildNotificationType => CHILD_TYPES.has(t);

/**
 * T-266 (C-04): farzand boʻyicha xabar turlari va haftalik hisobot kuni. Jadvallar — notifications
 * moduliniki; farzandlar roʻyxati (scope) — students modulida.
 */
@Injectable()
export class ChildNotificationSettingsService {
  constructor(@Inject(DB_TOKEN) private readonly db: Database) {}

  /** `notify` filtri: farzand uchun oʻchirilganmi (qator yoʻq — yoqilgan). */
  async isEnabled(userId: string, studentId: string, type: NotificationType): Promise<boolean> {
    if (!isChildType(type)) return true;
    const [row] = await this.db
      .select({ enabled: childNotificationPreferences.enabled })
      .from(childNotificationPreferences)
      .where(
        and(
          eq(childNotificationPreferences.userId, userId),
          eq(childNotificationPreferences.studentId, studentId),
          eq(childNotificationPreferences.type, type),
        ),
      );
    return row?.enabled ?? true;
  }

  /** `studentId → (tur → yoqilgan)`; faqat saqlangan qatorlar. */
  async preferencesOf(
    userId: string,
    studentIds: readonly string[],
  ): Promise<Map<string, Map<string, boolean>>> {
    const out = new Map<string, Map<string, boolean>>();
    if (studentIds.length === 0) return out;
    const rows = await this.db
      .select()
      .from(childNotificationPreferences)
      .where(
        and(
          eq(childNotificationPreferences.userId, userId),
          inArray(childNotificationPreferences.studentId, [...studentIds]),
        ),
      );
    for (const r of rows) {
      const m = out.get(r.studentId) ?? new Map<string, boolean>();
      m.set(r.type, r.enabled);
      out.set(r.studentId, m);
    }
    return out;
  }

  async setPreference(
    userId: string,
    studentId: string,
    type: ChildNotificationType,
    enabled: boolean,
  ): Promise<void> {
    const t = childNotificationPreferences;
    await this.db
      .insert(t)
      .values({ userId, studentId, type, enabled })
      .onConflictDoUpdate({
        target: [t.userId, t.studentId, t.type],
        set: { enabled, updatedAt: sql`now()` },
      });
  }

  async weeklyReportDay(userId: string): Promise<number> {
    return (await this.weeklyReportDays([userId])).get(userId) ?? DEFAULT_WEEKLY_REPORT_DAY;
  }

  /** Saqlanganlar; yoʻq — standart (yakshanba). */
  async weeklyReportDays(userIds: readonly string[]): Promise<Map<string, number>> {
    if (userIds.length === 0) return new Map();
    const rows = await this.db
      .select({ userId: notificationSettings.userId, day: notificationSettings.weeklyReportDay })
      .from(notificationSettings)
      .where(inArray(notificationSettings.userId, [...userIds]));
    return new Map(rows.map((r) => [r.userId, r.day]));
  }

  async setWeeklyReportDay(userId: string, day: number): Promise<void> {
    await this.db
      .insert(notificationSettings)
      .values({ userId, weeklyReportDay: day })
      .onConflictDoUpdate({
        target: notificationSettings.userId,
        set: { weeklyReportDay: day, updatedAt: sql`now()` },
      });
  }
}
