import type { LessonDto } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import type { TeacherGroup } from '../screens/teacher/groups.js';
import { groupMark, groupRows, matches, type TeacherStudent } from './teacher-students.js';

const group = (id: string, name: string): TeacherGroup => ({
  id,
  name,
  courseName: '',
  studentCount: 1,
  role: 'main',
});
const lesson = (groupId: string, date: string, startTime: string, status = 'scheduled') =>
  ({
    id: date + startTime,
    group: { id: groupId, name: '' },
    date,
    startTime,
    status,
  }) as LessonDto;

describe('Oʻquvchilar sahifasi (T-557)', () => {
  it('qisqa nom: sinf yoki daraja; bir xil chiqsa — toʻliq nomi', () => {
    const rows = groupRows(
      [
        group('a', 'Ingliz tili B1'),
        group('b', '9-A matematika'),
        group('c', 'Kimyo (1-guruh )'),
        group('d', 'IELTS 7.0 — B2-guruh'),
        group('e', 'Fizika'),
      ],
      [],
    );
    expect(rows.map((g) => [g.id, g.short])).toEqual([
      ['b', '9-A'],
      ['e', 'Fizika'],
      ['d', 'B2-guruh'],
      ['a', 'B1'],
      ['c', '1-guruh'],
    ]);
    const twins = groupRows([group('a', 'Kimyo 1-guruh'), group('b', 'Fizika 1-guruh')], []);
    expect(twins.map((g) => g.short)).toEqual(['Fizika 1-guruh', 'Kimyo 1-guruh']);
  });

  it('doiradagi belgi ikki belgidan oshmaydi', () => {
    expect(['9-A', '10-B', 'B1', '1-guruh', 'Ingliz tili', 'Fizika'].map(groupMark)).toEqual([
      '9A',
      '10',
      'B1',
      '1',
      'IT',
      'F',
    ]);
  });

  it('yaqin dars: bekor qilingani hisobga olinmaydi', () => {
    const [row] = groupRows(
      [group('a', '9-A')],
      [
        lesson('a', '2026-12-28', '14:00'),
        lesson('a', '2026-12-26', '09:00', 'cancelled'),
        lesson('b', '2026-12-26', '10:00'),
      ],
    );
    expect(row?.next).toEqual({ date: '2026-12-28', time: '14:00' });
  });

  it('qidiruv: ism (apostrofi har xil) yoki titul kodi (oldidagi nollar bilan ham)', () => {
    const s: TeacherStudent = {
      id: 's',
      name: 'Gʻaniyeva Shahzoda',
      groupIds: ['a'],
      absent: 0,
      noBot: false,
      code: 7,
    };
    expect(['', "g'ani", 'SHAHZODA', '007', '7'].every((q) => matches(s, q))).toBe(true);
    expect(['70', 'Vali'].some((q) => matches(s, q))).toBe(false);
    expect(matches({ ...s, code: null }, '7')).toBe(false);
  });
});
