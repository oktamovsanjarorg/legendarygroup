import { z } from 'zod';
import { JoinInviteToken } from './join-invites.js';

/** T-229: ism-familiya — kamida ikki soʻz (ism va familiya), hujjatdagidek. */
export const JoinFullName = z
  .string()
  .trim()
  .min(3)
  .max(80)
  .refine((s) => s.split(/\s+/).length >= 2, 'NAME_NEEDS_SURNAME');

export const BotJoinRequest = z.object({
  telegramId: z.coerce.bigint().positive(),
  username: z.string().max(64).optional(),
  fullName: JoinFullName,
  phone: z.string().min(7).max(20),
  /** `false` — raqam qoʻlda yozilgan (Q-130). */
  phoneVerified: z.boolean(),
  /** T-558: `/start st_…` yoki `g_…` havolasi bilan kelgan. */
  inviteToken: JoinInviteToken.optional(),
});
export type BotJoinRequest = z.output<typeof BotJoinRequest>;

export const BotJoinResult = z.object({
  /**
   * `linked` — Telegram tasdiqlagan raqam oʻquvchiga mos keldi, darhol ulandi;
   * `pending` — ustoz/admin kartada hal qiladi; `in_use` — oʻquvchi boshqa Telegram'da;
   * `guardian_linked` — T-231: raqam farzand(lar)ga yozilgan, ism ularniki emas — ota-ona.
   */
  result: z.enum(['linked', 'already_linked', 'pending', 'in_use', 'guardian_linked']),
  fullName: z.string().optional(),
  /** `guardian_linked`: ulangan farzandlar. */
  children: z.array(z.string()).optional(),
});
export type BotJoinResult = z.infer<typeof BotJoinResult>;

/** Ustoz kartadagi tugmani bosdi: `data` — callback (`jr:l|g|x:…`). */
export const BotJoinDecideRequest = z.object({
  telegramId: z.coerce.bigint().positive(),
  data: z.string().min(3).max(64),
});
export type BotJoinDecideRequest = z.output<typeof BotJoinDecideRequest>;

export const BotJoinDecideResult = z.object({
  /** Qisqa javob (callback toast). */
  toast: z.string(),
  /** Hal qilindi — karta tugmalari olib tashlanadi, ostiga `result` yoziladi. */
  result: z.string().optional(),
});
export type BotJoinDecideResult = z.infer<typeof BotJoinDecideResult>;

/** Oʻquvchi botda «Ota-onangizni ulang» bosdi (T-222 havolasi, oʻzi uchun). */
export const BotSelfInviteRequest = z.object({ telegramId: z.coerce.bigint().positive() });
export const BotSelfInviteResult = z.object({
  result: z.enum(['ok', 'not_student']),
  url: z.string().optional(),
});
export type BotSelfInviteResult = z.infer<typeof BotSelfInviteResult>;

export const JoinSuggestion = z.object({
  studentId: z.string(),
  fullName: z.string(),
  groupId: z.string().nullable(),
  groupName: z.string().nullable(),
  /** Raqam aynan mos (aks holda — ism oʻxshash). */
  byPhone: z.boolean(),
  /**
   * 47-band: kuchli moslik — raqam mos yoki ism juda oʻxshash (≥ 0.6). Shunda «yangi oʻquvchi»
   * faqat `confirmNew` bilan (aka-uka familiyasi ~0.4–0.5 — kuchli emas, bloklanmaydi).
   */
  strong: z.boolean().optional(),
  /** T-558: aynan shu oʻquvchining havolasi bilan kelgan. */
  invited: z.boolean().optional(),
});

export const StudentJoinRequestItem = z.object({
  id: z.string(),
  fullName: z.string(),
  phone: z.string(),
  phoneVerified: z.boolean(),
  username: z.string().nullable(),
  createdAt: z.string(),
  suggestions: z.array(JoinSuggestion),
  /** T-558: shu guruhning havolasi (QR) bilan kelgan — qoʻshish bir bosishda. */
  invitedGroup: z.object({ id: z.string(), name: z.string() }).nullable().optional(),
});
export type StudentJoinRequestItem = z.infer<typeof StudentJoinRequestItem>;
export type JoinSuggestion = z.infer<typeof JoinSuggestion>;

export const JoinDecision = z.discriminatedUnion('action', [
  z.object({ action: z.literal('link'), studentId: z.string().uuid() }),
  z.object({
    action: z.literal('group'),
    groupId: z.string().uuid(),
    /** 47-band: bazada kuchli moslik boʻlsa ham — «bu boshqa bola» deb tasdiqlandi. */
    confirmNew: z.boolean().optional(),
    /** T-532 (BR-3): shu oy to'liq — faqat Direktor/Admin; bot kartasi yubormaydi. */
    firstMonthFull: z.boolean().optional(),
  }),
  z.object({ action: z.literal('reject') }),
]);
export type JoinDecision = z.infer<typeof JoinDecision>;

/**
 * T-229 (Mini App C-03): havolasiz kelgan — oʻquvchi. `contact` — Telegram imzolagan kontakt
 * (raqam tasdiqlangan); `phone` — qoʻlda yozilgan (tasdiqlanmagan, faqat ustoz kartasi).
 */
export const TelegramJoinRequest = z
  .object({
    initData: z.string().min(10).max(4096),
    fullName: JoinFullName,
    contact: z.string().min(10).max(4096).optional(),
    phone: z.string().min(7).max(20).optional(),
  })
  .refine((v) => (v.contact === undefined) !== (v.phone === undefined), {
    message: 'contact yoki phone — bittasi',
  });
export type TelegramJoinRequest = z.input<typeof TelegramJoinRequest>;
