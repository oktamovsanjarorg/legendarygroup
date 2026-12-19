import { z } from 'zod';
import {
  type AnswerReveal,
  type AttemptStatus,
  AttemptAnswersSchema,
  type OnlineSection,
  type TestScale,
} from './online-tests.js';
import type { AttemptQuestion } from './online-questions.js';

// ---------------- T-273: o'quvchi urinishi (BR-45) ----------------

/**
 * Avtosaqlash: `answers` — o'zgargan javoblar (null — javobni o'chirish). `clientSeq` har saqlashda oshadi;
 * serverdagidan katta bo'lmagan `clientSeq` qayta yuborilgan deb qabul qilinadi va hech narsa o'zgarmaydi.
 */
export const SaveAttemptRequest = z
  .object({
    clientSeq: z.number().int().min(1).max(1_000_000),
    answers: AttemptAnswersSchema,
  })
  .strict();
export type SaveAttemptRequest = z.infer<typeof SaveAttemptRequest>;

/** Topshirish: oxirgi saqlanmagan javoblar bilan (ixtiyoriy). */
export const SubmitAttemptRequest = SaveAttemptRequest.partial().strict();
export type SubmitAttemptRequest = z.infer<typeof SubmitAttemptRequest>;

/** Topshirilgan urinish natijasi; ball millipoint — satr (bigint). */
export interface AttemptScoreView {
  rawMilli: string;
  maxMilli: string;
  percent: number;
  scaled: number | null;
  grade: string | null;
  correct: number;
  wrong: number;
  blank: number;
}

/** T-275 (M-STU-08): savol bo'yicha ko'rib chiqish. `correct` — faqat `reveal` ruxsat bergandan keyin; bekor qilingan savolda null. */
export interface AttemptReviewItem {
  q: number;
  answer: string | null;
  correct: string | null;
  state: 'correct' | 'wrong' | 'blank' | 'void';
}

/** O'quvchi ko'rinishi: kalitsiz (`review` bundan mustasno — u faqat `settings.reveal` ruxsat bersa). Vaqt — serverniki (`serverNow`), klient taymeri shundan hisoblaydi. */
export interface AttemptView {
  id: string;
  testId: string;
  title: string;
  questionCount: number;
  variants: number;
  /** T-280: shu raqamdan boshlab savollar yozma javobli; null — hammasi variantli. */
  writtenFrom: number | null;
  scale: TestScale;
  sections: OnlineSection[];
  fileId: string | null;
  /** F-07: savollar ilovada (matn + variantlar); bo'sh — faqat fayl va javoblar varag'i. */
  questions: AttemptQuestion[];
  status: AttemptStatus;
  startedAt: string;
  /** null — vaqt cheklanmagan va test yopilish vaqti yo'q. */
  deadlineAt: string | null;
  submittedAt: string | null;
  serverNow: string;
  answers: Record<string, string | null>;
  clientSeq: number;
  score: AttemptScoreView | null;
  /** null — urinish tugamagan yoki `reveal` hali ruxsat bermaydi (kalit javobda umuman bo'lmaydi). */
  review: AttemptReviewItem[] | null;
  /** Test sozlamasi: `review` null bo'lganda ekran «test yopilgach ko'rinadi» maslahatini ko'rsatadimi. */
  reveal: AnswerReveal;
}

/** Avtosaqlash javobi: `saved: false` — eski/takroriy `clientSeq`, hech narsa o'zgarmadi. */
export interface SaveAttemptResponse {
  saved: boolean;
  clientSeq: number;
  deadlineAt: string | null;
  serverNow: string;
}

// ---------------- T-275: o'quvchining onlayn testlari (M-STU-06) ----------------

/** O'quvchi guruhidagi e'lon qilingan (qoralama emas) onlayn test va uning urinishi. */
export interface MyOnlineTestItem {
  testId: string;
  title: string;
  date: string;
  state: 'scheduled' | 'open' | 'closed';
  opensAt: string;
  closesAt: string | null;
  timeLimitMin: number | null;
  questionCount: number;
  attempt: {
    status: AttemptStatus;
    deadlineAt: string | null;
    score: AttemptScoreView | null;
  } | null;
}

/** T-279 (FR-TST-7): qogʻoz test — ustoz oʻquvchi javoblarini qator qilib kiritadi (`abcd…`, `1a 2b`, «-» boʻsh). */
export const PaperAnswersRequest = z
  .object({ studentId: z.string().uuid(), answers: z.string().trim().min(1).max(2000) })
  .strict();
export type PaperAnswersRequest = z.infer<typeof PaperAnswersRequest>;

export interface PaperAnswersView {
  testId: string;
  studentId: string;
  answers: Record<string, string | null>;
  score: AttemptScoreView | null;
}

/** T-279: Excel'dan bir nechta qator (oldindan koʻrishdan keyin). Har qator alohida baholanadi. */
export const PaperBatchRequest = z
  .object({ rows: z.array(PaperAnswersRequest).min(1).max(300) })
  .strict();
export type PaperBatchRequest = z.infer<typeof PaperBatchRequest>;

export interface PaperBatchResult {
  entered: PaperAnswersView[];
  failed: { studentId: string; code: string; details?: unknown }[];
}

/** T-279: qogʻoz test Excel'i — oldindan koʻrish (hech narsa saqlanmaydi). */
export interface PaperImportRow {
  rowNumber: number;
  studentId: string;
  studentName: string;
  matchType: 'code' | 'exact_name' | 'suggested';
  /** `suggested` — ism oʻxshashligi (0..1), ustoz tasdiqlaydi. */
  similarity: number | null;
  answers: string;
}

export interface PaperImportPreview {
  rows: PaperImportRow[];
  unmatched: { rowNumber: number; rawIdentifier: string; reason: string }[];
}

/** T-279: ustoz roʻyxati — test kuni guruhdagi oʻquvchilar va ularning javoblari (`ab-d` koʻrinishida). */
export interface PaperRosterItem {
  studentId: string;
  fullName: string;
  code: number;
  status: AttemptStatus | null;
  /** Savollar soni uzunligida; javobsiz — «-». Urinish boʻlmasa null. */
  answers: string | null;
  score: AttemptScoreView | null;
}
