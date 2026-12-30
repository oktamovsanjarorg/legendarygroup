import type { StudentProgressResponse } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { childResults } from './results-map.js';

const progress = (tests: number) =>
  ({
    groupId: 'g1',
    rank: 2,
    totalStudents: 11,
    averageTestScorePercent: 98.9,
    attendanceTrend: [],
    testResults: Array.from({ length: tests }, (_, i) => ({
      testId: `t${i}`,
      title: 'Oraliq',
      date: '2026-11-08',
      percent: 79.6,
    })),
  }) as unknown as StudentProgressResponse;
const NO_HISTORY = { grades: [], comments: [] };

describe('ota-ona natijalari (T-116, FR-GRD-5)', () => {
  it('test oʻrtachasi — serverniki, butun son; test yoʻq yoki guruhsiz — yoʻq (0% emas)', () => {
    expect(childResults({ history: NO_HISTORY, progress: progress(3) }).tests).toBe(99);
    expect(childResults({ history: NO_HISTORY, progress: progress(0) }).tests).toBeNull();
    expect(childResults({ history: NO_HISTORY, progress: null })).toMatchObject({
      tests: null,
      groupId: undefined,
    });
  });

  it('Q-42: oʻrin va guruhdagi oʻquvchilar soni ekranga uzatilmaydi', () => {
    const r = childResults({ history: NO_HISTORY, progress: progress(1) });
    expect(JSON.stringify(r)).not.toMatch(/rank|totalStudents/);
  });

  it('ustoz izohi: matni, kim va qachon yozgani', () => {
    const comment = {
      id: 'c',
      text: 'Yaxshi',
      createdAt: '2026-11-10T10:00:00Z',
      createdByName: 'Ustoz',
    };
    const r = childResults({ history: { grades: [], comments: [comment] }, progress: null });
    expect(r.comments).toEqual([
      { id: 'c', text: 'Yaxshi', teacher: 'Ustoz', date: new Date('2026-11-10T10:00:00Z') },
    ]);
  });
});
