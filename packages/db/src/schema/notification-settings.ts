import { NOTIFICATION_TYPES } from '@lg/contracts';
import { sql } from 'drizzle-orm';
import { boolean, check, pgTable, primaryKey, smallint, text, uuid } from 'drizzle-orm/pg-core';
import { oneOf, updatedAt } from './common.js';
import { students } from './students.js';
import { users } from './users.js';

/**
 * T-266 (C-04): ota-ona sozlamasi farzand boʻyicha — «Alining baholari kelsin, Valining kelmasin».
 * Qator yoʻq — yoqilgan (umumiy `notification_preferences` qoidasi amal qiladi).
 */
export const childNotificationPreferences = pgTable(
  'child_notification_preferences',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id')
      .notNull()
      .references(() => students.id, { onDelete: 'cascade' }),
    type: text('type', { enum: NOTIFICATION_TYPES }).notNull(),
    enabled: boolean('enabled').notNull().default(true),
    updatedAt: updatedAt(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.studentId, t.type] }),
    check('child_notification_preferences_type_check', oneOf(t.type, NOTIFICATION_TYPES)),
  ],
);

/** T-266: foydalanuvchining xabar sozlamalari. `weekly_report_day` — ISO hafta kuni (1 — dushanba … 7 — yakshanba). */
export const notificationSettings = pgTable(
  'notification_settings',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    weeklyReportDay: smallint('weekly_report_day').notNull().default(7),
    updatedAt: updatedAt(),
  },
  (t) => [
    check(
      'notification_settings_weekly_report_day_check',
      sql`${t.weeklyReportDay} BETWEEN 1 AND 7`,
    ),
  ],
);

export type ChildNotificationPreferenceRow = typeof childNotificationPreferences.$inferSelect;
