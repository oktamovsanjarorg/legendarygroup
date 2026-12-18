import type {
  AttentionResponse,
  JournalResponse,
  OverviewResponse,
  ResultsSummary,
  StudentResultsResponse,
  TestResultsResponse,
} from '@lg/contracts';

/** «Natijalar» namunalari (T-214): Storybook va ekran testlari. */

const G1 = '01900000-0000-7000-8000-0000000000a1';
const S1 = '01900000-0000-7000-8000-0000000000b1';
const S2 = '01900000-0000-7000-8000-0000000000b2';
const T1 = '01900000-0000-7000-8000-0000000000c1';

export const summary = (o: Partial<ResultsSummary> = {}): ResultsSummary => ({
  lessons: 12,
  marked: 12,
  present: 10,
  late: 1,
  absent: 1,
  excused: 0,
  attendancePct: 91.7,
  homework: { avg: 4.5, pct: 90, count: 10, missing: 0 },
  activity: { avg: 4.8, pct: 96, count: 8 },
  tests: { avgPct: 86, count: 2, missed: 0 },
  oral: { passed: 3, total: 4 },
  ...o,
});

const weak = summary({
  present: 6,
  absent: 6,
  attendancePct: 50,
  homework: { avg: 3, pct: 60, count: 5, missing: 3 },
  tests: { avgPct: 40, count: 1, missed: 1 },
  oral: { passed: 0, total: 1 },
});

const group = {
  id: G1,
  name: 'Ingliz tili B1',
  courseName: 'Ingliz tili',
  teacherName: 'Dilnoza Rahimova',
  scale: '0_5' as const,
  kinds: ['homework' as const, 'activity' as const],
};

export const overviewMock: OverviewResponse = {
  by: 'group',
  from: '2026-12-01',
  to: '2026-12-31',
  rows: [
    {
      id: G1,
      name: 'Ingliz tili B1',
      hint: 'Dilnoza Rahimova',
      groups: 1,
      students: 12,
      lessons: 12,
      attendancePct: 88.5,
      homeworkPct: 82,
      homeworkMissing: 4,
      activityPct: 90,
      testPct: 76,
      attention: 1,
    },
    {
      id: 'g2',
      name: 'Matematika 9',
      hint: null,
      groups: 1,
      students: 9,
      lessons: 8,
      attendancePct: 64,
      homeworkPct: 55,
      homeworkMissing: 9,
      activityPct: null,
      testPct: null,
      attention: 0,
    },
  ],
  total: {
    id: 'total',
    name: 'Jami',
    hint: null,
    groups: 2,
    students: 21,
    lessons: 20,
    attendancePct: 78.2,
    homeworkPct: 70.1,
    homeworkMissing: 13,
    activityPct: 90,
    testPct: 76,
    attention: 1,
  },
};

export const attentionMock: AttentionResponse = {
  from: '2026-12-01',
  to: '2026-12-31',
  rows: [
    {
      studentId: S2,
      code: 10002,
      fullName: 'Bekzod Oʻrinov',
      groupId: G1,
      groupName: 'Ingliz tili B1',
      teacherName: 'Dilnoza Rahimova',
      reasons: ['attendance', 'homework', 'tests'],
      summary: weak,
    },
  ],
};

export const journalMock: JournalResponse = {
  group,
  from: '2026-12-01',
  to: '2026-12-31',
  lessons: [
    { id: 'l1', date: '2026-12-02', topic: 'Present Simple' },
    { id: 'l2', date: '2026-12-04', topic: null },
  ],
  tests: [{ id: T1, title: 'Unit 1', date: '2026-12-05', maxScore: 50 }],
  orals: [{ id: 'o1', date: '2026-12-04', topic: 'Present Perfect' }],
  students: [
    {
      id: S1,
      code: 10001,
      fullName: 'Aziza Karimova',
      cells: [
        { att: 'present', lateMin: null, hw: 5, act: 4 },
        { att: 'late', lateMin: 10, hw: 4, act: null },
      ],
      scores: [45],
      orals: [{ passed: true, note: null }],
      summary: summary(),
    },
    {
      id: S2,
      code: 10002,
      fullName: 'Bekzod Oʻrinov',
      cells: [null, { att: 'absent', lateMin: null, hw: null, act: null }],
      scores: [null],
      orals: [{ passed: false, note: 'Takrorlasin' }],
      summary: weak,
    },
  ],
  totals: {
    lessons: 2,
    attendancePct: 66.7,
    homeworkPct: 75,
    activityPct: 80,
    testPct: 90,
    oralPassed: 1,
    oralTotal: 2,
  },
};

export const studentMock: StudentResultsResponse = {
  student: { id: S1, code: 10001, fullName: 'Aziza Karimova' },
  from: '2026-12-01',
  to: '2026-12-31',
  groups: [
    {
      group,
      lessons: [
        {
          date: '2026-12-02',
          topic: 'Present Simple',
          cell: { att: 'present', lateMin: null, hw: 5, act: 4 },
        },
        { date: '2026-12-04', topic: null, cell: { att: 'late', lateMin: 10, hw: 4, act: null } },
      ],
      tests: [
        { id: T1, title: 'Unit 1', date: '2026-12-05', maxScore: 50, score: 45, pct: 90, rank: 1 },
      ],
      comments: [{ date: '2026-12-04', text: 'Juda faol', author: 'Dilnoza Rahimova' }],
      orals: [{ date: '2026-12-04', topic: 'Present Perfect', passed: true, note: null }],
      summary: summary(),
    },
  ],
  overall: summary(),
};

export const testMock: TestResultsResponse = {
  test: {
    id: T1,
    title: 'Unit 1',
    date: '2026-12-05',
    maxScore: 50,
    groupId: G1,
    groupName: 'Ingliz tili B1',
    sections: [],
  },
  rows: [
    {
      rank: 1,
      studentId: S1,
      code: 10001,
      fullName: 'Aziza Karimova',
      score: 45,
      pct: 90,
      sections: [],
    },
  ],
  missing: [{ studentId: S2, code: 10002, fullName: 'Bekzod Oʻrinov' }],
  stats: { count: 1, avgPct: 90, medianPct: 90, maxPct: 90, minPct: 90 },
};
