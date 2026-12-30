import { miniappMessages as t } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import { groupItem } from '../screens/staff/org-mock.js';
import { groupRows, scheduleShort } from './group-list.js';
import { pickLesson } from './group-today.js';
import type { HomeLesson, HomeLessonState } from './home-lessons.js';

const c = t.staffGroups;
const s = (weekday: number, startTime: string) => ({ weekday, startTime });

describe('T-570 Guruhlar roʻyxati', () => {
  it('jadval qisqa: bir vaqtdagi kunlar birga, har xili — vergul bilan', () => {
    expect(scheduleShort([s(6, '09:00'), s(2, '09:00'), s(4, '09:00')])).toBe('Se Pa Sh 09:00');
    expect(scheduleShort([s(2, '09:00'), s(4, '09:00')], ', ')).toBe('Se Pa, 09:00');
    expect(scheduleShort([s(6, '11:00'), s(2, '14:00'), s(4, '14:00')])).toBe(
      'Se Pa 14:00, Sh 11:00',
    );
    expect(scheduleShort([])).toBe('');
  });

  it('nomi boʻyicha: 9-A, keyin 10-B; yigʻilayotgani alohida, nima yetishmasligi bilan', () => {
    const g = (id: string, name: string, over: object = {}) => ({
      ...groupItem,
      id,
      name,
      ...over,
    });
    const forming = { status: 'forming' as const };
    const { open, forming: waiting } = groupRows(
      [
        g('a', '10-B matematika'),
        g('b', '9-A matematika'),
        g('c', 'Ingliz tili A1', { ...forming, mainTeacher: null, slots: [] }),
        g('d', 'Ingliz tili A2', { ...forming, mainTeacher: null }),
        g('e', 'Kimyo 11-sinf', { ...forming, slots: [] }),
        g('f', 'Kimyo', forming),
      ],
      { b: 11, d: 3 },
    );
    expect(open.map((r) => [r.mark, r.filled])).toEqual([
      ['9A', '11/12'],
      ['10', '0/12'],
    ]);
    expect(open[0]?.line).toEqual(['Du Ch Ju 15:00', 'Karimov A.']);
    expect(waiting.map((r) => [r.todo, r.line[0]])).toEqual([
      [true, c.missing.both],
      [true, c.missing.teacher],
      [false, 'Du Ch Ju 15:00'],
      [true, c.missing.schedule],
    ]);
    // Oʻquvchi yozilgan boʻlsa — soni ham.
    expect(waiting[1]?.line).toEqual([c.missing.teacher, '3/12']);
  });

  it('toʻxtatilgan guruh roʻyxatda holati bilan', () => {
    const { open } = groupRows([{ ...groupItem, status: 'paused' }], {});
    expect(open[0]?.line[0]).toBe(c.statuses.paused);
  });
});

describe('T-570 bugungi dars', () => {
  const l = (id: string, state: HomeLessonState) => ({ id, state }) as HomeLesson;
  it('kunda ikki dars: davomati kutayotgani birinchi, keyin boshlanmagani', () => {
    expect(pickLesson([l('a', 'marked'), l('b', 'now'), l('c', 'later')])?.id).toBe('b');
    expect(pickLesson([l('a', 'marked'), l('c', 'later')])?.id).toBe('c');
    expect(pickLesson([l('a', 'marked'), l('b', 'cancelled')])?.id).toBe('b');
    expect(pickLesson([])).toBeUndefined();
  });
});
