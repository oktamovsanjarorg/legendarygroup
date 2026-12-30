import { z } from 'zod';

export const TEST_STATUSES = ['draft', 'published'] as const;
export type TestStatus = (typeof TEST_STATUSES)[number];

/** BR-41: test bali — kasrli boʻlishi mumkin, aniqligi mingdan bir (bazada ball × 1000). */
export const ScoreValue = z.number().min(0).multipleOf(0.001);

/** «56», «56,5», «56.5» → ball; boshqa yozuv — `null` (taxmin qilinmaydi). */
export function parseScoreText(raw: string): number | null {
  const v = raw.trim();
  return /^\d{1,6}([.,]\d{1,3})?$/.test(v) ? Number(v.replace(',', '.')) : null;
}

export const TestSectionSchema = z.object({
  name: z.string().min(1).max(50),
  maxScore: z.number().int().positive(),
});
export type TestSection = z.infer<typeof TestSectionSchema>;

export const TestSectionScoreSchema = z.object({
  sectionName: z.string().min(1).max(50),
  score: ScoreValue,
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
  score: ScoreValue,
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
  /** T-535: koʻp guruhga yoki tanlangan oʻquvchilarga berilgan testda — `null`. */
  groupId: z.string().uuid().nullable(),
  title: z.string(),
  date: z.string(),
  /** BR-41: javobda ball va maksimum aniq — kasrli boʻlishi mumkin (15.5 / 37.2). */
  maxScore: z.number(),
  sections: z.array(TestSectionSchema),
  status: z.enum(TEST_STATUSES),
  /** T-274: onlayn test (ADR 0013) — ro'yxatdan MT-14 ga; eski klientlar uchun ixtiyoriy. */
  mode: z.enum(['offline', 'online']).optional(),
  publishedAt: z.string().nullable(),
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
  score: z.number(),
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

/** T-556: ball kiritish varagʻi — test kuni guruhda boʻlganlar (natija faqat shularga yoziladi). */
export interface TestScoreSheet {
  groupNames: string[];
  students: TestScoreStudent[];
}
export interface TestScoreStudent {
  id: string;
  fullName: string;
  /** Excel shablonidagi kod: test ustozining titul kodi (1–999), berilmagan boʻlsa umumiy raqam (10001+). */
  code: number;
  /** Test kuni darsda yoʻq edi (davomat boʻyicha). */
  absent: boolean;
}

/** Fayl qatori: `rowNumber` — takrorlanmas belgi; bir nechta varaq birga oʻqilsa, joyi `sheet` va `sheetRow` da. */
const ImportRowPlace = z.object({
  rowNumber: z.number().int(),
  sheet: z.string().optional(),
  sheetRow: z.number().int().optional(),
});

/** Nega tasdiqlash kerak: ism noaniq; kod va ism ikki xil odamniki; oʻquvchi test berilgan guruhda emas. */
export const IMPORT_SUGGEST_REASONS = ['name', 'code', 'group'] as const;

/** Fayl qatoridagi ism va kod — «Ha, shu bola» shu juftlik uchun eslab qolinadi (BR-35, T-588). */
export const ImportFileIdentity = z.object({
  name: z.string().max(200),
  code: z.number().int().min(0).max(2_147_483_647).nullable(),
});
export type ImportFileIdentity = z.infer<typeof ImportFileIdentity>;

export const MatchedStudentImportRow = ImportRowPlace.extend({
  studentId: z.string().uuid(),
  studentName: z.string(),
  studentCode: z.number().int(),
  matchType: z.enum(['code', 'exact_name', 'fuzzy']),
  score: ScoreValue,
  sectionScores: z.array(TestSectionScoreSchema),
  /** Test hali shu oʻquvchiga berilmagan: saqlashda guruhi (guruhsiz boʻlsa — oʻzi) qoʻshiladi. */
  addToTest: z.boolean().optional(),
  /** Natija qaysi guruhga tushadi. */
  groupName: z.string().optional(),
  /** Oʻzi topilgan, lekin faylda boshqacha yozilgan yoki kodi mos emas: koʻrsatiladi, bosib tuzatiladi. */
  check: z
    .object({
      rawIdentifier: z.string(),
      code: z.number().int().nullable(),
      why: z.enum(IMPORT_SUGGEST_REASONS),
    })
    .optional(),
  /** Avval «Ha, shu bola» deyilgani uchun soʻralmadi; xato boʻlsa `ids` bilan unutiladi. */
  remembered: z
    .object({
      ids: z.array(z.string().uuid()),
      rawIdentifier: z.string(),
      file: ImportFileIdentity,
      why: z.enum(IMPORT_SUGGEST_REASONS),
      groupName: z.string().optional(),
    })
    .optional(),
});
export type MatchedStudentImportRow = z.infer<typeof MatchedStudentImportRow>;

export const UnmatchedStudentImportRow = ImportRowPlace.extend({
  rawIdentifier: z.string(),
  /** `STUDENT_NOT_FOUND`, `AMBIGUOUS_NAME`, `OTHER_GROUP`, `ARCHIVED`, `DUPLICATE_STUDENT`, `NO_SCORE`, `INVALID_…`. */
  reason: z.string(),
  /** Fayldagi ball yozuvi — natija yoʻqolib qolmasin. */
  value: z.string().optional(),
  /** `OTHER_GROUP`: oʻquvchi oʻqiydigan guruh(lar). */
  groupName: z.string().optional(),
  /** `AMBIGUOUS_NAME`: bir xil ismli oʻquvchilar — xodim bittasini tanlaydi. */
  candidates: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        studentName: z.string(),
        studentCode: z.number().int(),
        groupName: z.string().optional(),
        addToTest: z.boolean().optional(),
      }),
    )
    .optional(),
  /** `candidates`: tanlangan bolaga yoziladigan ball va eslab qolinadigan yozuv. */
  score: ScoreValue.optional(),
  sectionScores: z.array(TestSectionScoreSchema).optional(),
  file: ImportFileIdentity.optional(),
});
export type UnmatchedStudentImportRow = z.infer<typeof UnmatchedStudentImportRow>;

export const SuggestedStudentImportRow = ImportRowPlace.extend({
  rawIdentifier: z.string(),
  score: ScoreValue,
  sectionScores: z.array(TestSectionScoreSchema),
  suggestedStudentId: z.string().uuid(),
  suggestedStudentName: z.string(),
  suggestedStudentCode: z.number().int(),
  similarity: z.number(),
  why: z.enum(IMPORT_SUGGEST_REASONS).optional(),
  file: ImportFileIdentity.optional(),
  /** Natija qaysi guruhga tushadi (guruhsiz oʻquvchida — yoʻq). */
  groupName: z.string().optional(),
  /** Test hali shu oʻquvchiga berilmagan. */
  addToTest: z.boolean().optional(),
});
export type SuggestedStudentImportRow = z.infer<typeof SuggestedStudentImportRow>;

export const ImportPreviewResponseSchema = z.object({
  matched: z.array(MatchedStudentImportRow),
  unmatched: z.array(UnmatchedStudentImportRow),
  suggested: z.array(SuggestedStudentImportRow),
  /** Fayldagi test nomi va undan oʻqilgan sana (`YYYY-MM-DD`). */
  exam: z.object({ title: z.string(), date: z.string().nullable() }).optional(),
  /** T-586: faylda har savol natijasi bor — davomi `/tests/excel/:id` (Rasch va savollar tahlili bilan). */
  importId: z.string().uuid().optional(),
});
export type ImportPreviewResponse = z.infer<typeof ImportPreviewResponseSchema>;

export const ExcelImportConfirmRequest = z.object({
  results: z
    .array(
      z.object({
        studentId: z.string().uuid(),
        score: ScoreValue,
        sectionScores: z.array(TestSectionScoreSchema).optional().default([]),
        /** Xodim tasdiqladi: test berilgan guruhda emas — oluvchilarga qoʻshib yoziladi. */
        addToTest: z.boolean().optional(),
        /** Xodim «Ha, shu bola» degan qator: fayldagi ism va kod eslab qolinadi. */
        remember: ImportFileIdentity.optional(),
      }),
    )
    .min(1),
});
export type ExcelImportConfirmRequest = z.infer<typeof ExcelImportConfirmRequest>;
