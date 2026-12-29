import { miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import { KPI } from '../screens/staff/mock.js';
import { nothingWaits, staffTodos } from './staff-todo.js';

const zero = { ...KPI, queue: 0, approvals: 0, absentToday: 0, unmarkedList: [] };
const old = (id: string, date: string) => ({ lessonId: id, groupName: `Guruh ${id}`, date });

describe('staffTodos — «Eʼtibor kerak» (T-220, T-551)', () => {
  it('muhimlik tartibi; darslar roʻyxati koʻrinmasa — belgilanmagan dars alohida qator', () => {
    const items = staffTodos(KPI, () => true, { chatWaiting: 3 });
    expect(items.map((i) => i.key)).toEqual([
      'chat',
      'unmarked:l1',
      'queue',
      'approvals',
      'absent',
    ]);
    expect(items[1]).toMatchObject({
      title: t.todo.unmarked.replace('{group}', 'IELTS 6.0 — B1').replace('{time}', '14:00'),
      to: '/staff/lessons/$id/attendance',
      params: { id: 'l1' },
    });
    expect(items[0]).toMatchObject({ title: t.staffMore.items.chat, count: 3, to: '/staff/chat' });
  });

  it('darslar tepada «Belgilash» bilan turgan boʻlsa — bu yerda takrorlanmaydi', () => {
    const items = staffTodos(KPI, () => true, {}, true);
    expect(items.map((i) => i.key)).toEqual(['queue', 'approvals', 'absent']);
  });

  it('ruxsat yoʻq ish koʻrinmaydi; nol boʻlsa — band yoʻq', () => {
    const items = staffTodos(
      { ...KPI, queue: 0, approvals: undefined, absentToday: 0 },
      (p) => p !== 'attendance.edit_past',
      { oldUnmarked: [old('1', '2026-12-24')] },
    );
    expect(items).toEqual([]);
    expect(staffTodos(KPI, () => false, { chatWaiting: 2 }).map((i) => i.key)).toEqual([
      'approvals',
      'absent',
    ]);
  });

  it('eski davomat: bitta boʻlsa — toʻgʻri oʻsha dars; koʻp boʻlsa — soni va roʻyxat', () => {
    const [one] = staffTodos(zero, () => true, { oldUnmarked: [old('a', '2026-12-24')] });
    expect(one).toMatchObject({
      count: 1,
      hint: 'Guruh a, 24-dekabr',
      to: '/staff/lessons/$id/attendance',
      params: { id: 'a' },
    });
    const [many] = staffTodos(zero, () => true, {
      oldUnmarked: [old('a', '2026-12-20'), old('b', '2026-12-24'), old('c', '2026-12-22')],
    });
    expect(many).toMatchObject({
      count: 3,
      hint: 'Guruh b, 24-dekabr va yana 2 ta dars',
      to: '/staff/attendance',
    });
  });

  it('T-527: «Hammasi joyida» — «Qabul» ham, bugungi darslar ham boʻsh boʻlsagina', () => {
    const none = { joins: 0, leads: 0, links: 0 };
    expect(nothingWaits(zero, [], none)).toBe(true);
    expect(nothingWaits(zero, [], { ...none, leads: 1 })).toBe(false);
    expect(nothingWaits({ ...zero, unmarkedList: KPI.unmarkedList }, [], none)).toBe(false);
  });
});
