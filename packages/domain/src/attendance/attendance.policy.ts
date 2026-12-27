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

/** Ota-onaga tuzatilgan davomat xabari shu soatlarda yuborilmaydi (Toshkent). */
const NIGHT_FROM = 21;
const NIGHT_TO = 8;

/** BR-31: `at` tunga tushsa — ertalab 08:00 gacha kutiladigan vaqt (ms); kunduzi — 0. */
export function nightDelayMs(at: Date): number {
  const day = formatDateToYmd(at);
  const hour = (at.getTime() - tashkentInstant(day).getTime()) / 3_600_000;
  if (hour >= NIGHT_TO && hour < NIGHT_FROM) return 0;
  const morning = tashkentInstant(hour < NIGHT_TO ? day : addDays(day, 1), `0${NIGHT_TO}:00`);
  return morning.getTime() - at.getTime();
}
