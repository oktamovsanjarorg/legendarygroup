import { z } from 'zod';

export const NOTIFICATION_TYPES = [
  'attendance_absent',
  'attendance_late',
  'attendance_correction',
  'billing_invoice_created',
  'billing_payment_confirmed',
  'billing_reminder',
  'grade_recorded',
  'test_results_published',
  'weekly_parent_report',
  'monthly_parent_report',
  'announcement',
  // T-119: tasdiqlash so'rovi natijasi so'rovchi xodimga.
  'approval_decided',
  // T-135: bogʻlanish soʻrovi tasdiqlandi — ota-onaga.
  'link_approved',
  // T-138: murojaatga javob — ota-onaga (eʼlonni oʻchirgan boʻlsa ham keladi).
  'ticket_reply',
  // Q-99: xodimga yangi ish (murojaat, bogʻlanish soʻrovi) — panel oʻrniga bot xabari.
  'staff_task',
  // T-158: xodim soʻragan hisobot fayli.
  'report_file',
  // T-229: oʻquvchini ustoz qabul qildi — oʻquvchiga («Ota-onangizni ulang» tugmasi bilan).
  'student_accepted',
  // ADR 0012: ota-ona/oʻquvchi yozdi — xodimga karta (Reply — javob).
  'chat_message',
  // ADR 0012: markaz javobi — ota-ona/oʻquvchiga.
  'chat_reply',
  // T-276 (F9): onlayn test ochildi — guruh oʻquvchilariga.
  'online_test_opened',
  // T-276 (F9): muddat tugashiga 1 soat qoldi, hali topshirmagan oʻquvchiga.
  'online_test_reminder',
  // T-277 (BR-46): kalit tuzatilib natija oʻzgardi — oʻquvchi va ota-onaga.
  'test_result_changed',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const MANDATORY_NOTIFICATION_TYPES = [
  'attendance_absent',
  'attendance_correction',
  'billing_invoice_created',
  'billing_payment_confirmed',
  'approval_decided',
  'link_approved',
  'ticket_reply',
  'report_file',
  'student_accepted',
  // ADR 0012: markaz javobi — ota-ona/oʻquvchiga.
  'chat_reply',
] as const;
export type MandatoryNotificationType = (typeof MANDATORY_NOTIFICATION_TYPES)[number];

/** Faqat xodimga tegishli turlar — ota-ona sozlamalarida koʻrsatilmaydi. */
export const STAFF_NOTIFICATION_TYPES = [
  'approval_decided',
  'staff_task',
  'report_file',
  'chat_message',
] as const satisfies readonly NotificationType[];

/**
 * T-265: oʻquvchiga boradigan turlar — oʻquvchi sozlamalarida faqat shular koʻrsatiladi
 * (toʻlov va hisobotlar ota-onaga boradi). BR-31a: «kelmadingiz, nega?» oʻquvchining oʻziga ham.
 */
export const STUDENT_NOTIFICATION_TYPES = [
  'attendance_absent',
  'attendance_correction',
  'online_test_opened',
  'online_test_reminder',
  'test_results_published',
  'test_result_changed',
  'announcement',
  'chat_reply',
  'student_accepted',
] as const satisfies readonly NotificationType[];

export const NOTIFICATION_STATUSES = ['queued', 'sent', 'failed', 'blocked'] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export const NOTIFICATION_CHANNELS = ['telegram', 'sms', 'push'] as const;

/**
 * T-314: Telegram'i yo'q foydalanuvchiga SMS bilan boradigan turlar (LEGENDARY_CORE_PLAN §3, 1-bosqich).
 * Qolganlari (hisobot, e'lon, chat, xodim xabarlari) — faqat Telegram.
 */
export const SMS_NOTIFICATION_TYPES = [
  'attendance_absent',
  'test_results_published',
  'billing_reminder',
] as const satisfies readonly NotificationType[];
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

// Preferences
export const NotificationPreferenceSchema = z.object({
  type: z.enum(NOTIFICATION_TYPES),
  enabled: z.boolean(),
  isMandatory: z.boolean(),
  titleUz: z.string(),
});
export type NotificationPreference = z.infer<typeof NotificationPreferenceSchema>;

export const UpdateNotificationPreferencesRequestSchema = z.object({
  preferences: z.partialRecord(z.enum(NOTIFICATION_TYPES), z.boolean()),
});
export type UpdateNotificationPreferencesRequest = z.infer<
  typeof UpdateNotificationPreferencesRequestSchema
>;

// Notification Item
export const NotificationItemSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  userId: z.string().uuid(),
  type: z.enum(NOTIFICATION_TYPES),
  channel: z.enum(NOTIFICATION_CHANNELS),
  recipient: z.string(),
  title: z.string().nullable(),
  body: z.string(),
  status: z.enum(NOTIFICATION_STATUSES),
  attempts: z.number().int().nonnegative(),
  failedReason: z.string().nullable(),
  sentAt: z.string().nullable(),
  createdAt: z.string(),
});
export type NotificationItem = z.infer<typeof NotificationItemSchema>;

// Undelivered
export const UndeliveredNotificationItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  userName: z.string(),
  recipient: z.string(),
  /** Qo'ng'iroq uchun (`recipient` — Telegram ID bo'lishi mumkin). */
  phone: z.string().nullable(),
  /** Telegram bog'langan: qayta yuborish mumkin. */
  retryable: z.boolean(),
  body: z.string(),
  type: z.enum(NOTIFICATION_TYPES),
  status: z.enum(['failed', 'blocked']),
  failedReason: z.string().nullable(),
  attempts: z.number().int().nonnegative(),
  createdAt: z.string(),
});
export type UndeliveredNotificationItem = z.infer<typeof UndeliveredNotificationItemSchema>;

export const ListUndeliveredQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  status: z.enum(['failed', 'blocked']).optional(),
});
export type ListUndeliveredQuery = z.infer<typeof ListUndeliveredQuerySchema>;
