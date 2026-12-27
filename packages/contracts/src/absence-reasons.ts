import { z } from 'zod';
import { GUARDIAN_RELATIONS } from './students.js';

/** BR-31a: «Nega kelmadi?» javobi — bot tugmalari: Kasal · Oilaviy sabab · Boshqa (oʻz soʻzi bilan). */
export const ABSENCE_REASON_KINDS = ['sick', 'family', 'other'] as const;
export type AbsenceReasonKind = (typeof ABSENCE_REASON_KINDS)[number];

/** Kim aytdi: oʻquvchining oʻzi yoki ota-onasi (qarindoshligi bilan). */
export const ABSENCE_REASON_BY = ['student', ...GUARDIAN_RELATIONS] as const;
export type AbsenceReasonBy = (typeof ABSENCE_REASON_BY)[number];

export const ABSENCE_REASON_TEXT_MAX = 300;

export const AbsenceReasonSchema = z.object({
  kind: z.enum(ABSENCE_REASON_KINDS),
  /** Faqat `other` — aytganining oʻz soʻzi. */
  text: z.string().nullable(),
  by: z.enum(ABSENCE_REASON_BY),
});
export type AbsenceReason = z.infer<typeof AbsenceReasonSchema>;

const YmdSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const TelegramId = z.coerce.bigint().positive();

/** `other` boʻlsa matn shart, qolganlarida matn eʼtiborga olinmaydi. */
const withText = <T extends { kind: AbsenceReasonKind; text?: string | null | undefined }>(v: T) =>
  v.kind !== 'other' || Boolean(v.text);
const TEXT_REQUIRED = { message: 'ABSENCE_REASON_TEXT_REQUIRED', path: ['text'] };

/** Bot → API: xabar ostidagi tugma yoki «Boshqa»dan keyingi matn. */
export const BotAbsenceAnswerRequest = z
  .object({
    telegramId: TelegramId,
    askId: z.uuid(),
    kind: z.enum(ABSENCE_REASON_KINDS),
    text: z.string().trim().min(1).max(ABSENCE_REASON_TEXT_MAX).nullish(),
  })
  .refine(withText, TEXT_REQUIRED);
export type BotAbsenceAnswerRequest = z.output<typeof BotAbsenceAnswerRequest>;

export const BotAbsenceAnswerResult = z.object({
  /** `closed` — davomat allaqachon tuzatilgan; `gone` — soʻrov yoʻq yoki boshqa oilaniki. */
  status: z.enum(['saved', 'closed', 'gone']),
});
export type BotAbsenceAnswerResult = z.infer<typeof BotAbsenceAnswerResult>;

/** Bot «Darsga kelolmayman»: kim uchun va qaysi kunlar (yaqin darslar). */
export const BotAbsenceOptionsRequest = z.object({ telegramId: TelegramId });
export type BotAbsenceOptionsRequest = z.output<typeof BotAbsenceOptionsRequest>;

export const AbsenceDaySchema = z.object({
  date: YmdSchema,
  lessons: z.array(z.object({ startTime: z.string(), groupName: z.string() })),
  /** Shu kunga oldin aytilgan sabab. */
  reason: z.string().nullable(),
});
export type AbsenceDay = z.infer<typeof AbsenceDaySchema>;

export const BotAbsenceOptionsResult = z.object({
  students: z.array(
    z.object({
      id: z.uuid(),
      fullName: z.string(),
      /** Oʻquvchining oʻzi soʻrayapti (ota-ona emas). */
      self: z.boolean(),
      days: z.array(AbsenceDaySchema),
    }),
  ),
});
export type BotAbsenceOptionsResult = z.infer<typeof BotAbsenceOptionsResult>;

export const BotAbsenceNoticeRequest = z
  .object({
    telegramId: TelegramId,
    studentId: z.uuid(),
    date: YmdSchema,
    kind: z.enum(ABSENCE_REASON_KINDS),
    text: z.string().trim().min(1).max(ABSENCE_REASON_TEXT_MAX).nullish(),
  })
  .refine(withText, TEXT_REQUIRED);
export type BotAbsenceNoticeRequest = z.output<typeof BotAbsenceNoticeRequest>;

export const BotAbsenceNoticeResult = z.object({
  /** `late` — dars boshlangan yoki kun oʻtgan; `gone` — oʻquvchi bu odamga tegishli emas. */
  status: z.enum(['saved', 'late', 'gone']),
});
export type BotAbsenceNoticeResult = z.infer<typeof BotAbsenceNoticeResult>;

/** Mini App: oʻquvchining yaqin dars kunlari (kelolmayman — sana tanlash). */
export const AbsenceDaysQuery = z.object({ studentId: z.uuid() });
export type AbsenceDaysQuery = z.infer<typeof AbsenceDaysQuery>;
