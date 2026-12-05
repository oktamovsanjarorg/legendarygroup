import { z } from 'zod';

/** Excel ustun raqami (1 dan). */
const Col = z.number().int().min(1).max(64);

/**
 * FR-GRD-4: ustunlarni moslashtirish — qaysi ustunda kod, ism, umumiy ball va har bo'lim.
 * Kod yoki ismdan kamida bittasi. Tasdiqlangan moslashtirish ustoz+guruh uchun eslab qolinadi.
 */
export const ImportColumnsSchema = z
  .object({
    code: Col.nullable(),
    name: Col.nullable(),
    score: Col,
    /** Bo'lim nomi → ustun. */
    sections: z.record(z.string(), Col).default({}),
  })
  .refine((c) => c.code !== null || c.name !== null, { message: 'kod yoki ism ustuni kerak' });
export type ImportColumns = z.infer<typeof ImportColumnsSchema>;
