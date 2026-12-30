import { z } from 'zod';
import { FileSendResult } from './downloads.js';

export const REPORT_TYPES = [
  'revenue',
  'debt-aging',
  'attendance',
  'cohort',
  'leads',
  'teacher-performance',
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

/** Tushum kesimlari (BR-49): `place` — joy (filial), `subject` — fan va joy («Kimyo · Chelak»). */
export const REVENUE_GROUP_BY = [
  'month',
  'place',
  'subject',
  'teacher',
  'group',
  'course',
] as const;
export type RevenueGroupBy = (typeof REVENUE_GROUP_BY)[number];

/** Tushumni toraytirish: bitta joy, fan yoki ustoz. */
const RevenueScope = z.object({
  place: z.string().trim().min(1).max(60).optional(),
  subject: z.string().trim().min(1).max(60).optional(),
  teacherId: z.uuid().optional(),
});
export type RevenueScope = z.infer<typeof RevenueScope>;

/** Fayl bot chatiga (T-158): ekrandagi filtr bilan bir xil. */
/** MS-29 hisobot filtri (fayl uchun): davr va kesim. */
export const ReportFileFilter = RevenueScope.extend({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  groupBy: z.enum(REVENUE_GROUP_BY).optional(),
});
export type ReportFileFilter = z.infer<typeof ReportFileFilter>;

/** T-215: yuklab olish havolasi — bitta format. */
export const ReportLinkRequest = ReportFileFilter.extend({ format: z.enum(['excel', 'pdf']) });
export type ReportLinkRequest = z.infer<typeof ReportLinkRequest>;

/**
 * Botga kartochka (T-215): PDF va Excel birga. `format` — eski Mini App versiyalari yuboradi,
 * e'tiborga olinmaydi (ikkala fayl ham keladi).
 */
export const SendReportRequest = ReportFileFilter.extend({
  format: z.enum(['excel', 'pdf']).optional(),
});
export type SendReportRequest = z.infer<typeof SendReportRequest>;

export const SendReportResult = FileSendResult;
export type SendReportResult = FileSendResult;

// 1. Revenue Report
export const RevenueReportQuerySchema = RevenueScope.extend({
  branchId: z.string().uuid().optional(),
  from: z
    .string()
    .regex(/^\d{4}-\d{2}(-\d{2})?$/)
    .optional(),
  to: z
    .string()
    .regex(/^\d{4}-\d{2}(-\d{2})?$/)
    .optional(),
  groupBy: z.enum(REVENUE_GROUP_BY).default('month'),
});
export type RevenueReportQuery = z.infer<typeof RevenueReportQuerySchema>;

/** Ustozning oʻz guruhlari tushumi — faqat davr, ustoz tokendan olinadi. */
export const OwnRevenueQuery = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export type OwnRevenueQuery = z.infer<typeof OwnRevenueQuery>;

/** Qator kaliti: guruhi aniqlanmagan pul va belgisi (joy/fan/ustoz) qoʻyilmagan guruh. */
export const REVENUE_UNASSIGNED = 'unassigned';
export const REVENUE_UNSET = 'unset';

export const RevenueReportItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  totalRevenue: z.string(),
  paymentCount: z.number().int().nonnegative(),
  studentCount: z.number().int().nonnegative(),
  /** Ustoz kesimida: soʻrayotgan odamning oʻzi dars bergan guruhlar. */
  own: z.boolean().optional(),
});
export type RevenueReportItem = z.infer<typeof RevenueReportItemSchema>;

export const RevenueReportResponseSchema = z.object({
  items: z.array(RevenueReportItemSchema),
  totalRevenue: z.string(),
  totalPayments: z.number().int().nonnegative(),
});
export type RevenueReportResponse = z.infer<typeof RevenueReportResponseSchema>;

// 2. Debt Aging Report
export const DebtAgingQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
});
export type DebtAgingQuery = z.infer<typeof DebtAgingQuerySchema>;

export const DebtAgingBucketSchema = z.object({
  studentCount: z.number().int().nonnegative(),
  totalDebt: z.string(),
});
export type DebtAgingBucket = z.infer<typeof DebtAgingBucketSchema>;

export const DebtAgingDebtorItemSchema = z.object({
  studentId: z.string().uuid(),
  studentName: z.string(),
  studentCode: z.number().int(),
  groupName: z.string().nullable(),
  debt: z.string(),
  daysOverdue: z.number().int().nonnegative(),
  bucket: z.enum(['fresh', 'overdue', 'critical']),
});
export type DebtAgingDebtorItem = z.infer<typeof DebtAgingDebtorItemSchema>;

export const DebtAgingResponseSchema = z.object({
  buckets: z.object({
    fresh: DebtAgingBucketSchema,
    overdue: DebtAgingBucketSchema,
    critical: DebtAgingBucketSchema,
  }),
  totalDebt: z.string(),
  totalDebtors: z.number().int().nonnegative(),
  debtors: z.array(DebtAgingDebtorItemSchema),
});
export type DebtAgingResponse = z.infer<typeof DebtAgingResponseSchema>;

// 3. Attendance Report
export const AttendanceReportQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  groupBy: z.enum(['group', 'teacher']).default('group'),
});
export type AttendanceReportQuery = z.infer<typeof AttendanceReportQuerySchema>;

export const AttendanceReportItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  totalLessons: z.number().int().nonnegative(),
  presentCount: z.number().int().nonnegative(),
  absentCount: z.number().int().nonnegative(),
  excusedCount: z.number().int().nonnegative(),
  lateCount: z.number().int().nonnegative(),
  attendancePercentBp: z.number().int().nonnegative(),
});
export type AttendanceReportItem = z.infer<typeof AttendanceReportItemSchema>;

export const AttendanceReportResponseSchema = z.object({
  items: z.array(AttendanceReportItemSchema),
  overallAttendancePercentBp: z.number().int().nonnegative(),
});
export type AttendanceReportResponse = z.infer<typeof AttendanceReportResponseSchema>;

// 4. Cohort Analysis Report
export const CohortReportQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  monthsCount: z.coerce.number().int().min(1).max(24).default(6),
});
export type CohortReportQuery = z.infer<typeof CohortReportQuerySchema>;

export const CohortRetentionPointSchema = z.object({
  monthIndex: z.number().int().nonnegative(),
  activeCount: z.number().int().nonnegative(),
  retentionPercentBp: z.number().int().nonnegative(),
});
export type CohortRetentionPoint = z.infer<typeof CohortRetentionPointSchema>;

export const CohortItemSchema = z.object({
  cohortMonth: z.string(),
  initialCount: z.number().int().nonnegative(),
  retention: z.array(CohortRetentionPointSchema),
});
export type CohortItem = z.infer<typeof CohortItemSchema>;

export const CohortReportResponseSchema = z.object({
  cohorts: z.array(CohortItemSchema),
});
export type CohortReportResponse = z.infer<typeof CohortReportResponseSchema>;

// 5. Leads Conversion Report
export const LeadsConversionReportQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export type LeadsConversionReportQuery = z.infer<typeof LeadsConversionReportQuerySchema>;

export const LeadsConversionSourceItemSchema = z.object({
  source: z.string(),
  totalLeads: z.number().int().nonnegative(),
  contactedCount: z.number().int().nonnegative(),
  trialCount: z.number().int().nonnegative(),
  wonCount: z.number().int().nonnegative(),
  conversionPercentBp: z.number().int().nonnegative(),
});
export type LeadsConversionSourceItem = z.infer<typeof LeadsConversionSourceItemSchema>;

export const LeadsConversionReportResponseSchema = z.object({
  bySource: z.array(LeadsConversionSourceItemSchema),
  totalLeads: z.number().int().nonnegative(),
  totalWon: z.number().int().nonnegative(),
  overallConversionPercentBp: z.number().int().nonnegative(),
});
export type LeadsConversionReportResponse = z.infer<typeof LeadsConversionReportResponseSchema>;

// 6. Teacher Performance Report
export const TeacherPerformanceReportQuerySchema = z.object({
  branchId: z.string().uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});
export type TeacherPerformanceReportQuery = z.infer<typeof TeacherPerformanceReportQuerySchema>;

export const TeacherPerformanceItemSchema = z.object({
  teacherId: z.string().uuid(),
  teacherName: z.string(),
  groupCount: z.number().int().nonnegative(),
  studentCount: z.number().int().nonnegative(),
  /** Davr ichida davomati belgilangan darsi boʻlmasa — `null`. */
  attendancePercentBp: z.number().int().nonnegative().nullable(),
  retentionPercentBp: z.number().int().nonnegative(),
  /** Baho qo'yilmagan bo'lsa — `null`. */
  averageGradeScoreBp: z.number().int().nonnegative().nullable(),
});
export type TeacherPerformanceItem = z.infer<typeof TeacherPerformanceItemSchema>;

export const TeacherPerformanceReportResponseSchema = z.object({
  items: z.array(TeacherPerformanceItemSchema),
});
export type TeacherPerformanceReportResponse = z.infer<
  typeof TeacherPerformanceReportResponseSchema
>;

// 7. Parent Digest (FR-RPT-2 Haftalik, FR-RPT-3 Oylik)
export const ParentDigestQuerySchema = z.object({
  studentId: z.string().uuid(),
  period: z.enum(['weekly', 'monthly']).default('weekly'),
});
export type ParentDigestQuery = z.infer<typeof ParentDigestQuerySchema>;

export const ParentDigestReportSchema = z.object({
  studentId: z.string().uuid(),
  studentName: z.string(),
  periodType: z.enum(['weekly', 'monthly']),
  periodFrom: z.string(),
  periodTo: z.string(),
  totalLessons: z.number().int().nonnegative(),
  attendedLessons: z.number().int().nonnegative(),
  /** Davrda belgilangan dars / baho bo'lmasa — `null` (100% yoki 0 ball deb ko'rsatilmaydi). */
  attendanceRatePercent: z.number().min(0).max(100).nullable(),
  /** Uy vazifasi o'rtachasi. */
  averageGrade: z.number().min(0).max(100).nullable(),
  /** Faollik o'rtachasi — alohida. */
  activityGrade: z.number().min(0).max(100).nullable(),
  comments: z.array(z.string()),
  /** `null` — soʻrovchi hisobni koʻra olmaydi (`billing.view` yoʻq, T-543). */
  paymentStatus: z
    .object({
      status: z.enum(['paid', 'pending', 'overdue']),
      debtAmount: z.string(),
      /** Muddati oʻtgan qismi (T-580): qolgani — hali toʻlash vaqti kelmagan. */
      overdueAmount: z.string(),
      nextDueDate: z.string().nullable(),
    })
    .nullable(),
  testResults: z.array(
    z.object({
      title: z.string(),
      score: z.number(),
      maxScore: z.number(),
      percent: z.number(),
    }),
  ),
  /** T-319 savol-javob: davrda o'tdi / belgilangan. */
  oral: z.object({ passed: z.number().int(), total: z.number().int() }).optional(),
  miniAppUrl: z.string().optional(),
});
export type ParentDigestReport = z.infer<typeof ParentDigestReportSchema>;
