import { describe, expect, it } from 'vitest';
import {
  afterQuietHours,
  canEditAttendance,
  isAdvanceNotice,
  isNoticeFresh,
  shouldNotifyAbsenceOrLate,
  teacherEditUntil,
} from './attendance.policy.js';

describe('BR-30 canEditAttendance', () => {
  const teacher = (lessonDate: string, now: string) =>
    canEditAttendance({ lessonDate, hasEditPastPermission: false, now: new Date(now) });

  it('BR-30: ustoz — 25-dekabr darsi 28-dekabr oxirigacha ochiq', () => {
    expect(teacher('2026-12-25', '2026-12-25T10:00:00+05:00')).toEqual({
      allowed: true,
      past: false,
    });
    expect(teacher('2026-12-25', '2026-12-28T23:59:00+05:00')).toEqual({
      allowed: true,
      past: true,
    });
    expect(teacher('2026-12-25', '2026-12-29T00:00:00+05:00')).toEqual({
      allowed: false,
      past: true,
      reason: 'ATTENDANCE_LOCKED_PAST',
    });
  });

  it('BR-30, BR-2: yopilgan oy ustozga yopiq — muddat dars oyining oxiridan oshmaydi', () => {
    expect(teacherEditUntil('2026-12-28')).toBe('2026-12-31');
    expect(teacherEditUntil('2026-12-30')).toBe('2026-12-31');
    expect(teacherEditUntil('2027-02-27')).toBe('2027-02-28');
    expect(teacherEditUntil('2028-02-27')).toBe('2028-02-29');
    expect(teacher('2026-12-31', '2027-01-01T00:00:00+05:00').allowed).toBe(false);
  });

  it('BR-30: administrator va direktor — istalgan oʻtgan kun; hali boʻlmagan kun — hech kim', () => {
    const now = new Date('2026-12-26T10:00:00+05:00');
    const staff = (lessonDate: string) =>
      canEditAttendance({ lessonDate, hasEditPastPermission: true, now });
    expect(staff('2026-10-01')).toEqual({ allowed: true, past: true });
    expect(staff('2026-12-27')).toEqual({
      allowed: false,
      past: false,
      reason: 'ATTENDANCE_FUTURE',
    });
  });
});

describe('BR-31, BR-10 shouldNotifyAbsenceOrLate', () => {
  it('kelmadi (absent) uchun xabar yuboriladi', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'absent' }, 15)).toBe(true);
  });

  it('keldi (present) yoki sababli (excused) uchun xabar yuborilmaydi', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'present' }, 15)).toBe(false);
    expect(shouldNotifyAbsenceOrLate({ status: 'excused' }, 15)).toBe(false);
  });

  it('15 daqiqadan kam kechikish uchun xabar yuborilmaydi (BR-10)', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 10 }, 15)).toBe(false);
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 14 }, 15)).toBe(false);
  });

  it('15 daqiqa va undan koʻp kechikish uchun xabar yuboriladi (BR-10)', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 15 }, 15)).toBe(true);
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 25 }, 15)).toBe(true);
  });

  it('BR-10: chegara sozlamadan — 10 daqiqa boʻlsa 12 daqiqalik kechikish xabar qilinadi', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 12 }, 10)).toBe(true);
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 9 }, 10)).toBe(false);
  });
});

describe('BR-31a sokin soat, eski dars va oldindan aytish', () => {
  const at = (iso: string) => new Date(`${iso}+05:00`);

  it('kunduzi — darhol; 22:00 dan keyin — ertasi 08:00; tongda — shu kuni 08:00', () => {
    expect(afterQuietHours(at('2026-12-26T21:59:00'))).toEqual(at('2026-12-26T21:59:00'));
    expect(afterQuietHours(at('2026-12-26T08:00:00'))).toEqual(at('2026-12-26T08:00:00'));
    expect(afterQuietHours(at('2026-12-26T22:00:00'))).toEqual(at('2026-12-27T08:00:00'));
    expect(afterQuietHours(at('2026-12-31T23:59:00'))).toEqual(at('2027-01-01T08:00:00'));
    expect(afterQuietHours(at('2026-12-26T00:03:00'))).toEqual(at('2026-12-26T08:00:00'));
    expect(afterQuietHours(at('2026-12-26T07:59:00'))).toEqual(at('2026-12-26T08:00:00'));
  });

  it('bugungi va kechagi dars uchun soʻraladi, eskisi uchun — yoʻq', () => {
    const now = at('2026-12-26T00:30:00');
    expect(isNoticeFresh('2026-12-26', now)).toBe(true);
    expect(isNoticeFresh('2026-12-25', now)).toBe(true);
    expect(isNoticeFresh('2026-12-24', now)).toBe(false);
  });

  it('FR-ATT-7: faqat dars boshlanguncha aytilgani — oldindan', () => {
    const lesson = { date: '2026-12-26', startTime: '15:00:00' };
    expect(isAdvanceNotice(at('2026-12-26T14:59:00'), lesson)).toBe(true);
    expect(isAdvanceNotice(at('2026-12-26T15:00:00'), lesson)).toBe(false);
  });
});
