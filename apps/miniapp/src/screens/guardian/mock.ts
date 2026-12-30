import type { ChildTab } from '@lg/ui-tg';
import { PROFILE, SCHEDULE } from '../teacher/mock-more.js';
import type { ChildSummary } from './home.js';
import type { Invoice, PaymentRow } from './payments.js';
import type { ChildReport } from './report.js';
import type { ChildResults } from './results.js';
import type { AbsenceDay, GuardianTestResult } from '@lg/contracts';

/** T-017c 3-qism maket ma'lumotlari (MG-*). Narx: 650 000 soʻm/oy. */
const d = (iso: string) => new Date(`${iso}+05:00`);

export const CHILDREN: ChildSummary[] = [
  {
    id: 'c1',
    name: 'Aliyeva Madina',
    today: { kind: 'present' },
    // Bugungi dars o'tdi — keyingisi juma kuni.
    next: SCHEDULE[1] && {
      ...SCHEDULE[1],
      startsAt: d('2026-11-14T15:00:00'),
      endsAt: d('2026-11-14T16:30:00'),
    },
    debt: 650_000n,
    dueDate: d('2026-11-10T23:59:00'),
  },
  {
    id: 'c2',
    name: 'Aliyev Sardor',
    today: { kind: 'pending', at: d('2026-11-12T17:00:00') },
    next: SCHEDULE[2],
    debt: -150_000n,
  },
];
export const CHILD_TABS: ChildTab[] = CHILDREN.map((c) => ({
  id: c.id,
  name: c.name.split(' ')[1] ?? c.name,
}));

export const RESULTS: ChildResults = {
  month: PROFILE.month,
  grades: PROFILE.grades,
  comments: [
    {
      id: 'c1',
      date: d('2026-11-09T16:40:00'),
      teacher: 'Karimov Rustam',
      text: PROFILE.comments[0]?.text ?? '',
    },
  ],
  tests: [
    { id: 't1', name: 'Mock IELTS — Reading', date: d('2026-11-10T15:00:00'), percent: 83 },
    { id: 't2', name: 'Unit 5 — Grammar', date: d('2026-11-03T15:00:00'), percent: 76 },
  ],
  progress: [
    { label: '13-okt', value: 3.6 },
    { label: '20-okt', value: 3.9 },
    { label: '27-okt', value: 3.8 },
    { label: '3-noy', value: 4.2 },
    { label: '10-noy', value: 4.4 },
  ],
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
