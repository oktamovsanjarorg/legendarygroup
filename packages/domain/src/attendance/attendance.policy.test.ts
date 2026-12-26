import { describe, expect, it } from 'vitest';
import {
  canEditAttendance,
  nightDelayMs,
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

describe('BR-31 nightDelayMs — tuzatilgan davomat xabari tunda ketmaydi', () => {
  const hours = (iso: string) => nightDelayMs(new Date(iso)) / 3_600_000;

  it('21:00–08:00 — ertalab 08:00 gacha; kunduzi — darhol', () => {
    expect(hours('2026-12-26T08:00:00+05:00')).toBe(0);
    expect(hours('2026-12-26T20:59:00+05:00')).toBe(0);
    expect(hours('2026-12-26T21:00:00+05:00')).toBe(11);
    expect(hours('2026-12-31T23:30:00+05:00')).toBe(8.5);
    expect(hours('2026-12-26T00:00:00+05:00')).toBe(8);
    expect(hours('2026-12-26T07:30:00+05:00')).toBe(0.5);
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
