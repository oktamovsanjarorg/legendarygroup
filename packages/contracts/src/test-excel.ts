import { z } from 'zod';
import { ONLINE_TEST_LIMITS } from './online-tests.js';
import type { ImportPreviewResponse } from './tests.js';

/**
 * T-586: Exceldan kelgan qogʻoz test natijalari. `scores` — faqat umumiy ball; `marks` — har savol toʻgʻri/notoʻgʻri;
 * `answers` — har savolga variant harfi (kalit faylda, boshqa testda yoki xodimdan).
 */
export const EXCEL_IMPORT_KINDS = ['scores', 'marks', 'answers'] as const;
export type ExcelImportKind = (typeof EXCEL_IMPORT_KINDS)[number];

export const EXCEL_IMPORT_STATUSES = ['pending', 'saved', 'cancelled'] as const;
export type ExcelImportStatus = (typeof EXCEL_IMPORT_STATUSES)[number];

/** 5 MB: katta fayl test natijasi emas. */
export const EXCEL_IMPORT_MAX_BYTES = 5 * 1024 * 1024;

export const EXCEL_IMPORT_NOTES = [
  /** Variantlarda savollar tartibi bir xilmi — aniqlab boʻlmadi: Rasch va qiyin savollar taxminiy. */
  'VARIANTS_UNKNOWN',
  /** Variantlarning kaliti faylda yoʻq — faqat umumiy ball olindi. */
  'VARIANT_KEYS',
  /** Fayldagi «Jami» savollar yigʻindisiga teng emas — savollardan hisoblandi. */
  'TOTAL_MISMATCH',
  /** Eng yuqori ball faylda yozilmagan — taxmin qilindi. */
  'MAX_GUESSED',
  /** Shu guruh, sana va nomli test bor — natijalari yangilanadi. */
  'UPDATES_TEST',
  /** Shu fayl avval saqlangan: faqat yetishmagan oʻquvchilar oʻsha testga qoʻshiladi. */
  'ADDS_TO_TEST',
] as const;
export type ExcelImportNote = (typeof EXCEL_IMPORT_NOTES)[number];

export interface ExcelImportView {
  id: string;
  status: ExcelImportStatus;
  kind: ExcelImportKind;
  fileName: string;
  /** Fayldan oʻqilgan oʻquvchi qatorlari. */
  rowCount: number;
  title: string;
  date: string;
  questionCount: number | null;
  maxScore: number;
  /** Natija tushadigan guruhlar, koʻpidan boshlab; `count` — shu guruhga yoziladigan aniq qatorlar. */
  groups: { id: string; name: string; count: number }[];
  /** Ismsiz faylda guruh soʻraladi: uchraydigan guruhlar, koʻpidan boshlab. */
  groupOptions: { id: string; name: string; count: number }[];
  /** Saqlashdan oldin xodim nimani aytishi kerak: qaysi guruh; kalit; `students` — hech kim topilmadi. */
  needs: 'students' | 'group' | 'key' | null;
  /** `needs: 'key'`: savollar soni mos, kaliti bor testlar. */
  keyTests: { id: string; title: string; date: string }[];
  notes: ExcelImportNote[];
  /** Topilgan oʻquvchilar boʻyicha, foiz. */
  average: number | null;
  best: number | null;
  /** Saqlangach — hali yozilmagan qatorlar. */
  preview: ImportPreviewResponse;
  /** Saqlangan test. */
  testId: string | null;
  /** Shu fayl avval saqlangan: yangi test ochilmaydi. */
  duplicateOf: { testId: string; title: string } | null;
}

export const UpdateExcelImportRequest = z
  .object({
    groupIds: z.array(z.string().uuid()).min(1).max(ONLINE_TEST_LIMITS.maxTargetGroups),
    title: z.string().trim().min(1).max(120),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/u),
    maxScore: z.number().int().min(1).max(1000),
    /** `abcd…` yoki `1a 2b …`. */
    key: z.string().trim().min(1).max(2000),
    /** Kaliti shu testdan olinadi. */
    keyTestId: z.string().uuid(),
  })
  .partial()
  .strict();
export type UpdateExcelImportRequest = z.infer<typeof UpdateExcelImportRequest>;

/**
 * `accept` — «Shu bolami?» dagi qatorlar (`rowNumber`); `picks` — bir xil ismlidan tanlangani; `reject` — oʻzi
 * topilgan, lekin «bu bola emas» deyilgan qatorlar.
 */
export const ConfirmExcelImportRequest = z
  .object({
    accept: z.array(z.number().int()).max(5000).default([]),
    reject: z.array(z.number().int()).max(5000).default([]),
    picks: z
      .array(z.object({ rowNumber: z.number().int(), studentId: z.string().uuid() }).strict())
      .max(5000)
      .default([]),
  })
  .strict();
export type ConfirmExcelImportRequest = z.infer<typeof ConfirmExcelImportRequest>;

/** Eslab qolingan «Ha, shu bola» javobini oʻchirish (T-588). */
export const ForgetNameMatchRequest = z
  .object({ ids: z.array(z.string().uuid()).min(1).max(20) })
  .strict();
export type ForgetNameMatchRequest = z.infer<typeof ForgetNameMatchRequest>;

/** «Almashtirish»: shu koʻrib chiqish oʻrniga boshqa fayl. */
export const ReplaceExcelImportRequest = z
  .object({ fileBase64: z.string().min(1), fileName: z.string().min(1).max(300) })
  .strict();
export type ReplaceExcelImportRequest = z.infer<typeof ReplaceExcelImportRequest>;

// ---------------- Bot (ichki API) ----------------

export const BotExcelFileRequest = z.object({
  telegramId: z.coerce.bigint(),
  fileId: z.string().min(1).max(300),
  fileName: z.string().max(300),
  fileSize: z.number().int().nonnegative().nullable(),
});
export type BotExcelFileRequest = z.infer<typeof BotExcelFileRequest>;

export const BOT_EXCEL_ASKS = ['date', 'key', 'max'] as const;
export type BotExcelAsk = (typeof BOT_EXCEL_ASKS)[number];

/** Tugma bosildi yoki soʻralgan matn yozildi. */
export const BotExcelActionRequest = z.object({
  telegramId: z.coerce.bigint(),
  importId: z.string().uuid(),
  action: z.enum(['show', 'group', 'keytest', 'ask', 'text', 'save', 'cancel', 'files']),
  /** `group` — tartib raqami yoki `all`; `keytest` — tartib raqami; `ask`/`text` — qaysi maydon. */
  arg: z.string().max(12).optional(),
  text: z.string().max(4000).optional(),
});
export type BotExcelActionRequest = z.infer<typeof BotExcelActionRequest>;

export const BotExcelButton = z.object({
  text: z.string(),
  /** `xl:…` callback; yoki `url` — ilova havolasi. */
  data: z.string().optional(),
  url: z.string().optional(),
});
export type BotExcelButton = z.infer<typeof BotExcelButton>;

export const BotExcelReply = z.object({
  /** `skip` — xodim emas: fayl odatdagi yoʻlidan ketadi. */
  status: z.enum(['skip', 'reply']),
  /** HTML; uzun roʻyxat bir nechta xabarga boʻlinadi. */
  texts: z.array(z.string()),
  /** Oxirgi xabar tugmalari. */
  buttons: z.array(z.array(BotExcelButton)),
  /** Bot keyingi matnni shu maydon uchun kutadi. */
  ask: z.object({ importId: z.string(), field: z.enum(BOT_EXCEL_ASKS) }).optional(),
});
export type BotExcelReply = z.infer<typeof BotExcelReply>;
