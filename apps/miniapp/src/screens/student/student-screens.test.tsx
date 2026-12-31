import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { StudentProgressResponse } from '@lg/contracts';
import { familyLessons } from '../../data/family-lessons.js';
import { studentStats } from '../../data/student-numbers.js';
import { homeWeek } from '../../data/home-lessons.js';
import { GUARDIANS, STUDENT } from './mock.js';
import { type StudentProfileProps, StudentProfileView } from './profile.js';
import { StudentResultsView } from './results.js';
import { TestResultView } from './test-result.js';
import { StudentNumbersSection, type StudentTodayProps, StudentTodayView } from './today.js';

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

const NOW = new Date('2026-11-18T13:00:00+05:00');
const LESSONS = [mockLesson, { ...mockLesson, id: 'l2', date: '2026-11-20' }];

const today = (over: Partial<StudentTodayProps> = {}) => {
  const p: StudentTodayProps = {
    studentName: 'Aliyev Anvar',
    today: '2026-11-18',
    days: homeWeek('2026-11-18', LESSONS),
    selected: '2026-11-18',
    onSelect: vi.fn(),
    lessons: familyLessons(LESSONS, [], NOW),
    onSchedule: vi.fn(),
    onAbsence: vi.fn(),
    onChat: vi.fn(),
    ...over,
  };
  wrap(createFakeWebApp(), <StudentTodayView {...p} />);
  return p;
};

describe('M-STU-01 Oʻquvchi Bugun ekrani (T-126, T-564)', () => {
  it('salom ism bilan, keyingi dars kartasi, uchta ish', () => {
    const p = today();
    expect(screen.getByText('Salom, Anvar')).toBeDefined();
    expect(screen.getByText('Chorshanba, 18-noyabr')).toBeDefined();
    expect(screen.getByText('Keyingi dars')).toBeDefined();
    expect(screen.getByText('Chorshanba, 18-noyabr · 14:00 · 101-xona')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Dars jadvali' }));
    fireEvent.click(screen.getByRole('button', { name: 'Kelolmayman' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ustozga yozish' }));
    for (const f of [p.onSchedule, p.onAbsence, p.onChat]) expect(f).toHaveBeenCalledOnce();
  });

  it('dars ketyapti — karta shuni aytadi; tugagach — keyingisi, bugungisi «Dars tugadi»', () => {
    today({ lessons: familyLessons(LESSONS, [], new Date('2026-11-18T15:00:00+05:00')) });
    expect(screen.getByText('Dars ketyapti')).toBeDefined();
    cleanup();
    today({ lessons: familyLessons(LESSONS, [], new Date('2026-11-18T16:00:00+05:00')) });
    expect(screen.getByText('2 kundan keyin')).toBeDefined();
    expect(screen.getByText('Dars tugadi')).toBeDefined();
  });

  it('davomat belgilangan — «Dars tugadi» oʻrnida belgisi', () => {
    const mark = { lessonId: 'l1', status: 'present', lateMinutes: null } as never;
    today({ lessons: familyLessons(LESSONS, [mark], new Date('2026-11-18T16:00:00+05:00')) });
    expect(screen.getByText('Keldi')).toBeDefined();
    expect(screen.queryByText('Dars tugadi')).toBeNull();
  });

  it('bugun dars yoʻq; boshqa kun bosilsa — oʻsha kun darsi', () => {
    const lessons = familyLessons(LESSONS.slice(1), [], NOW);
    today({ lessons });
    expect(screen.getByText('Bugun darsingiz yoʻq')).toBeDefined();
    cleanup();
    today({ lessons, selected: '2026-11-20' });
    expect(screen.getByText('Juma, 20-noyabr')).toBeDefined();
    expect(screen.getByText('101-xona').parentElement?.textContent).toBe(
      'Rustam Karimov · 101-xona',
    );
  });

  it('bogʻliq dars umuman yoʻq — koʻk karta va «Keyingi darslar» chiqmaydi', () => {
    today({ lessons: [] });
    expect(screen.queryByText('Keyingi dars')).toBeNull();
    expect(screen.queryByText('Keyingi darslar')).toBeNull();
  });
});

const att = (day: string, status: string) => ({
  lessonId: `a${day}`,
  date: `2026-11-${day}`,
  status,
  lateMinutes: null,
});
const grade = (day: string, kind: 'grade' | 'activity', value: number) => ({
  lessonId: `a${day}`,
  date: `2026-11-${day}`,
  kind,
  value,
});
const PROGRESS: StudentProgressResponse = {
  studentId: 's1',
  studentName: 'Aliyev Anvar',
  groupId: 'g1',
  groupName: 'IELTS 7.0',
  rank: 2,
  totalStudents: 15,
  averageGrade: 85,
  attendanceRatePercent: 67,
  averageTestScorePercent: 85,
  compositeScore: 88,
  gradesTrend: [grade('02', 'grade', 80), grade('04', 'grade', 91), grade('04', 'activity', 70)],
  attendanceTrend: [
    att('02', 'present'),
    att('04', 'late'),
    att('06', 'excused'),
    att('09', 'absent'),
  ],
  testResults: [
    { testId: 't1', title: 'Mock #1', date: '2026-11-10', score: 85, maxScore: 100, percent: 85 },
  ],
};
const stats = (progress: StudentProgressResponse | null) =>
  studentStats({ progress, tests: [], lessons: [] }, '2026-11-18');

describe('M-STU-03 Oʻquvchi Natijalar ekrani (T-126, T-564)', () => {
  it('oʻrni, davomati va oy kunlari; kun bosilsa — ikkala bahosi', () => {
    wrap(createFakeWebApp(), <StudentResultsView stats={stats(PROGRESS)} />);
    expect(screen.getByText('2-oʻrin')).toBeDefined();
    expect(screen.getByText('guruhda, 15 kishidan')).toBeDefined();
    // Sababli dars hisobga kirmaydi: 3 darsdan 2 tasi — 67%.
    expect(screen.getByText('3 darsdan 2 tasiga keldingiz')).toBeDefined();
    expect(screen.getByText('Noyabrdan beri, 67%')).toBeDefined();
    expect(screen.getByText(/S: sababli/)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /^4-noyabr: Kech/ }));
    const picked = screen.getAllByRole('status').map((x) => x.textContent);
    expect(picked.join()).toContain('uy vazifasi 91 · faollik 70');
  });

  it('grafik bitta: Vazifa, Faollik, Test, Davomat almashadi', () => {
    wrap(createFakeWebApp(), <StudentResultsView stats={stats(PROGRESS)} />);
    expect(screen.getByText('Oʻrtacha, 2 ta baho')).toBeDefined();
    fireEvent.click(screen.getByRole('radio', { name: 'Faollik' }));
    expect(screen.getByText('Oʻrtacha, 1 ta baho')).toBeDefined();
    fireEvent.click(screen.getByRole('radio', { name: 'Test' }));
    expect(screen.getByText('Oʻrtacha, 1 ta test')).toBeDefined();
    fireEvent.click(screen.getByRole('radio', { name: 'Davomat' }));
    expect(screen.getByText('Haftalar boʻyicha')).toBeDefined();
  });

  it('41-band: maʼlumot yoʻq — «—», «Hali dars boʻlmagan», «Hali baho qoʻyilmagan»', () => {
    wrap(createFakeWebApp(), <StudentResultsView stats={stats(null)} />);
    expect(screen.getAllByText('—')).toHaveLength(2);
    expect(screen.getByText('Hali dars boʻlmagan')).toBeDefined();
    expect(screen.getByText('Hali baho qoʻyilmagan')).toBeDefined();
  });

  it('«Qanday oʻqiyapman» — shu sonlarning oʻzi; hech narsa yoʻq boʻlsa chiqmaydi', () => {
    wrap(createFakeWebApp(), <StudentNumbersSection stats={stats(PROGRESS)} onMore={vi.fn()} />);
    for (const x of ['67%', 'Davomat · 2/3', '2-oʻrin', 'Guruhda, 15 kishidan', '86', '85%'])
      expect(screen.getByText(x)).toBeDefined();
    cleanup();
    wrap(createFakeWebApp(), <StudentNumbersSection stats={stats(null)} onMore={vi.fn()} />);
    expect(screen.queryByText('Qanday oʻqiyapman')).toBeNull();
  });
});

describe('M-STU-04 Oʻquvchi Profil ekrani (T-126, T-564)', () => {
  const profile = () => {
    const p: StudentProfileProps = {
      student: STUDENT,
      guardians: GUARDIANS,
      teachers: { g1: 'Rustam Karimov' },
      onInvite: vi.fn(),
      onGroup: vi.fn(),
      onSettings: vi.fn(),
    };
    wrap(createFakeWebApp(), <StudentProfileView {...p} />);
    return p;
  };

  it('kimligi, telefoni, guruhi va ustozi; sozlamalar ochiladi', () => {
    const p = profile();
    expect(screen.getByText('Aliyev Anvar')).toBeDefined();
    expect(screen.getByText('IELTS 7.0 (A) · LG-10042')).toBeDefined();
    expect(screen.getByText('+998 90 111 22 33')).toBeDefined();
    expect(screen.getByText('Rustam Karimov')).toBeDefined();
    fireEvent.click(screen.getByText('Sozlamalar'));
    expect(p.onSettings).toHaveBeenCalledOnce();
  });

  it('T-265: ota-onasi — kimi va botda bor-yoʻqligi; ikkala joydan ulash ochiladi', () => {
    const p = profile();
    expect([screen.getByText('Onam'), screen.getByText('Otam')]).toHaveLength(2);
    expect([screen.getByText('Botda'), screen.getByText('Botda yoʻq')]).toHaveLength(2);
    fireEvent.click(screen.getByText('+ Qoʻshish'));
    fireEvent.click(screen.getByText('Ota-onani ulash'));
    expect(p.onInvite).toHaveBeenCalledTimes(2);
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
    expect(screen.getByText('Javoblarim')).toBeDefined();
    expect(screen.getByLabelText('2. Xato')).toBeDefined();
    expect(screen.getByLabelText('4. bekor')).toBeDefined();
    expect(screen.getByLabelText('3. Javobsiz')).toBeDefined();
    expect(screen.getByText('Belgilanmadi · toʻgʻrisi: C')).toBeDefined();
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
    expect(screen.queryByText('Javoblarim')).toBeNull();
  });
});
