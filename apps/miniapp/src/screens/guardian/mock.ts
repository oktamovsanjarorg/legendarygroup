import type { AbsenceDay, GuardianHome, GuardianTestResult } from '@lg/contracts';
import type { ChildTab } from '@lg/ui-tg';
import { type ChildCharts, monthMarks } from '../../data/child-charts.js';
import type { ChildSummary } from '../../data/child-home.js';
import type { FamilyLesson } from '../../data/family-lessons.js';
import type { CardMonth } from '../../data/student-card.js';
import { PROFILE } from '../teacher/mock-more.js';
import type { Invoice, PaymentRow } from './payments.js';
import type { ChildReport } from './report.js';
import type { ChildResults } from './results.js';

/** T-017c 3-qism maket ma'lumotlari (MG-*). Narx: 650 000 soʻm/oy. */
const d = (iso: string) => new Date(`${iso}+05:00`);

/** Bosh sahifa maketi: 2026-12-26, shanba, 14:00 — dars tugagan. */
export const TODAY = '2026-12-26';
export const NOW_MS = d(`${TODAY}T14:00:00`).getTime();

const lesson = (over: Partial<FamilyLesson>): FamilyLesson => ({
  id: 'l1',
  date: TODAY,
  start: '09:00',
  end: '10:30',
  group: '9-A matematika',
  teacher: 'Karimova Nodira',
  room: '1-xona',
  phase: 'past',
  mark: null,
  ...over,
});
/** Bugungi dars holatlari (MG-01 koʻk karta). */
export const LESSON_TODAY = {
  done: lesson({}),
  ahead: lesson({ phase: 'ahead' }),
  now: lesson({ phase: 'now' }),
  present: lesson({ mark: { status: 'present', lateMinutes: null } }),
  late: lesson({ mark: { status: 'late', lateMinutes: 12 } }),
  absent: lesson({ mark: { status: 'absent', lateMinutes: null } }),
  excused: lesson({ mark: { status: 'excused', lateMinutes: null } }),
  next: lesson({ id: 'l2', date: '2026-12-29', phase: 'ahead' }),
};

const month = (invoiceId: string, name: string, status: CardMonth['status']): CardMonth => ({
  invoiceId,
  name,
  amount: '800',
  status,
});

export const CHILDREN: ChildSummary[] = [
  {
    id: 'c1',
    name: 'Tursunova Malika',
    about: '9-A matematika · Se Pa Sh, 09:00',
    lessons: [LESSON_TODAY.done, LESSON_TODAY.next],
    debt: 800_000n,
    owed: { from: '2026-12', to: '2026-12', dueDate: '2026-12-10' },
    months: [month('i10', 'Okt', 'paid'), month('i11', 'Noy', 'paid'), month('i12', 'Dek', 'open')],
    paid: {
      tone: 'success',
      title: 'Noyabr toʻlangan',
      state: '30-noyabrgacha',
      paymentId: 'p1',
      receiptNumber: 'LG-2026-000418',
    },
  },
  {
    id: 'c2',
    name: 'Tursunov Sardor',
    about: 'Ingliz tili B1 · Du Ch Ju, 15:00',
    lessons: [LESSON_TODAY.next],
    debt: -150_000n,
    owed: null,
    months: [month('i22', 'Dek', 'paid')],
    paid: null,
  },
];
export const CHILD_TABS: ChildTab[] = CHILDREN.map((c) => ({ id: c.id, name: c.name }));

/** T-260: yangiliklar, ochiq test va oxirgi natija. */
export const HOME: GuardianHome = {
  studentId: 'c1',
  attention: [{ kind: 'debt', amount: '800000', dueDate: '2026-12-10' }],
  lastTest: null,
  assignedTests: [
    {
      testId: 'a1',
      title: '5-mavzu: kasrlar',
      questionCount: 5,
      closesAt: '2026-12-27T15:00:00Z',
      status: 'not_started',
    },
  ],
};
export const HOME_NEWS: GuardianHome = {
  studentId: 'c1',
  attention: [
    { kind: 'debt', amount: '800000', dueDate: '2026-12-10' },
    { kind: 'absent_today', groupName: '9-A matematika' },
    { kind: 'new_result', testId: 'tt', title: 'Oraliq test', percent: 64 },
    { kind: 'center_reply', at: '2026-12-26T09:00:00Z', text: 'Ertaga kelsangiz boʻladi' },
  ],
  lastTest: {
    testId: 'tt',
    title: 'Oraliq test',
    date: '2026-12-24',
    percent: 64,
    groupAverage: 70,
  },
};

export const RESULTS: ChildResults = {
  comments: [
    {
      id: 'c1',
      date: d('2026-11-09T16:40:00'),
      teacher: 'Karimov Rustam',
      text: PROFILE.comments[0]?.text ?? '',
    },
  ],
  tests: 80,
  charts: {
    lessons: [
      { id: '2026-11-26', date: '2026-11-26', status: 'present', grade: null, activity: null },
      { id: '2026-11-28', date: '2026-11-28', status: 'present', grade: null, activity: null },
      { id: '2026-12-01', date: '2026-12-01', status: 'late', grade: null, activity: null },
      { id: '2026-12-03', date: '2026-12-03', status: 'present', grade: null, activity: null },
      { id: '2026-12-05', date: '2026-12-05', status: 'present', grade: 100, activity: null },
      { id: '2026-12-08', date: '2026-12-08', status: 'present', grade: null, activity: null },
      { id: '2026-12-10', date: '2026-12-10', status: 'present', grade: 87, activity: null },
      { id: '2026-12-12', date: '2026-12-12', status: 'absent', grade: null, activity: null },
      { id: '2026-12-15', date: '2026-12-15', status: 'absent', grade: null, activity: null },
    ],
    came: 7,
    counted: 9,
    missedInRow: 2,
    attendance: [
      { date: '2026-11-23', label: '23-noy', value: 100 },
      { date: '2026-11-30', label: '30-noy', value: 100 },
      { date: '2026-12-07', label: '7-dek', value: 67 },
      { date: '2026-12-14', label: '14-dek', value: 0 },
    ],
    activity: [],
    grades: [
      { date: '2026-12-05', label: '5-dek', value: 100 },
      { date: '2026-12-10', label: '10-dek', value: 87 },
    ],
    tests: [
      { date: '2026-11-03', label: '3-noy', detail: 'Unit 5 — Grammar', value: 76 },
      { date: '2026-11-10', label: '10-noy', detail: 'Mock IELTS — Reading', value: 83 },
    ],
    testCount: 2,
  },
};

/** Dekabr kunlari: bugungi darsning belgisi hali yoʻq. */
export const MONTH = monthMarks(
  RESULTS.charts.lessons,
  [
    { id: '2026-12-26', date: '2026-12-26', status: 'scheduled', group: { id: 'g1', name: '9-A' } },
  ] as never,
  TODAY,
  'g1',
);

/** Yangi oʻquvchi: hali hech narsa yoʻq. */
const NO_CHARTS: ChildCharts = {
  lessons: [],
  came: 0,
  counted: 0,
  missedInRow: 0,
  attendance: [],
  grades: [],
  activity: [],
  tests: [],
  testCount: 0,
};
export const RESULTS_EMPTY: ChildResults = { comments: [], tests: null, charts: NO_CHARTS };

export const TEST_RESULT: GuardianTestResult = {
  testId: 't1',
  title: 'Mock IELTS — Reading',
  date: '2026-11-10',
  percent: 82.5,
  rawMilli: '33000',
  maxMilli: '40000',
  scaled: null,
  grade: null,
  correct: 33,
  wrong: 5,
  blank: 2,
  sections: [
    { id: 'Passage 1', correct: 12, wrong: 1, blank: 0, percent: 92.3 },
    { id: 'Passage 2', correct: 11, wrong: 2, blank: 0, percent: 84.6 },
    { id: 'Passage 3', correct: 10, wrong: 2, blank: 2, percent: 71.4 },
  ],
  groupAverage: 71,
  participants: 14,
  hardest: [
    { q: 37, correctPct: 14, state: 'wrong' },
    { q: 22, correctPct: 21, state: 'correct' },
    { q: 39, correctPct: 29, state: 'blank' },
  ],
  closed: true,
};

export const WEEKLY: ChildReport = {
  kind: 'weekly',
  childName: 'Aliyeva Madina',
  period: '3–9-noyabr',
  attended: 3,
  total: 3,
  averageGrade: '4,2',
  debt: 650_000n,
  comments: [{ teacher: 'Karimov Rustam', text: PROFILE.comments[0]?.text ?? '' }],
  hasPdf: false,
};
export const MONTHLY: ChildReport = {
  ...WEEKLY,
  kind: 'monthly',
  period: 'Oktyabr 2026',
  attended: 11,
  total: 12,
  averageGrade: '4,0',
  debt: 0n,
  hasPdf: true,
};

export const INVOICES: Invoice[] = [
  {
    id: 'i11',
    month: 'Noyabr 2026',
    amount: 650_000n,
    paid: 0n,
    dueDate: d('2026-11-10T23:59:00'),
    overdue: true,
  },
  {
    id: 'i10',
    month: 'Oktyabr 2026',
    amount: 650_000n,
    paid: 650_000n,
    dueDate: d('2026-10-10T23:59:00'),
    overdue: false,
  },
  {
    id: 'i09',
    month: 'Sentyabr 2026',
    amount: 650_000n,
    paid: 650_000n,
    dueDate: d('2026-09-10T23:59:00'),
    overdue: false,
  },
];
export const INVOICES_PARTIAL: Invoice[] = INVOICES.map((i) =>
  i.id === 'i11' ? { ...i, paid: 300_000n, overdue: false } : i,
);

export const PAYMENTS: PaymentRow[] = [
  {
    id: 'p2',
    date: d('2026-10-08T12:10:00'),
    amount: 650_000n,
    method: 'transfer',
    receiptNo: 'LG-2026-000418',
  },
  {
    id: 'p1',
    date: d('2026-09-05T10:30:00'),
    amount: 650_000n,
    method: 'cash',
    receiptNo: 'LG-2026-000233',
  },
];

export const CARD = { number: '8600 1234 5678 9012', holder: 'LEGENDARY GROUP MCHJ' };

/** MG-08: yaqin dars kunlari; biriga sabab aytilgan. */
export const ABSENCE_TODAY = '2026-11-12';
export const ABSENCE_DAYS: AbsenceDay[] = ['12', '13', '16', '18', '20', '23'].map((day, i) => ({
  date: `2026-11-${day}`,
  lessons: [
    { startTime: '15:00', groupName: 'IELTS 7.0 — B2-guruh' },
    ...(i === 1 ? [{ startTime: '17:00', groupName: 'Matematika — A3' }] : []),
  ],
  reason: i === 2 ? 'Oilaviy sabab' : null,
}));
