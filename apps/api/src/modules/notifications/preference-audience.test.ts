import { NOTIFICATION_TYPES, STAFF_NOTIFICATION_TYPES } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { shownFor } from './preference-audience.js';

describe('T-265: sozlamalarda koʻrinadigan turlar', () => {
  it('oʻquvchi — test, eʼlon, markaz javobi va «kelmadi» (BR-31a); toʻlov/xodim turlari yoʻq', () => {
    const shown = NOTIFICATION_TYPES.filter((x) => shownFor(x, 'student'));
    expect(shown).toContain('online_test_opened');
    expect(shown).toContain('announcement');
    expect(shown).toContain('attendance_absent');
    expect(shown).not.toContain('billing_reminder');
    expect(shown).not.toContain('staff_task');
  });

  it('ota-ona — xodim turlarisiz; xodim — hammasi', () => {
    for (const x of STAFF_NOTIFICATION_TYPES) expect(shownFor(x, 'guardian')).toBe(false);
    expect(shownFor('attendance_absent', 'guardian')).toBe(true);
    expect(NOTIFICATION_TYPES.every((x) => shownFor(x, 'admin'))).toBe(true);
  });
});
