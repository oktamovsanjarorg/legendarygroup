import { describe, expect, it } from 'vitest';
import {
  attendanceNoticeAction,
  canEditAttendance,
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
    expect(shouldNotifyAbsenceOrLate({ status: 'absent' })).toBe(true);
  });

  it('keldi (present) yoki sababli (excused) uchun xabar yuborilmaydi', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'present' })).toBe(false);
    expect(shouldNotifyAbsenceOrLate({ status: 'excused' })).toBe(false);
  });

  it('15 daqiqadan kam kechikish uchun xabar yuborilmaydi (BR-10)', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 10 })).toBe(false);
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 14 })).toBe(false);
  });

  it('15 daqiqa va undan koʻp kechikish uchun xabar yuboriladi (BR-10)', () => {
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 15 })).toBe(true);
    expect(shouldNotifyAbsenceOrLate({ status: 'late', lateMinutes: 25 })).toBe(true);
  });
});

describe('BR-30 / 02 §5: yopilgan oy davomati — Admin Director tasdigʻi bilan', () => {
  const now = new Date('2026-12-06T10:00:00+05:00');

  it('BR-30: Admin oʻtgan oy darsini toʻgʻridan-toʻgʻri oʻzgartirmaydi — soʻrov', () => {
    expect(
      canEditAttendance({
        lessonDate: '2026-11-30',
        userRole: 'admin',
        hasEditPastPermission: true,
        now,
      }),
    ).toEqual({ allowed: false, requiresReason: true, reason: 'ATTENDANCE_MONTH_CLOSED' });
  });

  it('BR-30: Admin joriy oyning oʻtgan kunini sabab bilan oʻzgartiradi', () => {
    expect(
      canEditAttendance({
        lessonDate: '2026-12-01',
        userRole: 'admin',
        hasEditPastPermission: true,
        now,
      }),
    ).toEqual({ allowed: true, requiresReason: true });
  });

  it('BR-30: Director (tasdiqlovchi) yopilgan oyni ham sabab bilan oʻzgartiradi', () => {
    expect(
      canEditAttendance({
        lessonDate: '2026-10-15',
        userRole: 'director',
        hasEditPastPermission: true,
        now,
      }),
    ).toEqual({ allowed: true, requiresReason: true });
  });
});

describe('BR-31: davomat oʻzgarganda qaysi xabar (attendanceNoticeAction)', () => {
  const a = (status: string, previousStatus: string | null, lateMinutes: number | null = null) =>
    attendanceNoticeAction({ status, previousStatus, lateMinutes } as never);

  it('BR-31: kelmadi / kech ≥ 15 — xabar rejalashtiriladi', () => {
    expect(a('absent', null)).toBe('schedule');
    expect(a('late', 'present', 20)).toBe('schedule');
    expect(a('late', null, 10)).toBe('none');
  });

  it('BR-31: «kelmadi» dan keyin bola darsda boʻlgan (keldi yoki kech) — tuzatish', () => {
    expect(a('present', 'absent')).toBe('correct');
    expect(a('late', 'absent', 5)).toBe('correct');
    expect(a('late', 'absent', 25)).toBe('correct');
    expect(a('present', 'late', null)).toBe('correct');
  });

  it('BR-31: sababliga oʻzgarsa — tuzatish emas', () => {
    expect(a('excused', 'absent')).toBe('none');
  });
});
