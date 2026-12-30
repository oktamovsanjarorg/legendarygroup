import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { studentStats } from '../../data/student-numbers.js';
import { StudentResultsView } from '../student/results.js';
import { OralCard } from './oral-card.js';

afterEach(cleanup);

const items = [
  {
    id: '01900000-0000-7000-8000-0000000000f2',
    date: '2026-12-10',
    topic: 'Irregular verbs',
    passed: false,
    note: 'Takrorlasin',
  },
  {
    id: '01900000-0000-7000-8000-0000000000f1',
    date: '2026-12-08',
    topic: 'Present Perfect',
    passed: true,
    note: null,
  },
];

describe("T-319 savol-javob natijasi (o'quvchi va ota-ona)", () => {
  it("«1/2 o'tdi», mavzu, natija va izoh ko'rinadi", () => {
    render(<OralCard items={items} />);
    expect(screen.getByText('1/2 oʻtdi')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy();
    expect(screen.getByText('Irregular verbs')).toBeTruthy();
    expect(screen.getByText(`❌ ${t.oral.failed}`)).toBeTruthy();
    expect(screen.getByText(`✅ ${t.oral.passed}`)).toBeTruthy();
    expect(screen.getByText('Takrorlasin')).toBeTruthy();
  });

  it("natija yo'q — karta chiqmaydi; o'quvchi «Natijalarim»da progress'dan olinadi", () => {
    const { container } = render(<OralCard items={[]} />);
    expect(container.innerHTML).toBe('');
    cleanup();
    render(
      <StudentResultsView
        stats={studentStats(
          {
            tests: [],
            lessons: [],
            progress: {
              studentId: '01900000-0000-7000-8000-0000000000b1',
              studentName: 'Aziza',
              groupId: '01900000-0000-7000-8000-0000000000a1',
              groupName: 'B1',
              rank: null,
              totalStudents: null,
              averageGrade: 0,
              attendanceRatePercent: 0,
              averageTestScorePercent: 0,
              compositeScore: 0,
              attendanceTrend: [],
              gradesTrend: [],
              testResults: [],
              oralResults: items,
            },
          },
          '2026-12-10',
        )}
      />,
    );
    expect(screen.getByText(t.oral.resultsTitle)).toBeTruthy();
    expect(screen.getByText('Present Perfect')).toBeTruthy();
  });
});
