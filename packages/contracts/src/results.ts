import { z } from 'zod';
import { ATTENDANCE_STATUSES } from './attendance.js';
import { GRADED_KINDS } from './groups.js';
import { GRADE_SCALES } from './org.js';
import { FileLinkResponse, FileSendResult } from './downloads.js';

/**
 * «Natijalar» hisobotlari (T-211): davomat, uyga vazifa, faollik va testlar bitta joyda.
 * Foizlar — 0..100 son (bir xonali), baho — guruh shkalasida (0–5 yoki 0–100).
 */
export const RESULTS_REPORTS = ['journal', 'student', 'overview', 'test', 'attention'] as const;
export type ResultsReport = (typeof RESULTS_REPORTS)[number];

/** Bir yildan uzun oraliq — og'ir va ma'nosiz (oylik/choraklik/yillik yetarli). */
export const RESULTS_MAX_DAYS = 366;

const PeriodFields = z.object({ from: z.iso.date(), to: z.iso.date() });

/** Davr tekshiruvi: `from ≤ to`, ko'pi bilan `RESULTS_MAX_DAYS`. */
function checked<T extends typeof PeriodFields>(schema: T) {
  return schema
    .refine((p) => p.from <= p.to, { message: 'from > to', path: ['from'] })
    .refine((p) => (Date.parse(p.to) - Date.parse(p.from)) / 86_400_000 <= RESULTS_MAX_DAYS, {
      message: 'period too long',
      path: ['to'],
    });
}

export const OVERVIEW_BY = ['group', 'teacher', 'course'] as const;
export type OverviewBy = (typeof OVERVIEW_BY)[number];

export const JournalQuery = checked(PeriodFields.extend({ groupId: z.uuid() }));
export const StudentResultsQuery = checked(PeriodFields.extend({ studentId: z.uuid() }));
export const OverviewQuery = checked(
  PeriodFields.extend({ by: z.enum(OVERVIEW_BY).default('group') }),
);
export const TestResultsQuery = z.object({ testId: z.uuid() });
export const AttentionQuery = checked(PeriodFields);

/** Hisobot so'rovi (fayl va bot uchun umumiy): qaysi hisobot + uning filtri. */
export const ResultsReportRequest = z.discriminatedUnion('report', [
  z.object({ report: z.literal('journal'), query: JournalQuery }),
  z.object({ report: z.literal('student'), query: StudentResultsQuery }),
  z.object({ report: z.literal('overview'), query: OverviewQuery }),
  z.object({ report: z.literal('test'), query: TestResultsQuery }),
  z.object({ report: z.literal('attention'), query: AttentionQuery }),
]);

export const RESULTS_FORMATS = ['pdf', 'excel'] as const;
export type ResultsFormat = (typeof RESULTS_FORMATS)[number];

/** Fayl so'rovi: qaysi hisobot (filtri bilan) va format (T-212). */
export const ResultsFileRequest = z.object({
  format: z.enum(RESULTS_FORMATS),
  request: ResultsReportRequest,
});
export type ResultsFileRequest = z.infer<typeof ResultsFileRequest>;

/** Yuklab olish havolasi (T-213, ADR 0011): `WebApp.downloadFile` uchun, 10 daqiqa. */
export const ResultsLinkResponse = FileLinkResponse;
export type ResultsLinkResponse = FileLinkResponse;

/** Botga: PDF va Excel bitta kartochkada (T-213). */
export const ResultsSendRequest = z.object({ request: ResultsReportRequest });
export type ResultsSendRequest = z.infer<typeof ResultsSendRequest>;
export const ResultsSendResult = FileSendResult;
export type ResultsSendResult = FileSendResult;

const Pct = z.number().nullable();

/** O'quvchining davr xulosasi (bitta guruhda yoki jami). */
export const ResultsSummary = z.object({
  /** Shu o'quvchi uchun o'tilgan darslar (guruhda bo'lgan kunlari). */
  lessons: z.number().int(),
  marked: z.number().int(),
  present: z.number().int(),
  late: z.number().int(),
  absent: z.number().int(),
  excused: z.number().int(),
  attendancePct: Pct,
  homework: z.object({
    avg: z.number().nullable(),
    pct: Pct,
    count: z.number().int(),
    /** Uyga vazifa tekshirilgan darsda shu o'quvchiga baho yo'q (kelmagan kunlar ham). */
    missing: z.number().int(),
  }),
  activity: z.object({ avg: z.number().nullable(), pct: Pct, count: z.number().int() }),
  tests: z.object({ avgPct: Pct, count: z.number().int(), missed: z.number().int() }),
  /** T-319 savol-javob: o'tdi / belgi qo'yilgan (qatnashmagan — hisobga olinmaydi). */
  oral: z.object({ passed: z.number().int(), total: z.number().int() }),
});

export const JournalMark = z.object({
  att: z.enum(ATTENDANCE_STATUSES).nullable(),
  lateMin: z.number().int().nullable(),
  hw: z.number().int().nullable(),
  act: z.number().int().nullable(),
});
/** Jurnal katagi; o'quvchi o'sha kuni guruhda bo'lmagan — `null`. */
export const JournalCell = JournalMark.nullable();

export const ResultsGroupInfo = z.object({
  id: z.uuid(),
  name: z.string(),
  courseName: z.string(),
  teacherName: z.string().nullable(),
  scale: z.enum(GRADE_SCALES),
  kinds: z.array(z.enum(GRADED_KINDS)),
});

export const ResultsTestInfo = z.object({
  id: z.uuid(),
  title: z.string(),
  date: z.string(),
  /** BR-41: aniq — kasrli boʻlishi mumkin (37.2). */
  maxScore: z.number(),
});

/** T-319: o'quvchining bitta savol-javob belgisi; qatnashmagan — `null`. */
export const OralMark = z.object({ passed: z.boolean(), note: z.string().nullable() });

export const JournalResponse = z.object({
  group: ResultsGroupInfo,
  from: z.string(),
  to: z.string(),
  lessons: z.array(z.object({ id: z.uuid(), date: z.string(), topic: z.string().nullable() })),
  tests: z.array(ResultsTestInfo),
  orals: z.array(z.object({ id: z.uuid(), date: z.string(), topic: z.string() })),
  students: z.array(
    z.object({
      id: z.uuid(),
      code: z.number().int(),
      fullName: z.string(),
      /** Darslar tartibida; guruhda bo'lmagan kuni — `null`. */
      cells: z.array(JournalCell),
      /** Testlar tartibida; natija yo'q — `null`. */
      scores: z.array(z.number().nullable()),
      /** Savol-javoblar tartibida; qatnashmagan yoki guruhda bo'lmagan — `null`. */
      orals: z.array(OralMark.nullable()),
      summary: ResultsSummary,
    }),
  ),
  totals: z.object({
    lessons: z.number().int(),
    attendancePct: Pct,
    homeworkPct: Pct,
    activityPct: Pct,
    testPct: Pct,
    oralPassed: z.number().int(),
    oralTotal: z.number().int(),
  }),
});

export const StudentResultsResponse = z.object({
  student: z.object({ id: z.uuid(), code: z.number().int(), fullName: z.string() }),
  from: z.string(),
  to: z.string(),
  groups: z.array(
    z.object({
      group: ResultsGroupInfo,
      lessons: z.array(
        z.object({ date: z.string(), topic: z.string().nullable(), cell: JournalMark }),
      ),
      tests: z.array(
        ResultsTestInfo.extend({
          score: z.number().nullable(),
          pct: Pct,
          rank: z.number().int().nullable(),
        }),
      ),
      comments: z.array(z.object({ date: z.string(), text: z.string(), author: z.string() })),
      orals: z.array(OralMark.extend({ date: z.string(), topic: z.string() })),
      summary: ResultsSummary,
    }),
  ),
  overall: ResultsSummary,
});

export const OverviewRow = z.object({
  id: z.string(),
  name: z.string(),
  /** Guruh qatorida — ustoz, ustoz/kurs qatorida — guruhlar soni matni emas, `null`. */
  hint: z.string().nullable(),
  groups: z.number().int(),
  students: z.number().int(),
  lessons: z.number().int(),
  attendancePct: Pct,
  homeworkPct: Pct,
  homeworkMissing: z.number().int(),
  activityPct: Pct,
  testPct: Pct,
  attention: z.number().int(),
});

export const OverviewResponse = z.object({
  by: z.enum(OVERVIEW_BY),
  from: z.string(),
  to: z.string(),
  rows: z.array(OverviewRow),
  total: OverviewRow,
});

export const TestResultsResponse = z.object({
  test: ResultsTestInfo.extend({
    /** T-535: bir nechta guruhli testda — `null`, `groupName`da hammasi vergul bilan. */
    groupId: z.uuid().nullable(),
    groupName: z.string(),
    sections: z.array(z.object({ name: z.string(), maxScore: z.number().int() })),
    /** T-586: savollar soni; `rasch` — Rasch hisoblangan (jadvalda ustunlari bor). */
    questionCount: z.number().int().optional(),
    rasch: z.boolean().optional(),
  }),
  rows: z.array(
    z.object({
      rank: z.number().int(),
      studentId: z.uuid(),
      code: z.number().int(),
      fullName: z.string(),
      score: z.number(),
      pct: z.number(),
      sections: z.array(z.number().int().nullable()),
      /** T-586: Exceldan kelgan savolli testda — toʻgʻri javoblar soni, Rasch bali va darajasi. */
      correct: z.number().int().optional(),
      rasch: z.number().optional(),
      level: z.string().nullable().optional(),
    }),
  ),
  /** Test kuni guruhda bo'lgan, natijasi yo'q o'quvchilar. */
  missing: z.array(z.object({ studentId: z.uuid(), code: z.number().int(), fullName: z.string() })),
  stats: z.object({
    count: z.number().int(),
    avgPct: Pct,
    medianPct: Pct,
    maxPct: Pct,
    minPct: Pct,
  }),
});

export const ATTENTION_REASONS = ['attendance', 'homework', 'tests'] as const;
export type AttentionReason = (typeof ATTENTION_REASONS)[number];

/** Chegaralar: davomat < 75%, uyga vazifa ≥ 2 marta yo'q, test o'rtachasi < 50%. */
export const ATTENTION_RULES = { attendancePct: 75, homeworkMissing: 2, testPct: 50 } as const;

/**
 * Rang chegaralari — ekran (Mini App) va fayl (PDF/Excel) bir xil: `good` va yuqori — yashil,
 * `warn` dan past — qizil, oralig'i — sariq. Past chegara — e'tibor qoidasi bilan bir xil.
 */
export const RESULTS_TONES = {
  attendance: { good: 90, warn: ATTENTION_RULES.attendancePct },
  /** Uyga vazifa va faollik bahosi (shkala foizi). */
  score: { good: 85, warn: 60 },
  tests: { good: 80, warn: ATTENTION_RULES.testPct },
} as const;
export type ResultsToneKind = keyof typeof RESULTS_TONES;

export const AttentionResponse = z.object({
  from: z.string(),
  to: z.string(),
  rows: z.array(
    z.object({
      studentId: z.uuid(),
      code: z.number().int(),
      fullName: z.string(),
      groupId: z.uuid(),
      groupName: z.string(),
      teacherName: z.string().nullable(),
      reasons: z.array(z.enum(ATTENTION_REASONS)),
      summary: ResultsSummary,
    }),
  ),
});

export type JournalQueryInput = z.infer<typeof JournalQuery>;
export type StudentResultsQueryInput = z.infer<typeof StudentResultsQuery>;
export type OverviewQueryInput = z.infer<typeof OverviewQuery>;
export type TestResultsQueryInput = z.infer<typeof TestResultsQuery>;
export type AttentionQueryInput = z.infer<typeof AttentionQuery>;
export type ResultsReportRequest = z.infer<typeof ResultsReportRequest>;
export type ResultsSummary = z.infer<typeof ResultsSummary>;
export type JournalCell = z.infer<typeof JournalCell>;
export type JournalMark = z.infer<typeof JournalMark>;
export type ResultsGroupInfo = z.infer<typeof ResultsGroupInfo>;
export type JournalResponse = z.infer<typeof JournalResponse>;
export type StudentResultsResponse = z.infer<typeof StudentResultsResponse>;
export type OverviewRow = z.infer<typeof OverviewRow>;
export type OverviewResponse = z.infer<typeof OverviewResponse>;
export type TestResultsResponse = z.infer<typeof TestResultsResponse>;
export type AttentionResponse = z.infer<typeof AttentionResponse>;
