import { describe, expect, it } from 'vitest';
import type { LessonDto } from '@lg/contracts';
import {
  axisPoints,
  cameRate,
  childCharts,
  gradeAverage,
  gradeMax,
  monthMarks,
  testAverage,
  testPoints,
  weeklyAttendance,
} from './child-charts.js';

const att = (date: string, status: string) => ({
  lessonId: `l-${date}`,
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
      id: 'l-2026-12-05',
      date: '2026-12-05',
      status: 'present',
      grade: 100,
      activity: null,
    });
    expect(c.grades).toEqual([{ date: '2026-12-05', label: '5-dekabr', value: 100 }]);
  });

  it('faollik bahosi uy vazifasiga qoʻshilmaydi (bitta darsda ikkalasi)', () => {
    const c = childCharts(progress(REAL), [
      { id: 'a', date: '2026-12-05', kind: 'activity', value: 60 },
      { id: 'h', date: '2026-12-05', kind: 'homework', value: 100 },
    ]);
    expect(c.grades).toEqual([{ date: '2026-12-05', label: '5-dekabr', value: 100 }]);
    expect(c.activity).toEqual([{ date: '2026-12-05', label: '5-dekabr', value: 60 }]);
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

describe('T-564: oy kunlari va bitta grafik', () => {
  const lesson = (id: string, date: string, over: Partial<LessonDto> = {}) =>
    ({ id, date, status: 'scheduled', group: { id: 'g1', name: '9-A' }, ...over }) as LessonDto;
  const marks = childCharts(
    progress([att('2026-11-28', 'present'), att('2026-12-01', 'excused')]),
  ).lessons;

  it('shu oy: belgilanmagan dars — boʻsh doira; bekor, kelajakdagi va boshqa guruhniki yoʻq', () => {
    const m = monthMarks(
      marks,
      [
        lesson('l-2026-12-01', '2026-12-01'),
        lesson('x', '2026-12-03'),
        lesson('y', '2026-12-05', { status: 'cancelled' }),
        lesson('z', '2026-12-05', { group: { id: 'g2', name: 'B' } }),
        lesson('k', '2026-12-12'),
      ],
      '2026-12-10',
      'g1',
    );
    expect(m?.month).toBe('2026-12');
    expect(m?.days.map((d) => [d.id, d.status])).toEqual([
      ['l-2026-12-01', 'excused'],
      ['x', 'none'],
    ]);
  });

  it('bu oy dars boʻlmagan — oxirgi dars boʻlgan oy; dars yoʻq — null', () => {
    expect(monthMarks(marks, [], '2027-01-04')?.month).toBe('2026-12');
    expect(monthMarks([], [], '2027-01-04')).toBeNull();
  });

  it('oʻq: oxirgi 8 nuqta, oy nomi faqat almashganda — yozuvlar ustma-ust tushmaydi', () => {
    const dates = ['11-10', '11-24', '11-26', '11-28', '12-01', '12-03', '12-05', '12-08', '12-10'];
    const points = dates.map((d, i) => ({ date: `2026-${d}`, label: d, value: i }));
    expect(axisPoints(points).map((p) => p.label)).toEqual([
      '24-noy',
      '26',
      '28',
      '1-dek',
      '3',
      '5',
      '8',
      '10',
    ]);
  });

  it('oʻrtachalar: baho butun, test bir xona, sababli dars davomatga kirmaydi', () => {
    const v = (...xs: number[]) => xs.map((value) => ({ label: '', value }));
    expect(gradeAverage(v(87, 90, 88))).toBe(88);
    expect(testAverage(v(82.5, 90, 88))).toBe(86.8);
    expect([gradeAverage([]), testAverage([])]).toEqual([null, null]);
    // Faqat 0 — ota-ona va oʻquvchiga «—»; aralash baholar oʻrtachasi oʻzgarmaydi.
    expect([gradeAverage(v(0, 0)), gradeAverage(v(0, 100))]).toEqual([null, 50]);
    expect(cameRate({ came: 24, counted: 28 })).toBe(86);
    expect(cameRate({ came: 0, counted: 0 })).toBeNull();
  });
});
