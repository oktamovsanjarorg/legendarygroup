import { miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import { KPI } from '../screens/staff/mock.js';
import { staffTodos } from './staff-todo.js';

describe('staffTodos — «Kutayotgan ishlar» (T-220)', () => {
  it('muhimlik tartibi: belgilanmagan dars → cheklar → soʻrovlar → kelmaganlar; har biri havola', () => {
    const items = staffTodos(KPI, () => true);
    expect(items.map((i) => i.key)).toEqual(['unmarked:l1', 'queue', 'approvals', 'absent']);
    expect(items[0]).toMatchObject({
      title: t.todo.unmarked.replace('{group}', 'IELTS 6.0 — B1').replace('{time}', '14:00'),
      to: '/staff/lessons/$id/attendance',
      params: { id: 'l1' },
    });
  });

  it('ruxsat yoʻq ish koʻrinmaydi; nol boʻlsa — band yoʻq', () => {
    const items = staffTodos(
      { ...KPI, queue: 0, approvals: undefined, absentToday: 0 },
      (p) => p !== 'attendance.edit_past',
    );
    expect(items).toEqual([]);
  });
});
