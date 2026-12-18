import { z } from 'zod';
import type { NotificationType } from './notifications.js';

/**
 * T-266 (C-04): ota-ona farzand boʻyicha oʻchira oladigan xabarlar. Majburiylari (kelmadi, hisob,
 * toʻlov qabul qilindi, markaz javobi) bu yerda yoʻq — ular har doim keladi (FR-RPT-4).
 */
export const CHILD_NOTIFICATION_TYPES = [
  'attendance_late',
  'test_results_published',
  'test_result_changed',
  'grade_recorded',
  'billing_reminder',
  'weekly_parent_report',
  'monthly_parent_report',
] as const satisfies readonly NotificationType[];
export type ChildNotificationType = (typeof CHILD_NOTIFICATION_TYPES)[number];

/** ISO hafta kuni: 1 — dushanba … 7 — yakshanba (standart — yakshanba, FR-RPT-2). */
export const WeekdaySchema = z.number().int().min(1).max(7);
export const DEFAULT_WEEKLY_REPORT_DAY = 7;

export const ChildNotificationSettingsSchema = z.object({
  weeklyReportDay: WeekdaySchema,
  children: z.array(
    z.object({
      studentId: z.string().uuid(),
      studentName: z.string(),
      preferences: z.array(
        z.object({
          type: z.enum(CHILD_NOTIFICATION_TYPES),
          enabled: z.boolean(),
          titleUz: z.string(),
        }),
      ),
    }),
  ),
});
export type ChildNotificationSettings = z.infer<typeof ChildNotificationSettingsSchema>;

export const UpdateChildNotificationSettingsRequestSchema = z
  .object({
    weeklyReportDay: WeekdaySchema.optional(),
    children: z
      .array(
        z.object({
          studentId: z.string().uuid(),
          preferences: z.partialRecord(z.enum(CHILD_NOTIFICATION_TYPES), z.boolean()),
        }),
      )
      .max(20)
      .optional(),
  })
  .strict();
export type UpdateChildNotificationSettingsRequest = z.infer<
  typeof UpdateChildNotificationSettingsRequestSchema
>;
