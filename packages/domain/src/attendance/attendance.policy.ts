import type { AttendanceStatus, RoleCode } from '@lg/contracts';
import { formatDateToYmd, tashkentInstant } from '../clock.js';
import { addDays } from '../policies/index.js';

export interface CanEditAttendanceParams {
  lessonDate: string; // YYYY-MM-DD
  userRole: RoleCode;
  hasEditPastPermission: boolean;
  now: Date;
}

export interface CanEditAttendanceResult {
  allowed: boolean;
  requiresReason: boolean;
  reason?: 'ATTENDANCE_LOCKED_PAST' | 'ATTENDANCE_FUTURE';
}

/**
 * BR-30 Davomatni oʻzgartirish qoidasi:
 * - Ustoz: faqat dars kuni 23:59:59 gacha.
 * - Admin/Director (attendance.edit_past): dars kunidan keyin ham, lekin sabab (changeReason) bilan.
 */
export function canEditAttendance(params: CanEditAttendanceParams): CanEditAttendanceResult {
  const { lessonDate, hasEditPastPermission, now } = params;

  const today = formatDateToYmd(now); // Toshkent kuni (UTC emas)

  // Hali bo'lmagan kun — belgilanmaydi (oldindan sabab — absence_notices).
  if (lessonDate > today)
    return { allowed: false, requiresReason: false, reason: 'ATTENDANCE_FUTURE' };

  // Dars kuni 23:59 gacha
  if (lessonDate === today) {
    return { allowed: true, requiresReason: false };
  }

  // O'tgan kunlar:
  if (hasEditPastPermission) {
    return { allowed: true, requiresReason: true };
  }

  return {
    allowed: false,
    requiresReason: false,
    reason: 'ATTENDANCE_LOCKED_PAST',
  };
}

/**
 * BR-31, BR-10 "Kelmadi / kech qoldi" xabari qoidasi:
 * - Kelmadi (absent) -> xabar yuboriladi
 * - Kech qoldi (late) -> kechikish sozlamadagi chegaradan (standart 15 daqiqa) kam bo'lmasa
 */
export function shouldNotifyAbsenceOrLate(
  item: { status: AttendanceStatus; lateMinutes?: number | null },
  lateThresholdMin: number,
): boolean {
  if (item.status === 'absent') return true;
  return item.status === 'late' && (item.lateMinutes ?? 0) >= lateThresholdMin;
}

/** BR-31a sokin soat (Toshkent): davomat xabari va «Nega kelmadi?» faqat 08:00–22:00 da ketadi. */
export const QUIET_FROM_HOUR = 22;
export const QUIET_TO_HOUR = 8;

/** `at` sokin soatga tushsa — eng yaqin 08:00, aks holda oʻzi. */
export function afterQuietHours(at: Date): Date {
  const day = formatDateToYmd(at);
  const hour = Math.floor((at.getTime() - tashkentInstant(day).getTime()) / 3_600_000);
  if (hour >= QUIET_TO_HOUR && hour < QUIET_FROM_HOUR) return at;
  const morning = `${String(QUIET_TO_HOUR).padStart(2, '0')}:00`;
  return tashkentInstant(hour < QUIET_TO_HOUR ? day : addDays(day, 1), morning);
}

/**
 * BR-31a: eski darsning davomati qoʻlda tuzatilsa hech kimga xabar ketmaydi — faqat bugungi va
 * kechagi dars (kechqurun belgilangani ertalab yetadi).
 */
export function isNoticeFresh(lessonDate: string, now: Date): boolean {
  return lessonDate >= addDays(formatDateToYmd(now), -1);
}

/** BR-31a: takror soʻrov faqat soʻralgan kundan keyin va shu necha kun ichida. */
export const REASK_MAX_DAYS = 3;

/**
 * FR-ATT-7: oldindan aytilgan sabab — dars boshlanguncha berilgan boʻlsa «Sababli».
 * Keyin aytilgani — sabab, lekin holat «Kelmadi»ligicha qoladi.
 */
export function isAdvanceNotice(noticeAt: Date, lesson: { date: string; startTime: string }) {
  return noticeAt.getTime() < tashkentInstant(lesson.date, lesson.startTime).getTime();
}
