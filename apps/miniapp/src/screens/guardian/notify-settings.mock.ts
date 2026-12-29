import { CHILD_NOTIFICATION_TYPES, type ChildNotificationSettings } from '@lg/contracts';

const TITLES: Record<(typeof CHILD_NOTIFICATION_TYPES)[number], string> = {
  attendance_late: 'Darsga kechikdi',
  test_results_published: 'Test natijasi',
  test_result_changed: 'Test natijasi tuzatildi',
  grade_recorded: 'Ustoz izohi',
  billing_reminder: 'Toʻlov muddati eslatmasi',
  weekly_parent_report: 'Haftalik xulosa',
  monthly_parent_report: 'Oylik hisobot',
};

const prefs = (off: readonly string[]) =>
  CHILD_NOTIFICATION_TYPES.map((type) => ({
    type,
    enabled: !off.includes(type),
    titleUz: TITLES[type],
  }));

/** T-266: ikki farzand, Alining baholari oʻchirilgan. */
export const NOTIFY_SETTINGS: ChildNotificationSettings = {
  weeklyReportDay: 7,
  children: [
    { studentId: 'c1', studentName: 'Ali', preferences: prefs(['grade_recorded']) },
    { studentId: 'c2', studentName: 'Laylo', preferences: prefs([]) },
  ],
};
