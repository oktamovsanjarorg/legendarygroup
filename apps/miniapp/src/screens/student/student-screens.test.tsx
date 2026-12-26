import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StudentProfileView } from './profile.js';
import { StudentResultsView } from './results.js';
import { TestResultView } from './test-result.js';
import { studentWeek } from '../../data/student-panel.js';
import { StudentTodayView } from './today.js';

afterEach(cleanup);

const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);

const mockLesson = {
  id: 'l1',
  group: { id: 'g1', name: 'IELTS 7.0 (A)' },
  date: '2026-11-18',
  startTime: '14:00',
  endTime: '15:30',
  room: { id: 'r1', name: '101-xona' },
  teacher: { id: 'u1', name: 'Rustam Karimov' },
  isSubstitute: false,
  roomOverridden: false,
  status: 'done' as const,
  kind: 'regular' as const,
  cancelReason: null,
  cancelSource: null,
  compensation: null,
  makeupLessonId: null,
  makeupForLessonId: null,
  topic: null,
};

describe('39-band: «Jadval» qisqa statistikasi — Bugun ekranida', () => {
  const at = (id: string, date: string, status = 'scheduled') =>
    ({ ...mockLesson, id, date, status }) as typeof mockLesson;
  const LESSONS = [
    at('a', '2026-11-16', 'done'),
    at('b', '2026-11-18'),
    at('c', '2026-11-20'),
    at('x', '2026-11-21', 'cancelled'),
    at('d', '2026-11-23'),
    at('e', '2026-11-25'),
  ];

  it('studentWeek: bu hafta 3 dars (bekor qilingani yoʻq), 2 tasi qoldi, keyingi 3 ta', () => {
    const w = studentWeek('2026-11-18', LESSONS);
    expect([w.total, w.left]).toEqual([3, 2]);
    expect(w.upcoming.map((l) => l.id)).toEqual(['c', 'd', 'e']);
  });

  it('«Bu hafta» bloki va «Haftani koʻrish» → jadval', () => {
    const onSchedule = vi.fn();
    wrap(
      createFakeWebApp(),
      <StudentTodayView
        studentName="Anvar"
        todayStatus={{ kind: 'none' }}
        todayLessons={[]}
        week={studentWeek('2026-11-18', LESSONS)}
        onSchedule={onSchedule}
      />,
    );
    expect(screen.getByText('3 ta dars')).toBeDefined();
    expect(screen.getByText('2 tasi qoldi')).toBeDefined();
    fireEvent.click(screen.getByText('Haftani koʻrish'));
    expect(onSchedule).toHaveBeenCalledOnce();
  });
});

describe('M-STU-01 Oʻquvchi Bugun ekrani (T-126)', () => {
  it('FR-ATT-7: «Darsga kelolmayman» bugungi holat tagida', () => {
    const onAbsence = vi.fn();
    wrap(
      createFakeWebApp(),
      <StudentTodayView
        studentName="Anvar"
        todayStatus={{ kind: 'none' }}
        todayLessons={[]}
        onAbsence={onAbsence}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Darsga kelolmayman' }));
    expect(onAbsence).toHaveBeenCalledOnce();
  });

  it('bugungi darslar va davomat holatini toʻgʻri koʻrsatadi', () => {
    const wa = createFakeWebApp();
    wrap(
      wa,
      <StudentTodayView
        studentName="Anvar Aliyev"
        todayStatus={{ kind: 'present' }}
        todayLessons={[mockLesson]}
      />,
    );

    expect(screen.getByText(/Anvar Aliyev/)).toBeDefined();
    expect(screen.getByText('Bugun darsda')).toBeDefined();
    expect(screen.getByText('IELTS 7.0 (A)')).toBeDefined();
    expect(screen.getByText(/101-xona/)).toBeDefined();
  });

  it('kutilayotgan dars vaqti Toshkent boʻyicha (UTC emas)', () => {
    const wa = createFakeWebApp();
    wrap(
      wa,
      <StudentTodayView
        studentName="Anvar Aliyev"
        todayStatus={{ kind: 'pending', at: new Date('2026-11-18T14:00:00+05:00') }}
        todayLessons={[mockLesson]}
      />,
    );
    expect(screen.getByText(/14:00 da/)).toBeDefined();
  });

  it('bugun dars boʻlmaganda boʻsh holat va keyingi darsni koʻrsatadi', () => {
    const wa = createFakeWebApp();
    wrap(
      wa,
      <StudentTodayView
        studentName="Anvar Aliyev"
        todayStatus={{ kind: 'none' }}
        todayLessons={[]}
        nextLesson={{
          ...mockLesson,
          id: 'l2',
          date: '2026-11-20',
          status: 'scheduled',
        }}
      />,
    );

    expect(screen.getByText('Bugun darsingiz yoʻq')).toBeDefined();
    expect(screen.getByText('IELTS 7.0 (A)')).toBeDefined();
  });
});

describe('M-STU-03 Oʻquvchi Natijalar ekrani (T-126)', () => {
  it('test natijalari va reytingni koʻrsatadi', () => {
    const wa = createFakeWebApp();
    wrap(
      wa,
      <StudentResultsView
        tests={[]}
        progress={{
          studentId: 's1',
          studentName: 'Anvar Aliyev',
          groupId: 'g1',
          groupName: 'IELTS 7.0',
          rank: 2,
          totalStudents: 15,
          averageGrade: 85,
          attendanceRatePercent: 90,
          averageTestScorePercent: 85,
          compositeScore: 88,
          gradesTrend: [{ lessonId: 'l1', date: '2026-11-01', kind: 'grade', value: 85 }],
          attendanceTrend: [],
          testResults: [
            {
              testId: 't1',
              title: 'Mock Exam #1',
              date: '2026-11-10',
              score: 85,
              maxScore: 100,
              percent: 85,
            },
          ],
        }}
      />,
    );

    expect(screen.getByText('Natijalarim')).toBeDefined();
    expect(screen.getByText('2 / 15')).toBeDefined(); // guruhdagi oʻrni
    expect(screen.getByText('Mock Exam #1')).toBeDefined();
    expect(screen.getAllByText('85%').length).toBeGreaterThan(0); // test va oʻrtacha
    expect(screen.getAllByText('85').length).toBeGreaterThan(0); // uy vazifasi
  });

  it('41-band: maʼlumot yoʻq — raqamlar «—», «Hali dars boʻlmagan», test boʻlimi yoʻq', () => {
    const wa = createFakeWebApp();
    wrap(wa, <StudentResultsView tests={[]} progress={null} />);
    expect(screen.getAllByText('—')).toHaveLength(4);
    expect(screen.getByText('Hali dars boʻlmagan')).toBeDefined();
    expect(screen.queryByText('Test natijalari')).toBeNull();
  });
});

describe('M-STU-04 Oʻquvchi Profil ekrani (T-126)', () => {
  it('oʻquvchi maʼlumotlari, guruhlari va sozlamalar tugmasi ishlaydi', () => {
    const wa = createFakeWebApp();
    const onSettings = vi.fn();
    wrap(
      wa,
      <StudentProfileView
        student={{
          id: 's1',
          code: 1042,
          fullName: 'Anvar Aliyev',
          birthDate: null,
          phone: '+998901112233',
          archivedAt: null,
          groups: [{ id: 'g1', name: 'IELTS 7.0 (A)' }],
          frozen: false,
          guardian: null,
          course: null,
        }}
        onSettings={onSettings}
      />,
    );

    expect(screen.getByText('Anvar Aliyev')).toBeDefined();
    expect(screen.getByText('+998901112233')).toBeDefined();
    expect(screen.getByText('ID: #1042')).toBeDefined();
    expect(screen.getByText('IELTS 7.0 (A)')).toBeDefined();

    fireEvent.click(screen.getByText('Sozlamalar'));
    expect(onSettings).toHaveBeenCalledTimes(1);
  });
});

describe('M-STU-08 Test natijasi: javoblar (T-275)', () => {
  const score = {
    rawMilli: '2000',
    maxMilli: '4000',
    percent: 50,
    scaled: null,
    grade: null,
    correct: 1,
    wrong: 1,
    blank: 1,
  };
  const review = [
    { q: 1, answer: 'a', correct: 'a', state: 'correct' as const },
    { q: 2, answer: 'd', correct: 'b', state: 'wrong' as const },
    { q: 3, answer: null, correct: 'c', state: 'blank' as const },
    { q: 4, answer: 'a', correct: null, state: 'void' as const },
  ];

  it('review bor — «Javoblar» bo‘limi, har savol holati bilan', () => {
    wrap(
      createFakeWebApp(),
      <TestResultView title="Mock" score={score} review={review} reveal="after_close" />,
    );
    expect(screen.getByText('Javoblar')).toBeDefined();
    expect(screen.getByLabelText('2. Xato')).toBeDefined();
    expect(screen.getByLabelText('4. bekor')).toBeDefined();
    expect(screen.getByLabelText('3. Javobsiz').textContent).toContain('Toʻgʻri: c');
    expect(screen.queryByText(/yopilgach/)).toBeNull();
  });

  it('review null: after_close — maslahat, never/after_submit — hech narsa', () => {
    const { unmount } = wrap(
      createFakeWebApp(),
      <TestResultView title="Mock" score={score} review={null} reveal="after_close" />,
    );
    expect(screen.getByText('Toʻgʻri javoblar test yopilgach koʻrinadi')).toBeDefined();
    unmount();
    wrap(
      createFakeWebApp(),
      <TestResultView title="Mock" score={score} review={null} reveal="never" />,
    );
    expect(screen.queryByText(/yopilgach/)).toBeNull();
    expect(screen.queryByText('Javoblar')).toBeNull();
  });
});
