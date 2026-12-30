import type { AttendanceStatus } from '@lg/contracts';
import { formatDateToYmd, tashkentInstant } from '../clock.js';
import { addDays } from '../policies/index.js';

/** BR-30: ustoz davomatni dars kunidan keyin shuncha kun tuzata oladi. */
export const ATTENDANCE_EDIT_DAYS = 3;

export interface CanEditAttendanceParams {
  lessonDate: string; // YYYY-MM-DD
  hasEditPastPermission: boolean;
  now: Date;
}

export interface CanEditAttendanceResult {
  allowed: boolean;
  /** O'tgan kun tuzatishi — auditda alohida amal (`attendance.edit_past`). */
  past: boolean;
  reason?: 'ATTENDANCE_LOCKED_PAST' | 'ATTENDANCE_FUTURE';
}

const monthEnd = (ymd: string): string =>
  addDays(`${addDays(`${ymd.slice(0, 7)}-28`, 4).slice(0, 7)}-01`, -1);

/**
 * BR-30: ustoz uchun oxirgi kun (shu kun 23:59 gacha) — dars kuni + 3 kun, lekin dars oyining
 * oxiridan oshmaydi: oy 1-sanada yopiladi (BR-2), yopilgan oy davomatini faqat xodim tuzatadi.
 */
export function teacherEditUntil(lessonDate: string): string {
  const last = addDays(lessonDate, ATTENDANCE_EDIT_DAYS);
  const end = monthEnd(lessonDate);
  return last < end ? last : end;
}

/**
 * BR-30 Davomatni oʻzgartirish: ustoz — `teacherEditUntil` gacha; Admin/Director
 * (attendance.edit_past) — keyin ham. Sabab ixtiyoriy. Hali boʻlmagan kun — hech kimga.
 */
export function canEditAttendance(params: CanEditAttendanceParams): CanEditAttendanceResult {
  const { lessonDate, hasEditPastPermission, now } = params;
  const today = formatDateToYmd(now); // Toshkent kuni (UTC emas)
  // Oldindan sabab — absence_notices.
  if (lessonDate > today) return { allowed: false, past: false, reason: 'ATTENDANCE_FUTURE' };
  const past = lessonDate < today;
  if (hasEditPastPermission || today <= teacherEditUntil(lessonDate))
    return { allowed: true, past };
  return { allowed: false, past, reason: 'ATTENDANCE_LOCKED_PAST' };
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

/** `at` sokin soat (22:00–08:00, Toshkent) ichidami. */
export const isQuietHour = (at: Date): boolean => afterQuietHours(at).getTime() !== at.getTime();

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
