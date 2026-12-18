import { z } from 'zod';
import { ONLINE_TEST_LIMITS, OnlineTestSettingsSchema, TEST_SCALES } from './online-tests.js';

/**
 * F-07: onlayn testda savol matni va variantlari ilovaning o'zida (fayl o'rniga yoki qo'shimcha). To'g'ri javob
 * `test_answer_keys`da qoladi (o'quvchiga hech qachon ketmaydi); ball — bo'limlarda.
 */
const L = ONLINE_TEST_LIMITS;

/** `tests.questions` elementi — o'quvchiga ko'rinadigan qism (kalitsiz). */
export const StoredQuestionSchema = z.object({
  text: z.string().trim().min(1).max(1000),
  options: z.array(z.string().trim().min(1).max(300)).min(2).max(L.maxVariants),
  imageFileId: z.string().uuid().nullable().optional(),
});
export type StoredQuestion = z.infer<typeof StoredQuestionSchema>;

/** Ustoz kiritadi / import qiladi: savol + to'g'ri variant + ball (millipoint, 1 ball = 1000). */
export const QuestionInputSchema = StoredQuestionSchema.extend({
  correct: z.string().regex(/^[a-f]$/u),
  pointsMilli: z.number().int().min(1).max(100_000).default(1000),
});
export type QuestionInput = z.infer<typeof QuestionInputSchema>;

const Questions = z.array(QuestionInputSchema).min(1).max(L.maxQuestions);

const YMD = z.string().regex(/^\d{4}-\d{2}-\d{2}$/u);

/** Bitta so'rovda test yaratish va bir yoki bir necha guruhga biriktirish (har guruhga alohida test). */
export const CreateQuestionTestRequest = z.object({
  groupIds: z.array(z.string().uuid()).min(1).max(10),
  title: z.string().trim().min(1).max(120),
  date: YMD,
  scale: z.enum(TEST_SCALES).default('percent'),
  settings: OnlineTestSettingsSchema.optional(),
  questions: Questions,
});
export type CreateQuestionTestRequest = z.infer<typeof CreateQuestionTestRequest>;

/** Mavjud (urinishsiz) testning savollarini almashtirish. */
export const ReplaceQuestionsRequest = z.object({ questions: Questions });
export type ReplaceQuestionsRequest = z.infer<typeof ReplaceQuestionsRequest>;

/** Import fayli base64 da (xlsx, csv, docx); tur fayl nomi kengaytmasidan. */
export const QuestionImportRequest = z.object({
  fileName: z.string().trim().min(1).max(200),
  fileBase64: z.string().min(1).max(14_000_000),
});
export type QuestionImportRequest = z.infer<typeof QuestionImportRequest>;

export interface QuestionImportPreview {
  questions: QuestionInput[];
  errors: { line: number; message: string }[];
  /** null — ballar 12 dan ortiq xil bo'lim hosil qiladi. */
  sectionsOk: boolean;
  totalPointsMilli: string;
}

/** Ustoz ko'rinishi: kalit bilan (test.manage). */
export interface TeacherQuestionsView {
  testId: string;
  questions: QuestionInput[];
  /** true — urinish boshlangan, savollarni o'zgartirib bo'lmaydi. */
  locked: boolean;
}

/** O'quvchi ko'rinishi: kalitsiz; rasm — qisqa muddatli havola. */
export interface AttemptQuestion {
  q: number;
  text: string;
  options: string[];
  imageUrl: string | null;
}
