import {
  type ApprovalRequest as ApiApproval,
  DiscountPayloadSchema,
  type DirectorDashboardKpi,
  type PaymentSubmission,
  type StudentListRow,
} from '@lg/contracts';
import { approvalAmount, approvalDay, approvalRows } from '@lg/i18n';
import type { ApprovalRequest } from '../screens/staff/approvals.js';
import type { StaffKpi } from '../screens/staff/dashboard.js';
import type { QueueItem } from '../screens/staff/review.js';
import type { StudentHit } from '../screens/staff/search.js';

export const staffKpi = (k: DirectorDashboardKpi, canDecide: boolean): StaffKpi => ({
  revenue: BigInt(k.revenueToday),
  revenueYesterday: BigInt(k.revenueYesterday),
  attendancePercent: k.attendance,
  absentToday: k.absentToday,
  queue: k.queue,
  // Tasdiqlash so'rovlari — faqat qaror qila oladiganga (approval.decide).
  approvals: canDecide ? k.approvals : undefined,
  lessons: k.todayLessons.filter((l) => l.status !== 'cancelled').length,
  marked: k.todayLessons.filter((l) => l.status === 'marked').length,
  unmarkedList: k.todayLessons
    .filter((l) => l.status === 'unmarked')
    .map((l) => ({
      id: l.id,
      group: l.group,
      time: l.start.slice(0, 5),
      teacher: l.teacher,
      room: l.room,
    })),
});

const DAY_MS = 86_400_000;

/** BR-15: shu o'quvchi, shu summa, 24 soat ichida boshqa chek — ogohlantirish (bloklamaydi). */
function duplicateOf(s: PaymentSubmission, all: readonly PaymentSubmission[]) {
  const at = Date.parse(s.createdAt);
  const twin = all.find(
    (o) =>
      o.id !== s.id &&
      o.studentId === s.studentId &&
      o.amountClaimed === s.amountClaimed &&
      Math.abs(Date.parse(o.createdAt) - at) < DAY_MS,
  );
  return twin
    ? { sentAt: new Date(twin.createdAt), amount: BigInt(twin.amountClaimed) }
    : undefined;
}

export const queueItem = (
  s: PaymentSubmission,
  all: readonly PaymentSubmission[],
  imageUrl: string,
  meId: string,
): QueueItem => ({
  id: s.id,
  studentId: s.studentId,
  imageUrl,
  studentName: s.studentName ?? '',
  groupName: s.groupName ?? '',
  guardianName: s.guardianName ?? '',
  amount: BigInt(s.amountClaimed),
  comment: s.comment ?? undefined,
  sentAt: new Date(s.createdAt),
  duplicateOf: duplicateOf(s, all),
  // Yumshoq lock (5 daq): boshqa Admin ochib turibdi.
  lockedBy:
    s.reviewLockedBy &&
    s.reviewLockedBy !== meId &&
    s.reviewLockedUntil &&
    Date.parse(s.reviewLockedUntil) > Date.now()
      ? (s.reviewLockedByName ?? '')
      : undefined,
});

function discountOf(a: ApiApproval) {
  const parsed = a.type === 'discount' ? DiscountPayloadSchema.safeParse(a.payload) : null;
  return parsed?.success ? parsed.data : null;
}

export const approvalRequest = (a: ApiApproval): ApprovalRequest => ({
  id: a.id,
  type: a.type,
  requestedBy: a.requestedByName ?? '',
  reason: a.reason,
  summary: {
    who: [a.subject?.studentName, a.subject?.groupName].filter(Boolean).join(' · '),
    what: [approvalAmount(a), approvalDay(a)].filter(Boolean).join(' · '),
  },
  details: approvalRows(a),
  student: a.subject?.studentName
    ? {
        id: a.subject.studentId ?? null,
        name: a.subject.studentName,
        group: a.subject.groupName,
      }
    : null,
  discount: discountOf(a),
  expiresAt: new Date(a.expiresAt),
});

export const studentHit = (s: StudentListRow, debt: bigint): StudentHit => ({
  id: s.id,
  code: `LG-${s.code}`,
  name: s.fullName,
  phone: s.guardian?.phone ?? s.phone ?? '',
  groups: s.groups.map((g) => g.name),
  debt,
  course: s.course,
  frozen: s.frozen,
  telegram: s.telegram ?? false,
  guardianTelegram: s.guardianTelegram ?? false,
  month: null,
});
