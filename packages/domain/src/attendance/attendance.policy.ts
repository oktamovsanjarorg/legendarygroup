import type { AttendanceStatus, RoleCode } from '@lg/contracts';
import { formatDateToYmd } from '../clock.js';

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
