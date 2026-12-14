import { z } from 'zod';

/**
 * T-271 F9 onlayn test (ADR 0013, plan-2026-12 §C2): ma'lumot shakllari. Mavjud `tests`ning turi — `mode = 'online'`;
 * yakuniy ball `test_results`ga tushadi. Kalit (`test_answer_keys`) klientga hech qachon ketmaydi.
 */
export const TEST_MODES = ['offline', 'online'] as const;
export type TestMode = (typeof TEST_MODES)[number];

/** `@lg/domain` `Scale` bilan bir xil; Rasch — T-281. */
export const TEST_SCALES = ['percent', 'five_point', 'dtm189', 'none'] as const;
export type TestScale = (typeof TEST_SCALES)[number];

export const ATTEMPT_STATUSES = ['started', 'submitted', 'expired'] as const;
export type AttemptStatus = (typeof ATTEMPT_STATUSES)[number];

/** Javoblarni ko'rsatish siyosati: hech qachon / test yopilgach / topshirgach. */
export const ANSWER_REVEAL = ['never', 'after_close', 'after_submit'] as const;

/** utest `01 §10` chegaralari. */
export const ONLINE_TEST_LIMITS = {
  minQuestions: 1,
  maxQuestions: 200,
  maxVariants: 6,
  maxSections: 12,
  maxTextAnswerLen: 120,
  maxAlternatives: 8,
} as const;

const L = ONLINE_TEST_LIMITS;
const IsoDateTime = z.iso.datetime({ offset: true });

export const OnlineTestSettingsSchema = z
  .object({
    /** Vaqt chegarasi, daqiqa; yo'q — cheklanmagan. */
    timeLimitMin: z.number().int().min(1).max(600).optional(),
    opensAt: IsoDateTime.optional(),
    closesAt: IsoDateTime.optional(),
    reveal: z.enum(ANSWER_REVEAL).default('after_close'),
    /** Variantlar soni (4 → a..d), kalit parseri uchun. */
    variants: z.number().int().min(2).max(L.maxVariants).default(4),
  })
  .refine((s) => !s.opensAt || !s.closesAt || Date.parse(s.opensAt) < Date.parse(s.closesAt), {
    message: 'opensAt closesAt dan oldin boʻlsin',
    path: ['closesAt'],
  });
export type OnlineTestSettings = z.infer<typeof OnlineTestSettingsSchema>;

const Num = z.union([z.number().finite(), z.string().regex(/^-?\d+(\.\d+)?$/u)]);
const Choice = z.string().regex(/^[a-f]$/u);
const Alternatives = <T extends z.ZodTypeAny>(t: T) => z.array(t).min(1).max(L.maxAlternatives);

/** Bitta savol kaliti (`test_answer_keys.expected`), `@lg/domain` `Expected` bilan bir xil. */
export const ExpectedAnswerSchema = z.union([
  z.object({ t: z.literal('choice'), v: Choice }).strict(),
  z.object({ t: z.literal('choice'), any: Alternatives(Choice) }).strict(),
  z
    .object({ t: z.literal('numeric'), v: Num, tol: Num.optional(), tolPct: Num.optional() })
    .strict(),
  z
    .object({
      t: z.literal('text'),
      any: Alternatives(z.string().trim().min(1).max(L.maxTextAnswerLen)),
      norm: z.enum(['uz', 'uz+cyr']).optional(),
      ignoreSpaces: z.boolean().optional(),
    })
    .strict(),
  z.object({ t: z.literal('void') }).strict(),
]);
export type ExpectedAnswer = z.infer<typeof ExpectedAnswerSchema>;

/** Bo'lim (blok): savol oralig'i va ball — millipoint satr ko'rinishida (JSON'da bigint yo'q), "3100" = 3.1. */
export const OnlineSectionSchema = z
  .object({
    id: z.string().trim().min(1).max(40),
    from: z.number().int().min(1).max(L.maxQuestions),
    to: z.number().int().min(1).max(L.maxQuestions),
    pointsMilli: z.string().regex(/^\d{1,6}$/u),
    penaltyMilli: z
      .string()
      .regex(/^\d{1,6}$/u)
      .optional(),
  })
  .refine((s) => s.from <= s.to, { message: 'from ≤ to', path: ['to'] });
export type OnlineSection = z.infer<typeof OnlineSectionSchema>;

/** O'quvchi javoblari: savol raqami → xom javob (null — bo'sh). */
export const AttemptAnswersSchema = z.record(
  z.string().regex(/^\d{1,3}$/u),
  z.string().max(L.maxTextAnswerLen).nullable(),
);
export type AttemptAnswers = z.infer<typeof AttemptAnswersSchema>;
