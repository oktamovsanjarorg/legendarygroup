import { z } from 'zod';

export const TEST_STATUSES = ['draft', 'published'] as const;
export type TestStatus = (typeof TEST_STATUSES)[number];

/** Natija manbasi (ADR 0010): `manual` — qo'lda/Excel, `utest` — utest testidan sinxron. */
export const TEST_SOURCES = ['manual', 'utest'] as const;
export type TestSource = (typeof TEST_SOURCES)[number];

export const TestSectionSchema = z.object({
  name: z.string().min(1).max(50),
  maxScore: z.number().int().positive(),
});
export type TestSection = z.infer<typeof TestSectionSchema>;

export const TestSectionScoreSchema = z.object({
  sectionName: z.string().min(1).max(50),
  score: z.number().int().min(0),
});
export type TestSectionScore = z.infer<typeof TestSectionScoreSchema>;

export const CreateTestRequest = z.object({
  groupId: z.string().uuid(),
  title: z.string().min(1).max(120),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  maxScore: z.number().int().positive(),
  sections: z.array(TestSectionSchema).optional().default([]),
});
export type CreateTestRequest = z.infer<typeof CreateTestRequest>;

export const UpdateTestRequest = z.object({
  title: z.string().min(1).max(120).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  maxScore: z.number().int().positive().optional(),
  sections: z.array(TestSectionSchema).optional(),
});
export type UpdateTestRequest = z.infer<typeof UpdateTestRequest>;

export const RecordTestResultItem = z.object({
  studentId: z.string().uuid(),
  score: z.number().int().min(0),
  sectionScores: z.array(TestSectionScoreSchema).optional().default([]),
});
export type RecordTestResultItem = z.infer<typeof RecordTestResultItem>;

export const RecordTestResultsRequest = z.object({
  results: z.array(RecordTestResultItem),
  clientMutationId: z.string().uuid().optional(),
});
export type RecordTestResultsRequest = z.infer<typeof RecordTestResultsRequest>;

export const TestSchema = z.object({
  id: z.string().uuid(),
  branchId: z.string().uuid(),
  groupId: z.string().uuid(),
  title: z.string(),
  date: z.string(),
  maxScore: z.number().int(),
  sections: z.array(TestSectionSchema),
  status: z.enum(TEST_STATUSES),
  publishedAt: z.string().nullable(),
  source: z.enum(TEST_SOURCES),
  /** utest test kodi (ADR 0010); qo'lda testda `null`. */
  externalCode: z.string().nullable(),
  /** O'quvchi testni ochadigan havola (`t.me/<utest bot>?startapp=<kod>`). */
  externalLink: z.string().nullable(),
  externalSyncedAt: z.string().nullable(),
  createdBy: z.string().uuid(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TestItem = z.infer<typeof TestSchema>;

/** MT-07/W-19 ro'yxati: holat chipi uchun kiritilgan natijalar soni ("Natijalar kiritilgan"). */
export const TestListItemSchema = TestSchema.extend({ resultsCount: z.number().int().min(0) });
export type TestListItem = z.infer<typeof TestListItemSchema>;

export const TestResultItemSchema = z.object({
  id: z.string().uuid(),
  testId: z.string().uuid(),
  studentId: z.string().uuid(),
  studentName: z.string().optional(),
  studentCode: z.number().int().optional(),
  score: z.number().int(),
  percentage: z.number(),
  sectionScores: z.array(TestSectionScoreSchema),
  version: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type TestResultItem = z.infer<typeof TestResultItemSchema>;

export const TestDetailResponseSchema = TestSchema.extend({
  results: z.array(TestResultItemSchema),
});
export type TestDetailResponse = z.infer<typeof TestDetailResponseSchema>;

export const MatchedStudentImportRow = z.object({
  rowNumber: z.number().int(),
  studentId: z.string().uuid(),
  studentName: z.string(),
  studentCode: z.number().int(),
  matchType: z.enum(['code', 'exact_name', 'fuzzy']),
  score: z.number().int().min(0),
  sectionScores: z.array(TestSectionScoreSchema),
});
export type MatchedStudentImportRow = z.infer<typeof MatchedStudentImportRow>;

export const UnmatchedStudentImportRow = z.object({
  rowNumber: z.number().int(),
  rawIdentifier: z.string(),
  reason: z.string(),
});
export type UnmatchedStudentImportRow = z.infer<typeof UnmatchedStudentImportRow>;

export const SuggestedStudentImportRow = z.object({
  rowNumber: z.number().int(),
  rawIdentifier: z.string(),
  score: z.number().int().min(0),
  sectionScores: z.array(TestSectionScoreSchema),
  suggestedStudentId: z.string().uuid(),
  suggestedStudentName: z.string(),
  suggestedStudentCode: z.number().int(),
  similarity: z.number(),
});
export type SuggestedStudentImportRow = z.infer<typeof SuggestedStudentImportRow>;

export const ImportPreviewResponseSchema = z.object({
  matched: z.array(MatchedStudentImportRow),
  unmatched: z.array(UnmatchedStudentImportRow),
  suggested: z.array(SuggestedStudentImportRow),
});
export type ImportPreviewResponse = z.infer<typeof ImportPreviewResponseSchema>;

export const ExcelImportConfirmRequest = z.object({
  results: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        score: z.number().int().min(0),
        sectionScores: z.array(TestSectionScoreSchema).optional().default([]),
      }),
    )
    .min(1),
});
export type ExcelImportConfirmRequest = z.infer<typeof ExcelImportConfirmRequest>;

/** utest test kodi — utest generatori alifbosi (ADR 0010, utest `ADR-104`). */
export const UTEST_CODE_PATTERN = /^[A-Za-z0-9]{4,12}$/;

/** `POST /tests/utest` — utest testini guruhga ulash (T-197, Q-128). */
export const LinkUtestTestRequest = z.object({
  groupId: z.string().uuid(),
  code: z
    .string()
    .trim()
    .regex(UTEST_CODE_PATTERN)
    .transform((c) => c.toUpperCase()),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});
export type LinkUtestTestRequest = z.infer<typeof LinkUtestTestRequest>;

/** Sinxron natijasi: nechta yozildi va kim topilmadi (faqat ism — Telegram ID chiqmaydi). */
export const UtestSyncResultSchema = z.object({
  imported: z.number().int().min(0),
  updated: z.number().int().min(0),
  unchanged: z.number().int().min(0),
  unmatched: z.array(z.object({ name: z.string() })),
  /** utest natijani hali yopiq tutadi (`after_close`) — import qilinmadi. */
  hidden: z.boolean(),
  syncedAt: z.string(),
});
export type UtestSyncResult = z.infer<typeof UtestSyncResultSchema>;

export const LinkUtestTestResponseSchema = z.object({
  test: TestSchema,
  sync: UtestSyncResultSchema,
  /** T-199: test havolasi bot orqali yuborilgan o'quvchilar soni. */
  notified: z.number().int().min(0),
});
export type LinkUtestTestResponse = z.infer<typeof LinkUtestTestResponseSchema>;
