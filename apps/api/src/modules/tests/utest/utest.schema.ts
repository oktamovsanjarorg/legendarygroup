import { z } from 'zod';

/**
 * utest hamkor API javobi (`partner/v1`, utest `ADR-103`/`ADR-104`). Faqat LG ishlatadigan
 * maydonlar; ortiqchasi e'tiborsiz. Shartnoma o'zgarsa utest `version`ni oshiradi — LG
 * tanimagan versiyani qabul qilmaydi (`UTEST_UNAVAILABLE`), jimgina noto'g'ri o'qimaydi.
 */
const Section = z.object({
  title: z.string().nullable(),
  fromQ: z.number().int().min(1),
  toQ: z.number().int().min(1),
  max: z.number().min(0),
});

const AttemptSection = z.object({
  title: z.string().nullable(),
  fromQ: z.number().int(),
  toQ: z.number().int(),
  raw: z.number(),
});

export const UtestAttemptSchema = z.object({
  telegramId: z.number().int().positive(),
  name: z.string(),
  rawScore: z.number(),
  maxScore: z.number(),
  percent: z.number(),
  sections: z.array(AttemptSection),
});
export type UtestAttempt = z.infer<typeof UtestAttemptSchema>;

export const UtestResultsSchema = z.object({
  version: z.literal(1),
  test: z.object({
    code: z.string(),
    title: z.string(),
    status: z.string(),
    resultsVisible: z.boolean(),
    maxScore: z.number().min(0),
    link: z.string().url(),
    sections: z.array(Section),
  }),
  attempts: z.array(UtestAttemptSchema),
});
export type UtestResults = z.infer<typeof UtestResultsSchema>;
export type UtestSection = z.infer<typeof Section>;
