import type {
  AttendanceReportResponse,
  DebtAgingResponse,
  RevenueReportResponse,
} from '@lg/contracts';

export const revenueReport: RevenueReportResponse = {
  items: [
    {
      id: '2026-11',
      name: '2026-11',
      totalRevenue: '42500000',
      paymentCount: 96,
      studentCount: 90,
    },
    { id: 'unassigned', name: '', totalRevenue: '-150000', paymentCount: 0, studentCount: 0 },
  ],
  totalRevenue: '42350000',
  totalPayments: 96,
};

export const debtReport: DebtAgingResponse = {
  buckets: {
    fresh: { studentCount: 1, totalDebt: '400000' },
    overdue: { studentCount: 0, totalDebt: '0' },
    critical: { studentCount: 1, totalDebt: '800000' },
  },
  totalDebt: '1200000',
  totalDebtors: 2,
  debtors: [
    {
      studentId: 's1',
      studentName: 'Karimov Ali',
      studentCode: 101,
      groupName: 'MATH-01',
      debt: '400000',
      daysOverdue: 0,
      bucket: 'fresh',
    },
    {
      studentId: 's2',
      studentName: 'Soliyeva Lola',
      studentCode: 102,
      groupName: null,
      debt: '800000',
      daysOverdue: 45,
      bucket: 'critical',
    },
  ],
};

export const attendanceReport: AttendanceReportResponse = {
  items: [
    {
      id: 'g1',
      name: 'MATH-01',
      totalLessons: 12,
      presentCount: 90,
      lateCount: 6,
      absentCount: 10,
      excusedCount: 2,
      attendancePercentBp: 8611,
    },
  ],
  overallAttendancePercentBp: 8611,
};
