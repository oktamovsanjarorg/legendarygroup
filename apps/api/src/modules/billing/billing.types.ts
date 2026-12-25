import type { GroupStatus } from '@lg/contracts';

export interface ActiveEnrollmentInfo {
  enrollmentId: string;
  studentId: string;
  groupId: string;
  startDate: string;
  endDate: string | null;
  discountPercent: number | null;
  /** T-532: kelgan oyi to'liq hisoblanadi (BR-3). */
  firstMonthFull: boolean;
  monthlyPrice: bigint;
  groupName: string;
  groupStatus: GroupStatus;
}

export interface OpenLineInfo {
  id: string;
  invoiceId: string;
  period: string;
  dueDate: string;
  amount: bigint;
  allocated: bigint;
  outstanding: bigint;
}
