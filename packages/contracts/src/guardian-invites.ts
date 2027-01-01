import { z } from 'zod';

/** T-222: ota-ona taklif havolasi 7 kun amal qiladi, bir martalik. */
export const GUARDIAN_INVITE_TTL_DAYS = 7;
/**
 * T-638: chop etilgan shaxsiy karta (ota-ona, oʻquvchi) 60 kun ishlaydi — qogʻoz oʻquvchi bilan uyga
 * boradi, 7 kunda ulgurilmaydi. Bir martalikligicha; oxirgi kuni kartaning oʻzida yozilgan.
 */
export const INVITE_CARD_TTL_DAYS = 60;
/** `/start gi_<token>` — Telegram start parametri (≤ 64 belgi, `[A-Za-z0-9_-]`). */
export const GUARDIAN_INVITE_START_PREFIX = 'gi_';
export const GuardianInviteToken = z.string().regex(/^[A-Za-z0-9_-]{32}$/);

export const GuardianInviteResult = z.object({
  url: z.string().url(),
  expiresAt: z.string(),
});

export const BotGuardianInvitePeekRequest = z.object({ token: GuardianInviteToken });
export const BotGuardianInvitePeekResult = z.object({
  result: z.enum(['valid', 'invalid']),
  studentName: z.string().optional(),
});

export const BotGuardianInviteAcceptRequest = z.object({
  token: GuardianInviteToken,
  telegramId: z.coerce.bigint().positive(),
  phone: z.string().min(7).max(20),
  fullName: z.string().min(1).max(200),
  username: z.string().max(64).optional(),
  /**
   * T-223: `false` — raqam qoʻlda yozilgan (Telegram tasdiqlamagan). Unda faqat yangi raqam yoki
   * shu farzandning hali ulanmagan ota-onasi raqami qabul qilinadi.
   */
  phoneVerified: z.boolean().default(true),
});

export const GUARDIAN_INVITE_ACCEPT_RESULTS = [
  'linked',
  /** Bu ota-ona shu farzandga allaqachon bogʻlangan — havola sarflanmaydi. */
  'already_linked',
  /** Havola yoʻq, ishlatilgan yoki muddati oʻtgan. */
  'invalid',
  /** Oʻquvchining oʻz raqami — oʻzini ota-ona qilib boʻlmaydi. */
  'own_phone',
  /** Raqam/Telegram boshqa akkauntga (xodim) bogʻlangan — Q-98. */
  'conflict',
  /** T-223: yozilgan raqam bazada boshqa odamga tegishli — Telegram raqamini ulashish kerak. */
  'phone_taken',
] as const;

export const BotGuardianInviteAcceptResult = z.object({
  result: z.enum(GUARDIAN_INVITE_ACCEPT_RESULTS),
  studentName: z.string().optional(),
});

export type GuardianInviteResult = z.infer<typeof GuardianInviteResult>;
export type BotGuardianInvitePeekRequest = z.infer<typeof BotGuardianInvitePeekRequest>;
export type BotGuardianInvitePeekResult = z.infer<typeof BotGuardianInvitePeekResult>;
export type BotGuardianInviteAcceptRequest = z.output<typeof BotGuardianInviteAcceptRequest>;
export type BotGuardianInviteAcceptResult = z.infer<typeof BotGuardianInviteAcceptResult>;

/**
 * F-01 (Q-9 a): ota-onasi botda yoʻq oʻquvchilar — umumiy son va guruhlar boʻyicha.
 * `withoutParent` — har oʻquvchi bir marta (bir necha guruhda boʻlsa ham).
 */
export const GuardianCoverageGroup = z.object({
  groupId: z.string(),
  name: z.string(),
  /** Ota-onasi ham, oʻzi ham botda yoʻq. */
  offBot: z.number().int(),
});
export const GuardianCoverage = z.object({
  total: z.number().int(),
  withoutParent: z.number().int(),
  /** Oʻzi botda yoʻq oʻquvchisi bor guruhlar — QR shular uchun. */
  groups: z.array(GuardianCoverageGroup),
  /** Ota-onasi botda yoʻqlar. */
  students: z.array(
    z.object({ studentId: z.string(), fullName: z.string(), groups: z.array(z.string()) }),
  ),
});
/** Guruh QR sahifasi: kim botga kirgan (oxirgi kirgan birinchi), kimning ota-onasi ulangan. */
export const ParentConnectStudent = z.object({
  studentId: z.string(),
  fullName: z.string(),
  onBot: z.boolean(),
  parentOnBot: z.boolean(),
});
export type ParentConnectStudent = z.infer<typeof ParentConnectStudent>;
export type GuardianCoverage = z.infer<typeof GuardianCoverage>;
