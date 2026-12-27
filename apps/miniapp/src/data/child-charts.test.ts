import { describe, expect, it } from 'vitest';
import { childCharts, gradeMax, testPoints, weeklyAttendance } from './child-charts.js';

const att = (date: string, status: string) => ({
  lessonId: '00000000-0000-4000-8000-000000000000',
  date,
  status,
  lateMinutes: null,
});
const test = (date: string, title: string, percent: number) => ({
  testId: '00000000-0000-4000-8000-000000000001',
  title,
  date,
  score: percent,
  maxScore: 100,
  percent,
});
const progress = (attendanceTrend: ReturnType<typeof att>[]) =>
  ({ attendanceTrend, testResults: [] }) as never;

describe('42-band: ota-ona Natijalar — prod kabi kam maʼlumot', () => {
  // prod'dagi haqiqiy oʻquvchi koʻrinishi: 9 dars, oxirgi 2 tasiga kelmagan, 1 ta baho
  const REAL = [
    '2026-11-26',
    '2026-11-28',
    '2026-12-01',
    '2026-12-03',
    '2026-12-05',
    '2026-12-08',
    '2026-12-10',
  ].map((d) => att(d, 'present'));
  REAL.push(att('2026-12-12', 'absent'), att('2026-12-15', 'absent'));

  it('darsma-dars: 7/9, ketma-ket 2 ta kelmagan, baho oʻz darsida', () => {
    const c = childCharts(progress(REAL), [
      { id: 'g', date: '2026-12-05', kind: 'homework', value: 100 },
    ]);
    expect([c.came, c.counted, c.missedInRow]).toEqual([7, 9, 2]);
    expect(c.lessons).toHaveLength(9);
    expect(c.lessons[4]).toEqual({
      date: '2026-12-05',
      status: 'present',
      grade: 100,
      activity: null,
    });
    expect(c.grades).toEqual([{ label: '5-dekabr', value: 100 }]);
  });

  it('faollik bahosi uy vazifasiga qoʻshilmaydi (bitta darsda ikkalasi)', () => {
    const c = childCharts(progress(REAL), [
      { id: 'a', date: '2026-12-05', kind: 'activity', value: 60 },
      { id: 'h', date: '2026-12-05', kind: 'homework', value: 100 },
    ]);
    expect(c.grades).toEqual([{ label: '5-dekabr', value: 100 }]);
    expect(c.activity).toEqual([{ label: '5-dekabr', value: 60 }]);
    expect(c.lessons[4]).toMatchObject({ grade: 100, activity: 60 });
  });

  it('sababli — hisobga olinmaydi, kech — keldi; haftalik %', () => {
    const pts = weeklyAttendance([
      att('2026-12-01', 'late'),
      att('2026-12-03', 'absent'),
      att('2026-12-05', 'excused'),
      att('2026-12-08', 'present'),
    ]);
    expect(pts.map((p) => p.value)).toEqual([50, 100]);
  });

  it('testlar: oxirgi 6 ta; progress yoʻq — hammasi boʻsh; baho shkalasi', () => {
    const list = Array.from({ length: 8 }, (_, i) => test(`2026-11-${10 + i}`, `T${i}`, 50 + i));
    expect(testPoints(list.reverse()).map((p) => p.detail)).toEqual([
      'T2',
      'T3',
      'T4',
      'T5',
      'T6',
      'T7',
    ]);
    expect(childCharts(null)).toMatchObject({ lessons: [], came: 0, counted: 0, tests: [] });
    expect(gradeMax([{ label: 'a', value: 87 }])).toBe(100);
    expect(gradeMax([{ label: 'a', value: 4.5 }])).toBe(5);
  });
});
