import { describe, expect, it } from 'vitest';
import { childStanding } from './child-standing.js';

const pt = (date: string, status: string) => ({ lessonId: date, date, status, lateMinutes: null });
const base = {
  studentId: 's',
  studentName: 'A',
  groupId: 'g',
  groupName: 'G',
  rank: 5,
  totalStudents: 20,
  averageGrade: 80,
  attendanceRatePercent: 90,
  averageTestScorePercent: 71.6,
  compositeScore: 80,
  gradesTrend: [],
  testResults: [],
};

describe('42-band: farzand raqamlari', () => {
  it('shu oy davomati, oʻtgan oyga nisbatan oʻzgarish; sababli hisobga olinmaydi', () => {
    const s = childStanding(
      {
        ...base,
        attendanceTrend: [
          pt('2026-11-10', 'present'),
          pt('2026-11-12', 'absent'),
          pt('2026-12-01', 'present'),
          pt('2026-12-03', 'late'),
          pt('2026-12-05', 'excused'),
          pt('2026-12-08', 'absent'),
        ],
      },
      '2026-12-15',
    );
    expect(s).toEqual({ attendance: 67, attendanceDelta: 17, tests: null });
    expect(s).not.toHaveProperty('rank'); // ota-onaga reyting yoʻq
  });

  it('yanvar — oʻtgan oy dekabr; test boʻlsa — oʻrtacha', () => {
    const s = childStanding(
      {
        ...base,
        attendanceTrend: [pt('2026-12-20', 'present'), pt('2027-01-05', 'absent')],
        testResults: [
          { testId: 't', title: 'T', date: '2027-01-05', score: 7, maxScore: 10, percent: 70 },
        ],
      },
      '2027-01-10',
    );
    expect(s.attendanceDelta).toBe(-100);
    expect(s.tests).toBe(71.6);
  });
});
