import {
  GUARDIAN_NOTICE_TYPES,
  type PublicSettings,
  STUDENT_NOTICE_TYPES,
  type SystemSettings,
} from '@lg/contracts';

export interface SystemSettingsResponse extends Omit<SystemSettings, 'penaltyConfig'> {
  penaltyConfig: Omit<SystemSettings['penaltyConfig'], 'penaltyPerLesson'> & {
    penaltyPerLesson: string;
  };
}

export function toSystemSettingsResponse(s: SystemSettings): SystemSettingsResponse {
  return {
    ...s,
    penaltyConfig: {
      ...s.penaltyConfig,
      penaltyPerLesson: s.penaltyConfig.penaltyPerLesson.toString(),
    },
  };
}

export function toPublicSettings(s: SystemSettings): Omit<PublicSettings, 'botUrl'> {
  return {
    centerInfo: s.centerInfo,
    paymentCards: s.paymentCards,
    billingDueDay: s.billingDueDay,
  };
}

export const SETTINGS_AUDIT_KEYS = [
  'centerInfo',
  'paymentCards',
  'billingDueDay',
  'penaltyConfig',
  'notificationTimes',
  'absenceNoticeWindowMinutes',
  'adminDiscountLimitPercent',
] as const;

/** «Kim nima qildi»da har xabar turi alohida qator: `notice.guardian.attendance_late: true → false`. */
export const NOTICE_AUDIT_KEYS = [
  ...STUDENT_NOTICE_TYPES.map((x) => `notice.student.${x}`),
  ...GUARDIAN_NOTICE_TYPES.map((x) => `notice.guardian.${x}`),
  'notice.weeklyReportDay',
];

export function auditView(
  plain: Record<string, unknown>,
  { notices: n }: SystemSettings,
): Record<string, unknown> {
  return {
    ...plain,
    ...Object.fromEntries(
      STUDENT_NOTICE_TYPES.map((x) => [`notice.student.${x}`, n.student[x] ?? true]),
    ),
    ...Object.fromEntries(
      GUARDIAN_NOTICE_TYPES.map((x) => [`notice.guardian.${x}`, n.guardian[x] ?? true]),
    ),
    'notice.weeklyReportDay': n.weeklyReportDay,
  };
}
