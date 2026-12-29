import type { StripDay } from '@lg/ui-tg';
import type { TodoItem } from '../../data/staff-todo.js';
import type { TeacherLesson } from '../../data/teacher-day.js';
import type { GroupRow, TeacherStudent } from '../../data/teacher-students.js';

/** Ustoz tablari maketi (T-557) — toʻqima maʼlumot. */
export const HOME_TODAY = '2026-12-26';

export const WEEK: StripDay[] = [1, 2, 1, 2, 1, 2, 0].map((count, i) => ({
  date: `2026-12-${21 + i}`,
  day: 21 + i,
  busy: count > 0,
  count,
}));

const lesson = (over: Partial<TeacherLesson>): TeacherLesson => ({
  id: 'L1',
  date: HOME_TODAY,
  groupId: 'g1',
  group: '9-A matematika',
  teacher: 'Karimova Nodira',
  room: '1-xona',
  start: '09:00',
  end: '10:30',
  state: 'mark',
  came: 0,
  expected: 11,
  role: 'main',
  students: 11,
  ongoing: false,
  missed: false,
  ...over,
});

export const DAY_LESSONS: TeacherLesson[] = [
  lesson({}),
  lesson({
    id: 'L2',
    groupId: 'g3',
    group: 'Ingliz tili B1',
    room: '2-xona',
    start: '11:00',
    end: '12:30',
    state: 'now',
    expected: 8,
    role: 'assistant',
    students: 8,
    ongoing: true,
  }),
];
export const OLD_LESSONS: TeacherLesson[] = [
  lesson({ id: 'L0', date: '2026-12-25', group: '10-B matematika', groupId: 'g2', start: '14:00' }),
];

export const TEACHER_TODOS: TodoItem[] = [
  {
    key: 'chat',
    icon: 'chat',
    title: 'Xabarlar',
    hint: 'Javob kutyapti',
    count: 3,
    to: '/staff/chat',
  },
  {
    key: 'test',
    icon: 'tests',
    title: '5-mavzu: kasrlar',
    hint: 'Test ochiq · ertaga 20:00 gacha',
    count: '3/11',
    to: '/tests/$testId',
  },
  {
    key: 'behind',
    icon: 'behind',
    title: 'Orqada qolayotganlar',
    hint: 'Davomati yoki bahosi past',
    count: 10,
    to: '/results/attention',
  },
];

export const GROUP_ROWS: GroupRow[] = [
  {
    id: 'g1',
    name: '9-A matematika',
    short: '9-A',
    courseName: 'Matematika',
    studentCount: 11,
    role: 'main',
    next: { date: HOME_TODAY, time: '09:00' },
  },
  {
    id: 'g2',
    name: '10-B matematika',
    short: '10-B',
    courseName: 'Matematika',
    studentCount: 9,
    role: 'main',
    next: { date: '2026-12-28', time: '14:00' },
  },
  {
    id: 'g3',
    name: 'Ingliz tili B1',
    short: 'B1',
    courseName: 'Ingliz tili',
    studentCount: 8,
    role: 'assistant',
    next: null,
  },
];

const student = (id: string, name: string, over: Partial<TeacherStudent>): TeacherStudent => ({
  id,
  name,
  groupIds: ['g1'],
  absent: 0,
  noBot: false,
  code: null,
  ...over,
});
export const TEACHER_STUDENTS: TeacherStudent[] = [
  student('s1', 'Abdurahmonov Muhammadamin', { groupIds: ['g2'], absent: 2 }),
  student('s2', 'Aliyev Jasur', { absent: 2, code: 101 }),
  student('s3', 'Berdiyev Islom', { code: 105 }),
  student('s4', 'Boboyeva Rayhona', { groupIds: ['g3'], noBot: true }),
  student('s5', 'Gʻaniyeva Shahzoda', { groupIds: ['g1', 'g2'], absent: 4 }),
];
