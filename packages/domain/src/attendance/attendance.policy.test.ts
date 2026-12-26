import { describe, expect, it } from 'vitest';
import {
  afterQuietHours,
  canEditAttendance,
  isAdvanceNotice,
  isNoticeFresh,
  shouldNotifyAbsenceOrLate,
} from './attendance.policy.js';

describe('BR-30 canEditAttendance', () => {
  const now = new Date('2026-11-13T15:00:00Z'); // Bugun: 2026-11-13

  it('ustoz bugungi dars davomatini oʻzgartira oladi (sababsiz)', () => {
    const res = canEditAttendance({
      lessonDate: '2026-11-13',
      userRole: 'teacher',
      hasEditPastPermission: false,
      now,
    });
    expect(res.allowed).toBe(true);
    expect(res.requiresReason).toBe(false);
  });

  it('ustoz oʻtgan kungi dars davomatini oʻzgartira olmaydi (ATTENDANCE_LOCKED_PAST)', () => {
    const res = canEditAttendance({
      lessonDate: '2026-11-12',
      userRole: 'teacher',
      hasEditPastPermission: false,
      now,
    });
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe('ATTENDANCE_LOCKED_PAST');
  });

  it('admin oʻtgan kungi dars davomatini oʻzgartira oladi (sabab talab qilinadi)', () => {
    const res = canEditAttendance({
      lessonDate: '2026-11-10',
      userRole: 'admin',
      hasEditPastPermission: true,
      now,
    });
    expect(res.allowed).toBe(true);
    expect(res.requiresReason).toBe(true);
  });

  it('hali boʻlmagan kun belgilanmaydi (admin ham)', () => {
    const res = canEditAttendance({
      lessonDate: '2026-11-14',
      userRole: 'admin',
      hasEditPastPermission: true,
      now,
    });
    expect(res).toEqual({ allowed: false, requiresReason: false, reason: 'ATTENDANCE_FUTURE' });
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
