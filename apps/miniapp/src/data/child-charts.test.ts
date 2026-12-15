import { describe, expect, it } from 'vitest';
import { childCharts, gradeMax, monthlyAttendance, testPoints } from './child-charts.js';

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

describe('42-band: ota-ona grafiklari', () => {
  it('oylik davomat: sababli hisobga olinmaydi, kech qolgan — keldi; oxirgi 4 oy', () => {
    const pts = monthlyAttendance([
      att('2026-07-01', 'absent'),
      att('2026-08-03', 'present'),
      att('2026-09-03', 'present'),
      att('2026-10-03', 'absent'),
      att('2026-11-03', 'late'),
      att('2026-11-05', 'absent'),
      att('2026-11-07', 'excused'),
      att('2026-11-09', 'present'),
    ]);
    expect(pts.map((p) => p.value)).toEqual([100, 100, 0, 67]);
    expect(pts.at(-1)).toMatchObject({ label: 'noyabr', detail: 'noyabr, 2026' });
  });

  it('testlar: sana boʻyicha, oxirgi 6 ta, nomi — detail', () => {
    const list = Array.from({ length: 8 }, (_, i) =>
      test(`2026-11-${String(10 + i)}`, `T${i}`, 50 + i),
    ).reverse();
    const pts = testPoints(list);
    expect(pts).toHaveLength(6);
    expect(pts[0]).toMatchObject({ detail: 'T2', value: 52 });
    expect(pts.at(-1)).toMatchObject({ detail: 'T7', value: 57 });
  });

  it('progress yoʻq — boʻsh grafiklar; baho shkalasi 100 yoki 5', () => {
    expect(childCharts(null)).toEqual({ attendance: [], tests: [] });
    expect(gradeMax([{ label: 'a', value: 87 }])).toBe(100);
    expect(gradeMax([{ label: 'a', value: 4.5 }])).toBe(5);
  });
});
