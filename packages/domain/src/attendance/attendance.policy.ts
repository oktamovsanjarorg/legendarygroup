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
  reason?: 'ATTENDANCE_LOCKED_PAST' | 'ATTENDANCE_FUTURE' | 'ATTENDANCE_MONTH_CLOSED';
}

/**
 * BR-30 Davomatni oʻzgartirish qoidasi:
 * - Ustoz: faqat dars kuni 23:59:59 gacha.
 * - Admin/Director (attendance.edit_past): dars kunidan keyin ham, lekin sabab (changeReason) bilan.
 * - Yopilgan (o'tgan) oy — faqat Director; Admin — tasdiqlash so'rovi (`attendance_edit`, 02 §5).
 */
export function canEditAttendance(params: CanEditAttendanceParams): CanEditAttendanceResult {
  const { lessonDate, userRole, hasEditPastPermission, now } = params;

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
    if (lessonDate.slice(0, 7) < today.slice(0, 7) && userRole !== 'director')
      return { allowed: false, requiresReason: true, reason: 'ATTENDANCE_MONTH_CLOSED' };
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
 * - Kech qoldi (late) -> faqat kechikish >= 15 daqiqa bo'lsa xabar yuboriladi
 */
export function shouldNotifyAbsenceOrLate(item: {
  status: AttendanceStatus;
  lateMinutes?: number | null;
}): boolean {
  if (item.status === 'absent') return true;
  if (item.status === 'late' && (item.lateMinutes ?? 0) >= 15) return true;
  return false;
}

/**
 * BR-31: davomat o'zgarganda qaysi xabar —
 * - `schedule`: kelmadi yoki kech ≥ 15 daq (BR-10) — tuzatish oynasidan keyin xabar;
 * - `correct`: avval «kelmadi»/«kech» bo'lgan, endi bola darsda bo'lgani ma'lum (keldi yoki
 *   kech, «kelmadi» dan keyin) — xabar ketgan bo'lsa, tuzatish xabari;
 * - `none`: boshqa hollar (sababli ham — bola darsda bo'lmagan).
 */
export function attendanceNoticeAction(e: {
  status: AttendanceStatus;
  previousStatus: AttendanceStatus | null;
  lateMinutes?: number | null;
}): 'schedule' | 'correct' | 'none' {
  const attended = e.status === 'present' || e.status === 'late';
  if (e.previousStatus === 'absent' && attended) return 'correct';
  if (e.previousStatus === 'late' && e.status === 'present') return 'correct';
  return shouldNotifyAbsenceOrLate(e) ? 'schedule' : 'none';
}
