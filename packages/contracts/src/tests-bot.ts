import { z } from 'zod';
import { ImportColumnsSchema } from './tests-import.js';

/**
 * B-04 (T-302): ustoz `.xlsx` ni botga yuboradi → MT-08. Bot faqat Telegram `file_id` ni beradi;
 * API faylni o'zi yuklab oladi (bot yupqa — 03 §2). `testId` yo'q — qaysi testlarga mumkinligi.
 */
export const BotExcelRequest = z.object({
  telegramId: z.number().int().positive(),
  telegramFileId: z.string().min(1).max(256),
  testId: z.string().uuid().optional(),
});
export type BotExcelRequest = z.infer<typeof BotExcelRequest>;

export const BotExcelTarget = z.object({
  id: z.string().uuid(),
  title: z.string(),
  groupName: z.string(),
  date: z.string(),
});
export type BotExcelTarget = z.infer<typeof BotExcelTarget>;

export const BotExcelResult = z.discriminatedUnion('status', [
  /** Asosiy ustoz emas (ota-ona cheki va h.k.) — bot avvalgi yo'riqnomani beradi. */
  z.object({ status: z.literal('not_teacher') }),
  /** Eʼlon qilinmagan test yo'q — avval Mini App'da yaratiladi. */
  z.object({ status: z.literal('no_tests') }),
  z.object({ status: z.literal('choose'), tests: z.array(BotExcelTarget).min(1) }),
  z.object({ status: z.literal('ready'), importId: z.string().uuid(), testTitle: z.string() }),
]);
export type BotExcelResult = z.infer<typeof BotExcelResult>;

/** `GET /tests/imports/:id` — MT-08 deep link (`imp_<importId>`) qaysi testni ochadi. */
export const TestImportTargetSchema = z.object({
  importId: z.string().uuid(),
  testId: z.string().uuid(),
  groupId: z.string().uuid(),
});
export type TestImportTarget = z.infer<typeof TestImportTargetSchema>;

export const ImportPreviewFileRequest = z.object({
  importId: z.string().uuid(),
  columns: ImportColumnsSchema.optional(),
});
export type ImportPreviewFileRequest = z.infer<typeof ImportPreviewFileRequest>;
