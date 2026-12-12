export const PERMISSIONS = [
  // Staff & system
  'staff.manage',
  'staff.permissions',
  'settings.manage',
  'audit.view',

  // Organization
  'course.manage',
  'group.manage',
  'group.view',
  'lesson.manage',

  // Students
  'student.manage',
  'student.view',
  'student.delete',
  'lead.manage',

  // Attendance & grading
  'attendance.mark',
  'attendance.edit_past',
  'absence.notify',
  'grade.write',
  'test.manage',
  'results.view',

  // Payments & billing
  'payment.create',
  'payment.submit',
  'payment.review',
  'payment.reverse',
  'payment.refund',
  'discount.grant',
  'penalty.waive',
  'debt.write_off',
  'billing.view',
  'cash.close',

  // Finance & payroll
  'expense.manage',
  'finance.view',
  'payroll.manage',
  'payroll.view_own',

  // Communication
  'announcement.send',
  'ticket.handle',
  'ticket.create',
  'chat.handle',
  'chat.handle_own',
  'chat.write',

  // Statistics & approvals
  'stats.operational',
  'approval.decide',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

/** DB'dagi `text` qiymatni tekshirib toraytirish (`as` o'rniga). */
export const isPermission = (v: string): v is Permission =>
  (PERMISSIONS as readonly string[]).includes(v);
