import { z } from 'zod';
import { NOTIFICATION_STATUSES } from './notifications.js';

export const ANNOUNCEMENT_TARGET_TYPES = ['all', 'course', 'group', 'debtors'] as const;
export type AnnouncementTargetType = (typeof ANNOUNCEMENT_TARGET_TYPES)[number];

export const ANNOUNCEMENT_STATUSES = [
  'draft',
  'scheduled',
  'processing',
  'completed',
  'failed',
  'cancelled',
] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const ANNOUNCEMENT_FILE_TYPES = ['image', 'document'] as const;
export type AnnouncementFileType = (typeof ANNOUNCEMENT_FILE_TYPES)[number];

/** Kimga: ota-onalarga (standart), faqat o'quvchilarga yoki ikkalasiga. */
export const ANNOUNCEMENT_RECIPIENTS = ['guardians', 'students', 'everyone'] as const;
export type AnnouncementRecipients = (typeof ANNOUNCEMENT_RECIPIENTS)[number];

/** Telegram'ga yetmaydigan qabul qiluvchi: botni bloklagan (403). */
export const BOT_BLOCKED_REASON = 'BOT_BLOCKED';

const placeOrSubject = z.string().trim().min(2).max(60);

export const CreateAnnouncementSchema = z
  .object({
    title: z.string().trim().min(3).max(200),
    /** Telegram xabari 4096 belgi: sarlavha va belgilash uchun joy qoldiriladi. */
    body: z.string().trim().min(5).max(3500),
    targetType: z.enum(ANNOUNCEMENT_TARGET_TYPES),
    targetId: z.string().uuid().optional().nullable(),
    /** `announcement` maqsadli yuklangan fayl (rasm/PDF). */
    fileId: z.uuid().optional().nullable(),
    recipients: z.enum(ANNOUNCEMENT_RECIPIENTS).default('guardians'),
    /** Bir nechta guruh (`targetType: 'group'`, `targetId` o'rniga). */
    groupIds: z.array(z.uuid()).max(100).optional(),
    /** Filial (joy) va fan — `targetType: 'all'` ni toraytiradi. */
    place: placeOrSubject.optional().nullable(),
    subject: placeOrSubject.optional().nullable(),
    /** Rejalashtirilgan yuborish vaqti (ISO); yo'q — hozir. */
    scheduledAt: z.iso.datetime({ offset: true }).optional().nullable(),
  })
  .refine(
    (data) => {
      if (data.targetType === 'course' && !data.targetId) return false;
      if (data.targetType === 'group' && !data.targetId && !data.groupIds?.length) return false;
      return true;
    },
    {
      message: 'targetId is required when targetType is course or group',
      path: ['targetId'],
    },
  );
export type CreateAnnouncementRequest = z.infer<typeof CreateAnnouncementSchema>;

const csvUuids = z
  .string()
  .transform((v) => v.split(',').filter(Boolean))
  .pipe(z.array(z.uuid()).max(100));

export const AnnouncementPreviewQuerySchema = z.object({
  targetType: z.enum(ANNOUNCEMENT_TARGET_TYPES),
  targetId: z.string().uuid().optional(),
  recipients: z.enum(ANNOUNCEMENT_RECIPIENTS).default('guardians'),
  /** Vergul bilan ajratilgan guruh ID'lari. */
  groupIds: csvUuids.optional(),
  place: placeOrSubject.optional(),
  subject: placeOrSubject.optional(),
});
export type AnnouncementPreviewQuery = z.infer<typeof AnnouncementPreviewQuerySchema>;

export const AnnouncementPreviewResponseSchema = z.object({
  targetType: z.enum(ANNOUNCEMENT_TARGET_TYPES),
  targetId: z.string().uuid().nullable(),
  recipientCount: z.number().int().nonnegative(),
  /** Shulardan nechtasi botni bloklagan — ularga xabar bormaydi. */
  blockedCount: z.number().int().nonnegative(),
  /** Tunda (22:00–08:00) yuborilgan boʻlsa — yetib boradigan vaqt (ertalab 08:00); aks holda `null`. */
  deliverAt: z.string().nullish(),
  sampleRecipients: z.array(
    z.object({
      userId: z.string().uuid(),
      guardianName: z.string(),
      phone: z.string().nullable(),
      studentNames: z.array(z.string()),
    }),
  ),
});
export type AnnouncementPreviewResponse = z.infer<typeof AnnouncementPreviewResponseSchema>;

export const AnnouncementRecipientItemSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  recipientName: z.string(),
  recipientPhone: z.string().nullable(),
  channel: z.string(),
  status: z.enum(NOTIFICATION_STATUSES),
  sentAt: z.string().nullable(),
  failedReason: z.string().nullable(),
});
export type AnnouncementRecipientItem = z.infer<typeof AnnouncementRecipientItemSchema>;

export const AnnouncementStatsSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  status: z.enum(ANNOUNCEMENT_STATUSES),
  totalRecipients: z.number().int().nonnegative(),
  queuedCount: z.number().int().nonnegative(),
  sentCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  blockedCount: z.number().int().nonnegative(),
  scheduledAt: z.string().nullable(),
  /** Tunda (22:00–08:00) yuborilgan boʻlsa — yetib boradigan vaqt (ertalab 08:00); aks holda `null`. */
  deliverAt: z.string().nullish(),
  recipients: z.array(AnnouncementRecipientItemSchema),
});
export type AnnouncementStats = z.infer<typeof AnnouncementStatsSchema>;

export const AnnouncementItemSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  authorId: z.string().uuid(),
  authorName: z.string(),
  title: z.string(),
  body: z.string(),
  targetType: z.enum(ANNOUNCEMENT_TARGET_TYPES),
  targetId: z.string().uuid().nullable(),
  fileId: z.string().uuid().nullable(),
  fileType: z.enum(ANNOUNCEMENT_FILE_TYPES).nullable(),
  status: z.enum(ANNOUNCEMENT_STATUSES),
  totalRecipients: z.number().int().nonnegative(),
  sentCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  blockedCount: z.number().int().nonnegative(),
  sentAt: z.string().nullable(),
  scheduledAt: z.string().nullable(),
  /** Tunda (22:00–08:00) yuborilgan boʻlsa — yetib boradigan vaqt (ertalab 08:00); aks holda `null`. */
  deliverAt: z.string().nullish(),
  createdAt: z.string(),
});
export type AnnouncementItem = z.infer<typeof AnnouncementItemSchema>;

export const AnnouncementListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
  targetType: z.enum(ANNOUNCEMENT_TARGET_TYPES).optional(),
  status: z.enum(ANNOUNCEMENT_STATUSES).optional(),
});
export type AnnouncementListQuery = z.infer<typeof AnnouncementListQuerySchema>;

/** «Botni bloklaganlar» (T-523): kim, kimning ota-onasi, guruh, qachondan. */
export const BotBlockedItemSchema = z.object({
  userId: z.string().uuid(),
  kind: z.enum(['guardian', 'student']),
  name: z.string(),
  phone: z.string(),
  /** Ota-ona uchun — farzandlari; o'quvchi uchun — bo'sh. */
  studentNames: z.array(z.string()),
  /** Bog'liq o'quvchi ID'lari (kartaga o'tish uchun). */
  studentIds: z.array(z.string().uuid()),
  groups: z.array(z.string()),
  blockedAt: z.string(),
});
export type BotBlockedItem = z.infer<typeof BotBlockedItemSchema>;

export const BotBlockedListSchema = z.object({
  total: z.number().int().nonnegative(),
  items: z.array(BotBlockedItemSchema),
});
export type BotBlockedList = z.infer<typeof BotBlockedListSchema>;
