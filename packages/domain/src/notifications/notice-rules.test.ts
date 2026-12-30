import {
  DEFAULT_NOTICE_SETTINGS,
  GUARDIAN_NOTICE_TYPES,
  type NoticeSettings,
  STUDENT_NOTICE_TYPES,
} from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { noticeAllowed } from './notice-rules.js';

const rules = (x: Partial<NoticeSettings>): NoticeSettings => ({
  ...DEFAULT_NOTICE_SETTINGS,
  ...x,
});

describe('T-568: kimga qanday xabar boradi', () => {
  it('standart — hozir borayotgan hamma tur boradi', () => {
    for (const x of STUDENT_NOTICE_TYPES)
      expect(noticeAllowed(DEFAULT_NOTICE_SETTINGS, 'student', x)).toBe(true);
    for (const x of GUARDIAN_NOTICE_TYPES)
      expect(noticeAllowed(DEFAULT_NOTICE_SETTINGS, 'guardian', x)).toBe(true);
  });

  it('oʻchirilgan bormaydi, qayta yoqilgani boradi', () => {
    const off = rules({ guardian: { attendance_late: false } });
    expect(noticeAllowed(off, 'guardian', 'attendance_late')).toBe(false);
    expect(noticeAllowed(off, 'guardian', 'attendance_absent')).toBe(true);
    const on = rules({ guardian: { attendance_late: true } });
    expect(noticeAllowed(on, 'guardian', 'attendance_late')).toBe(true);
  });

  it('ikki ustun mustaqil', () => {
    const r = rules({ student: { attendance_absent: false } });
    expect(noticeAllowed(r, 'student', 'attendance_absent')).toBe(false);
    expect(noticeAllowed(r, 'guardian', 'attendance_absent')).toBe(true);
  });

  it('«tuzatildi» asosiysi bilan birga yuradi', () => {
    const r = rules({
      student: { test_results_published: false },
      guardian: { attendance_absent: false },
    });
    expect(noticeAllowed(r, 'guardian', 'attendance_correction')).toBe(false);
    expect(noticeAllowed(r, 'student', 'attendance_correction')).toBe(true);
    expect(noticeAllowed(r, 'student', 'test_result_changed')).toBe(false);
    expect(noticeAllowed(r, 'guardian', 'test_result_changed')).toBe(true);
  });
});
