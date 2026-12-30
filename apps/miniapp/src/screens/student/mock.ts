import type {
  LessonDto,
  MyOnlineTestItem,
  StudentGuardian,
  StudentListRow,
  StudentProgressResponse,
} from '@lg/contracts';
import { familyLessons } from '../../data/family-lessons.js';
import type { AttendanceRow } from '../../data/guardian-map.js';
import { homeWeek } from '../../data/home-lessons.js';
import type { StudentTodayProps } from './today.js';

/** M-STU-* maket maʼlumotlari (faqat Storybook). */
export const LESSON: LessonDto = {
  id: 'l1',
  group: { id: 'g1', name: 'IELTS 7.0 (A)' },
  date: '2026-11-18',
  startTime: '14:00',
  endTime: '15:30',
  room: { id: 'r1', name: '101-xona' },
  teacher: { id: 'u1', name: 'Rustam Karimov' },
  isSubstitute: false,
  roomOverridden: false,
  status: 'scheduled',
  kind: 'regular',
  cancelReason: null,
  cancelSource: null,
  compensation: null,
  makeupLessonId: null,
  makeupForLessonId: null,
  topic: null,
};

export const STUDENT: StudentListRow = {
  id: 's1',
  code: 10042,
  fullName: 'Aliyev Anvar',
  birthDate: null,
  phone: '+998901112233',
  archivedAt: null,
  groups: [{ id: 'g1', name: 'IELTS 7.0 (A)' }],
  frozen: false,
  guardian: null,
  course: null,
};

export const PROGRESS: StudentProgressResponse = {
  studentId: 's1',
  studentName: 'Anvar Aliyev',
  groupId: 'g1',
  groupName: 'IELTS 7.0 (A)',
  rank: 2,
  totalStudents: 12,
  averageGrade: 4.5,
  attendanceRatePercent: 92,
  averageTestScorePercent: 81,
  compositeScore: 86,
  gradesTrend: [
    { lessonId: 'l1', date: '2026-11-03', kind: 'grade', value: 70 },
    { lessonId: 'l2', date: '2026-11-10', kind: 'grade', value: 85 },
    { lessonId: 'l3', date: '2026-11-14', kind: 'grade', value: 90 },
  ],
  attendanceTrend: [
    ['20', '10', 'present'],
    ['27', '10', 'late'],
    ['03', '11', 'present'],
    ['07', '11', 'excused'],
    ['10', '11', 'present'],
    ['14', '11', 'absent'],
  ].map(([day, month, status], i) => ({
    lessonId: `a${i}`,
    date: `2026-${month}-${day}`,
    status: status ?? '',
    lateMinutes: status === 'late' ? 10 : null,
  })),
  testResults: [
    {
      testId: 't1',
      title: 'Mock Exam #1',
      date: '2026-11-07',
      score: 34,
      maxScore: 40,
      percent: 85,
    },
    { testId: 't2', title: 'Listening', date: '2026-11-14', score: 18, maxScore: 25, percent: 72 },
  ],
};

/** Shu haftaning ikkinchi darsi — ertadan keyin. */
export const NEXT_LESSON: LessonDto = { ...LESSON, id: 'l2', date: '2026-11-20' };

export const TODAY = '2026-11-18';
/** Dars boshlanishidan oldin (13:00) va u tugagach (17:00). */
export const BEFORE = new Date('2026-11-18T13:00:00+05:00');
export const AFTER = new Date('2026-11-18T17:00:00+05:00');

/** T-263: «Bugun» tepasidagi ochiq testlar. */
const OPEN_TEST: MyOnlineTestItem = {
  testId: 't1',
  title: 'IELTS Reading mock #3',
  date: '2026-11-18',
  state: 'open',
  opensAt: '2026-11-18T04:00:00Z',
  closesAt: '2026-11-18T10:30:00Z',
  timeLimitMin: 60,
  questionCount: 40,
  attempt: null,
};
export const OPEN_TESTS: MyOnlineTestItem[] = [
  OPEN_TEST,
  {
    testId: 't2',
    title: 'Grammar quiz',
    date: '2026-11-18',
    state: 'open',
    opensAt: '2026-11-18T04:00:00Z',
    closesAt: null,
    timeLimitMin: 20,
    questionCount: 15,
    attempt: { status: 'started', deadlineAt: '2026-11-18T08:12:00Z', score: null },
  },
];

/** T-263: oxirgi natija. */
export const SCORED_TEST: MyOnlineTestItem = {
  ...OPEN_TEST,
  testId: 't0',
  title: 'Vocabulary test',
  date: '2026-11-15',
  state: 'closed',
  attempt: {
    status: 'submitted',
    deadlineAt: null,
    score: {
      rawMilli: '17000',
      maxMilli: '20000',
      percent: 85,
      scaled: null,
      grade: null,
      correct: 17,
      wrong: 2,
      blank: 1,
    },
  },
  questionCount: 20,
};

/** T-265: ulangan ota-onalar (telefon oʻquvchiga koʻrinmaydi). */
export const GUARDIANS: StudentGuardian[] = [
  {
    guardianId: 'gd1',
    fullName: 'Dilnoza Aliyeva',
    phone: null,
    relation: 'mother',
    isPrimary: true,
    notify: true,
    linked: true,
  },
  {
    guardianId: 'gd2',
    fullName: 'Rustam Aliyev',
    phone: null,
    relation: 'father',
    isPrimary: false,
    notify: true,
    linked: false,
  },
];

const noop = () => undefined;
/** «Bugun» ekrani: shu haftada ikki dars. */
export function todayProps(now: Date = BEFORE, mark?: AttendanceRow['status']): StudentTodayProps {
  const lessons = [LESSON, NEXT_LESSON];
  const marks = mark ? [{ lessonId: LESSON.id, status: mark, lateMinutes: null }] : [];
  return {
    studentName: STUDENT.fullName,
    today: TODAY,
    days: homeWeek(TODAY, lessons),
    selected: TODAY,
    onSelect: noop,
    lessons: familyLessons(lessons, marks as AttendanceRow[], now),
    onSchedule: noop,
    onAbsence: noop,
    onChat: noop,
  };
}
