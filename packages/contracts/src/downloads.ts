import { z } from 'zod';

/**
 * Fayl yetkazish (ADR 0011): Mini App'dagi har qanday hisobot fayli uchun umumiy javoblar.
 * `url` — qisqa muddatli havola, Telegram `WebApp.downloadFile` ga beriladi.
 */
export const FileLinkResponse = z.object({
  url: z.url(),
  fileName: z.string(),
  expiresAt: z.string(),
});
export type FileLinkResponse = z.infer<typeof FileLinkResponse>;

/** Botga kartochka: `already_sent` — 10 daqiqa ichida xuddi shu so'rov. */
export const FileSendResult = z.object({ status: z.enum(['queued', 'already_sent']) });
export type FileSendResult = z.infer<typeof FileSendResult>;
