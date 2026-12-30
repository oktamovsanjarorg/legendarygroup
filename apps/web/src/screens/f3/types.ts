/** F3 web ekranlari ko'rinish modellari (maket; W-19…W-27, W-30, W-35). */

// W-19: Testlar
/** W-19: /tests?groupId (ro'yxat). */
export interface TestItem {
  id: string;
  title: string;
  date: string;
  maxScore: number;
  status: 'published' | 'draft';
  /** Onlayn test telefondagi ilovada boshqariladi (ADR 0013). */
  online?: boolean;
}

/** Test natijasi (foiz — serverdan). */
export interface TestResultRow {
  id: string;
  studentName: string;
  studentCode: number | null;
  score: number;
  percent: number;
}

/** Excel import preview qatori: mos kelgan / taklif (tasdiq kerak) / mos kelmagan. */
export interface ImportRow {
  key: string;
  rowNumber: number;
  kind: 'matched' | 'suggested' | 'unmatched';
  raw: string;
  studentId: string | null;
  studentName: string | null;
  score: number | null;
  note: string | null;
}

// W-20: E'lonlar
export type { AnnouncementStatus, AnnouncementTargetType } from '@lg/contracts';
import type { AnnouncementStatus, AnnouncementTargetType } from '@lg/contracts';

/** W-20: /announcements (yig'indilar — serverdan). */
export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  target: AnnouncementTargetType;
  targetName: string | null;
  author: string;
  date: Date;
  status: AnnouncementStatus;
  total: number;
  sent: number;
  failed: number;
  blocked: number;
}

// W-21: Murojaatlar
export type { TicketPriority, TicketStatus } from '@lg/contracts';
import type { TicketPriority, TicketStatus } from '@lg/contracts';

/** W-21: /tickets ro'yxati (xabarlarsiz). */
export interface TicketItem {
  id: string;
  senderName: string;
  senderPhone: string | null;
  studentName: string | null;
  topic: string;
  status: TicketStatus;
  priority: TicketPriority;
  assignedName: string | null;
  lastAt: Date;
}

export interface TicketMessage {
  id: string;
  sender: string;
  isStaff: boolean;
  text: string;
  at: Date;
}

// W-22: Yetib bormagan xabarlar
// W-22: /notifications/undelivered. Sabab: bloklangan / Telegram yo'q / yuborish xatosi.
export type FailedMessageType = NotificationType;
export type FailedMessageReason = 'blocked' | 'notLinked' | 'error';

export interface FailedMessageItem {
  id: string;
  recipientName: string;
  type: FailedMessageType;
  reason: FailedMessageReason;
  /** Xom xato matni (faqat `error` uchun, maslahat sifatida). */
  detail: string | null;
  attempts: number;
  date: Date;
}

// W-23: Xarajatlar
/** FR-FIN-1 kategoriyalari — API bilan bir xil (`@lg/contracts`). */
export type { ExpenseCategory } from '@lg/contracts';
import type { ExpenseCategory, NotificationType } from '@lg/contracts';

export interface ExpenseItem {
  id: string;
  date: Date;
  category: ExpenseCategory;
  description: string;
  amount: bigint;
  /** Chek fayli bor (FR-FIN-1). */
  hasReceipt: boolean;
  author: string;
}

// W-24: P&L
export interface PnlMonthRow {
  month: string;
  revenue: bigint;
  payroll: bigint;
  operational: bigint;
  totalExpenses: bigint;
  netProfit: bigint;
  marginPercent: number;
}

// W-25: Oyliklar (hisob bir butun: qoralama → tasdiqlangan → to'langan, BR-27)
export type PayrollStatus = 'draft' | 'approved' | 'paid';
export type PayrollLineKind =
  'fixed' | 'percent' | 'per_lesson' | 'bonus' | 'penalty' | 'advance' | 'adjustment';

export interface PayrollRow {
  id: string;
  staffName: string;
  /** Server yig'indilari (UI pul qo'shmaydi). */
  earned: bigint;
  extras: bigint;
  advances: bigint;
  total: bigint;
  lines: readonly { kind: PayrollLineKind; amount: bigint; note: string | null }[];
}

// W-26: Hisobotlar (API: /reports/*). Foizlar — bazis punktdan, faqat ko'rsatish.
export interface ReportRevenueRow {
  id: string;
  name: string;
  students: number;
  payments: number;
  revenue: bigint;
}

export type ReportAgingBucket = 'fresh' | 'overdue' | 'critical';
export interface ReportAgingRow {
  bucket: ReportAgingBucket;
  count: number;
  debt: bigint;
}

export interface ReportAttendanceRow {
  id: string;
  name: string;
  lessons: number;
  present: number;
  absent: number;
  percent: number;
}

export interface ReportConversionRow {
  source: string;
  total: number;
  contacted: number;
  trial: number;
  won: number;
  percent: number;
}

export interface ReportTeacherRow {
  id: string;
  teacher: string;
  groups: number;
  students: number;
  /** Davomati belgilangan darsi yoʻq — `null`. */
  attendancePercent: number | null;
  retentionPercent: number;
  /** Baho qo'yilmagan — `null`. */
  avgGrade: number | null;
}

/** KPI — server yigʻindilari; ruxsat yoʻq boʻlsa `null`. */
export interface ReportKpi {
  revenue: bigint | null;
  attendancePercent: number | null;
  debtors: number | null;
  conversionPercent: number | null;
}

// W-27: Prognozlar (API: /forecasts/*). Pul — bigint, hisob serverda.
export interface ForecastMonth {
  month: string;
  lower: bigint;
  expected: bigint;
  upper: bigint;
}

export type ChurnFactor = 'attendance_drop' | 'payment_delay' | 'grade_drop' | 'bot_unresponsive';

export interface ChurnStudentItem {
  id: string;
  name: string;
  group: string | null;
  riskScore: number;
  /** Ball qo'shgan omillar (eng kattasi birinchi). */
  factors: readonly { factor: ChurnFactor; score: number }[];
}

export interface OccupancyItem {
  id: string;
  group: string;
  capacity: number;
  active: number;
  occupancyPercent: number;
  projectedChurn: number;
  projectedPercent: number;
}

// W-30: Audit
export type AuditModule = 'finance' | 'students' | 'attendance' | 'system';
export type AuditAction = 'create' | 'update' | 'delete' | 'login' | 'other';

export interface AuditDiffItem {
  field: string;
  before: string;
  after: string;
}

export interface AuditLogItem {
  id: string;
  timestamp: Date;
  userName: string;
  userRole: string;
  module: AuditModule;
  action: AuditAction;
  target: string;
  ip: string;
  diff?: readonly AuditDiffItem[];
}

export interface SuspiciousActivityItem {
  id: string;
  title: string;
  description: string;
  riskLevel: 'high' | 'medium';
  timestamp: Date;
  userName: string;
}

export interface StaffActivityItem {
  staffName: string;
  role: string;
  paymentsCount: number;
  approvalsCount: number;
  avgResponseTime: string;
}

// W-35: Landing
/** W-35: `GET /public/courses` dan. */
export interface LandingCourseItem {
  id: string;
  title: string;
  description: string | null;
  durationMonths: number | null;
  pricePerMonth: bigint;
}
