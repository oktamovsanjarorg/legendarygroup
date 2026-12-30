import { z } from 'zod';
import type { NotificationType } from './notifications.js';

/**
 * T-568 (egasi, 2026-12-29): «Kimga qanday xabar boradi» — markaz boʻyicha BITTA sozlama, xabar
 * turi × oʻquvchi / ota-ona. Shaxsiy sozlama yoʻq. Kalit yoʻq — yoqilgan: standart holat aynan
 * hozir kimga nima borayotgani, yangi tur ham jimgina oʻchib qolmaydi.
 */
export const NOTICE_AUDIENCES = ['student', 'guardian'] as const;
export type NoticeAudience = (typeof NOTICE_AUDIENCES)[number];

/** Oʻquvchining oʻziga boradigan turlar (roʻyxatda yoʻq tur — ekranda «—»). */
export const STUDENT_NOTICE_TYPES = [
  'attendance_absent',
  'online_test_opened',
  'online_test_reminder',
  'test_results_published',
  'announcement',
] as const satisfies readonly NotificationType[];

/** Ota-onaga boradigan turlar. */
export const GUARDIAN_NOTICE_TYPES = [
  'attendance_absent',
  'attendance_late',
  'grade_recorded',
  'test_results_published',
  'billing_reminder',
  'billing_payment_confirmed',
  'weekly_parent_report',
  'monthly_parent_report',
  'announcement',
] as const satisfies readonly NotificationType[];

export type NoticeType =
  (typeof STUDENT_NOTICE_TYPES)[number] | (typeof GUARDIAN_NOTICE_TYPES)[number];

/** Oʻz qatori yoʻq, boshqasi bilan birga yuradigan turlar: xato xabar tuzatilgani. */
export const NOTICE_FOLLOWS = {
  attendance_correction: 'attendance_absent',
  test_result_changed: 'test_results_published',
} as const satisfies Partial<Record<NotificationType, NoticeType>>;
export type NoticeFollower = keyof typeof NOTICE_FOLLOWS;

/** ISO hafta kuni: 1 — dushanba … 7 — yakshanba. */
export const WeekdaySchema = z.number().int().min(1).max(7);
export const DEFAULT_WEEKLY_REPORT_DAY = 7;

const StudentRules = z.partialRecord(z.enum(STUDENT_NOTICE_TYPES), z.boolean());
const GuardianRules = z.partialRecord(z.enum(GUARDIAN_NOTICE_TYPES), z.boolean());

export const NoticeSettingsSchema = z.object({
  student: StudentRules,
  guardian: GuardianRules,
  /** Haftalik hisobot kuni — hammaga bitta (FR-RPT-2). */
  weeklyReportDay: WeekdaySchema,
});
export type NoticeSettings = z.infer<typeof NoticeSettingsSchema>;

export const DEFAULT_NOTICE_SETTINGS: NoticeSettings = {
  student: {},
  guardian: {},
  weeklyReportDay: DEFAULT_WEEKLY_REPORT_DAY,
};

/** Bitta tugma — bitta kalit: ikki kishi bir vaqtda oʻzgartirsa ham biri ikkinchisini bosmaydi. */
export const UpdateNoticeSettingsSchema = NoticeSettingsSchema.partial().strict();
