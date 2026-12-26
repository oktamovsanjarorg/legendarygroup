import { ApiError } from '@lg/ui-core';
import { beforeEach, describe, expect, it } from 'vitest';
import { attendanceQueue, type QueuedMark } from './attendance-queue.js';
import { gradesQueue, mergedWithQueue } from './grades-queue.js';
import { addNotSaved, clearNotSaved, notSaved, reloadNotSaved } from './not-saved.js';
import { flushQueue, isTemporary } from './queue-flush.js';

const label = { groupName: '9-A', startsAt: '2026-12-20T04:00:00.000Z', who: 'Kelmadi: Ali' };
const mark = (lessonId: string): QueuedMark => ({
  lessonId,
  body: { clientMutationId: lessonId, items: [] },
  label,
});
const rejected = new ApiError(409, 'LESSON_CANCELLED', 'Dars bekor qilingan');

describe('oflayn navbat: rad etilgan yozuv jimgina yoʻqolmaydi (FR-ATT-6)', () => {
  beforeEach(() => {
    localStorage.clear();
    reloadNotSaved();
  });

  it('server rad etdi — navbatdan chiqadi, lekin kim va qaysi dars bilan «saqlanmadi» qoladi', async () => {
    attendanceQueue.enqueue(mark('L1'));
    await flushQueue(attendanceQueue, 'attendance', () => Promise.reject(rejected));
    expect(attendanceQueue.queued()).toEqual([]);
    const expected = [{ lessonId: 'L1', kind: 'attendance', label, reason: 'Dars bekor qilingan' }];
    expect(notSaved()).toEqual(expected);
    // Ilova qayta ochilsa ham turadi.
    reloadNotSaved();
    expect(notSaved()).toEqual(expected);
    clearNotSaved({ lessonId: 'L1', kind: 'grades' });
    expect(notSaved()).toHaveLength(1);
    clearNotSaved({ lessonId: 'L1', kind: 'attendance' });
    expect(notSaved()).toEqual([]);
  });

  it('tarmoq, 5xx, 429, sessiya — navbatda qoladi, «saqlanmadi» chiqmaydi', async () => {
    const temporary = [new TypeError('x'), ...[401, 408, 429, 500, 503].map(err)];
    for (const e of temporary) {
      expect(isTemporary(e)).toBe(true);
      attendanceQueue.enqueue(mark('L1'));
      await flushQueue(attendanceQueue, 'attendance', () => Promise.reject(e as Error));
      expect(attendanceQueue.queued()).toHaveLength(1);
    }
    expect(notSaved()).toEqual([]);
  });

  it('yuborilayotganda shu darsga yangi yozuv tushsa — u yoʻqolmaydi', async () => {
    attendanceQueue.enqueue(mark('L1'));
    const newer = { ...mark('L1'), body: { clientMutationId: 'yangi', items: [] } };
    await flushQueue(attendanceQueue, 'attendance', () => {
      attendanceQueue.enqueue(newer);
      return Promise.resolve();
    });
    expect(attendanceQueue.queued()).toEqual([newer]);
  });

  it('bitta dars va tur — bitta yozuv, oxirgisi', () => {
    addNotSaved({ lessonId: 'L1', kind: 'grades', reason: 'a' });
    addNotSaved({ lessonId: 'L1', kind: 'grades', reason: 'b' });
    addNotSaved({ lessonId: 'L1', kind: 'attendance', reason: 'c' });
    expect(notSaved().map((x) => x.reason)).toEqual(['b', 'c']);
  });

  it('navbatdagi baholar birlashadi: oxirgi qiymat ustun', () => {
    const g = (value: number) => ({ studentId: 's1', kind: 'homework' as const, value });
    gradesQueue.enqueue({ lessonId: 'L1', grades: [g(3)] });
    expect(mergedWithQueue({ lessonId: 'L1', grades: [g(5)], comments: [] })).toEqual({
      lessonId: 'L1',
      grades: [g(5)],
      comments: [],
    });
  });
});

function err(status: number) {
  return new ApiError(status, 'X', 'x');
}
