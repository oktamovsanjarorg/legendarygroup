import type {
  AnnouncementPreviewResponse,
  GroupLeaderboardResponse,
  GroupListItem,
  GroupStudentCounts,
  ImportPreviewResponse,
  RoleCode,
  RosterResult,
  TeacherTestItem,
  TestAudienceOptions,
  TestDetailResponse,
  TestItem,
  TestListItem,
  TestResultItem,
  TestScoreSheet,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { fixedClock } from './data/clock.js';

export const CLOCK = fixedClock('2026-11-16T10:00:00+05:00');

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

function authResponse(path: string): Response | null {
  if (path === '/auth/telegram') {
    return json(200, {
      next: 'done',
      accessToken: 't-teacher',
      user: { id: 'u1', fullName: 'Ali Valiyev', roles: ['teacher'], activeRole: 'teacher' },
    });
  }
  if (path === '/auth/me') {
    return json(200, {
      id: 'u1',
      fullName: 'Ali Valiyev',
      phone: '+998901112233',
      roles: ['teacher' as RoleCode],
      activeRole: 'teacher',
      permissions: ['test.manage', 'announcement.send'],
    });
  }
  return null;
}

function orgResponse(ctx: {
  path: string;
  group: GroupListItem;
  counts: GroupStudentCounts;
  roster: RosterResult;
  board: GroupLeaderboardResponse;
}): Response | null {
  if (ctx.path === '/groups') return json(200, [ctx.group]);
  if (ctx.path === '/groups/student-counts') return json(200, ctx.counts);
  if (ctx.path.split('?')[0] === '/groups/g1/students') return json(200, ctx.roster);
  if (ctx.path === '/grades/groups/g1/leaderboard') return json(200, ctx.board);
  return null;
}

/** Soxta server holati: bitta test (`t-…`), confirm natija yozadi, publish holatni o'zgartiradi. */
interface TestsState {
  list: TestListItem[];
  results: TestResultItem[];
  published: boolean;
}

export const baseTest = (over: Partial<TestItem> = {}): TestItem => ({
  id: 't-new',
  branchId: 'b1',
  groupId: 'g1',
  title: 'Mock IELTS — Reading',
  date: '2026-11-16',
  maxScore: 40,
  sections: [],
  status: 'draft',
  publishedAt: null,
  createdBy: 'u1',
  createdAt: '2026-11-16T10:00:00.000Z',
  updatedAt: '2026-11-16T10:00:00.000Z',
  ...over,
});

/** «Testlar» qatori: qogʻoz test `IELTS B2` guruhida. */
const teacherItem = (x: TestListItem): TeacherTestItem => ({
  id: x.id,
  title: x.title,
  date: x.date,
  mode: x.mode ?? 'offline',
  state: x.status === 'published' ? 'closed' : 'draft',
  opensAt: null,
  closesAt: null,
  questionCount: null,
  groups: [{ id: 'g1', name: 'IELTS B2' }],
  students: 0,
  audience: 1,
  submitted: x.resultsCount,
  averagePercent: null,
});

/** «Kimga»: ikki guruh; Vali ikkalasida ham bor. */
export const AUDIENCE: TestAudienceOptions = {
  groups: [
    { id: 'g1', name: 'IELTS B2', role: 'main' },
    { id: 'g2', name: 'IELTS B1', role: 'assistant' },
  ],
  students: [
    { id: 's1', fullName: 'Hasan Valiyev', groupIds: ['g1'] },
    { id: 's2', fullName: 'Vali Karimov', groupIds: ['g1', 'g2'] },
    { id: 's3', fullName: 'Oʻgʻiloy Sobirova', groupIds: ['g2'] },
  ],
};

/** Ball varagʻi (T-556): bittasi titul kodi bilan, bittasi darsga kelmagan. */
const SHEET: TestScoreSheet = {
  groupNames: ['IELTS B2'],
  students: [
    { id: 's1', fullName: 'Hasan Valiyev', code: 104, absent: false },
    { id: 's2', fullName: 'Vali Karimov', code: 10_042, absent: true },
  ],
};

type Body = { title?: string; date?: string; maxScore?: number } | null;

function createTest(body: Body, st: TestsState): Response {
  const created = baseTest({
    title: body?.title ?? '',
    date: body?.date ?? '',
    maxScore: body?.maxScore ?? 0,
  });
  st.list.push({ ...created, resultsCount: 0 });
  return json(201, created);
}

function testDetail(st: TestsState): Response {
  const detail: TestDetailResponse = {
    ...baseTest({ status: st.published ? 'published' : 'draft' }),
    results: st.results,
  };
  return json(200, detail);
}

function testListOrDetailResponse(path: string, method: string, body: Body, st: TestsState) {
  if (path.startsWith('/tests/mine')) return json(200, st.list.map(teacherItem));
  if (path === '/tests/whom') return json(200, AUDIENCE);
  if (path === '/tests' && method === 'POST') return createTest(body, st);
  if (method === 'POST' && /^\/tests\/t-[^/]+\/publish$/.test(path)) {
    st.published = true;
    return json(201, baseTest({ status: 'published' }));
  }
  if (method === 'GET' && /^\/tests\/t-[^/]+$/.test(path)) return testDetail(st);
  if (path.endsWith('/score-sheet')) return json(200, SHEET);
  return null;
}

function testImportActionsResponse(
  path: string,
  method: string,
  st: TestsState,
  x: { preview?: ImportPreviewResponse; body?: Body },
): Response | null {
  const { preview, body } = x;
  if (path.includes('/import-preview') && method === 'POST') {
    return json(200, preview ?? { matched: [], suggested: [], unmatched: [] });
  }
  if (path.endsWith('/results') && method === 'POST') {
    const items = (body as { results: { studentId: string; score: number }[] }).results;
    st.results = [
      ...st.results.filter((r) => !items.some((i) => i.studentId === r.studentId)),
      ...items.map((i) => ({
        id: `r-${i.studentId}`,
        testId: 't-new',
        studentId: i.studentId,
        score: i.score,
        percentage: 0,
        sectionScores: [],
        version: 1,
        createdAt: '2026-11-16T10:00:00.000Z',
        updatedAt: '2026-11-16T10:00:00.000Z',
      })),
    ];
    return json(201, { success: true });
  }
  if (path.includes('/import-confirm') && method === 'POST') {
    st.results = (preview?.matched ?? []).map((m) => ({
      id: `r-${m.studentId}`,
      testId: 't-new',
      studentId: m.studentId,
      studentName: m.studentName,
      score: m.score,
      percentage: 0,
      sectionScores: [],
      version: 1,
      createdAt: '2026-11-16T10:00:00.000Z',
      updatedAt: '2026-11-16T10:00:00.000Z',
    }));
    return json(201, { success: true });
  }
  return null;
}

function announceResponse(path: string, method: string): Response | null {
  if (path.includes('/announcements/preview')) {
    return json(200, {
      targetType: 'group',
      targetId: 'g1',
      blockedCount: 0,
      recipientCount: 12,
      sampleRecipients: [],
    } satisfies AnnouncementPreviewResponse);
  }
  if (path === '/announcements' && method === 'POST') {
    return json(201, { id: 'a1', success: true });
  }
  return null;
}

function buildMockOrgData(isAssistant?: boolean) {
  const mainTeacherId = isAssistant ? 'u2' : 'u1';
  const group: GroupListItem = {
    id: 'g1',
    name: 'IELTS B2',
    status: 'active',
    course: { id: 'c1', name: 'Ingliz tili' },
    room: { id: 'r1', name: '101-xona' },
    monthlyPrice: '650000',
    maxStudents: 15,
    startDate: '2026-01-01',
    endDate: null,
    mainTeacher: { id: mainTeacherId, fullName: 'Asosiy Ustoz' },
    slots: [],
  };

  const counts: GroupStudentCounts = { date: '2026-11-16', counts: { g1: 1 } };
  const roster: RosterResult = {
    date: '2026-11-16',
    capacity: 15,
    items: [
      {
        enrollmentId: 'e1',
        studentId: 's1',
        code: 101,
        fullName: 'Hasan Valiyev',
        state: 'active',
      },
    ],
  };

  const board: GroupLeaderboardResponse = {
    groupId: '00000000-0000-0000-0000-000000000001',
    groupName: 'IELTS B2',
    students: [
      {
        studentId: 's1',
        studentName: 'Hasan',
        studentCode: '101',
        rank: 1,
        attendanceRatePercent: 90,
        averageGrade: 5,
        averageTestScorePercent: 90,
        compositeScore: 90,
        totalLessons: 10,
        attendedLessons: 9,
      },
    ],
  };

  return { group, counts, roster, board };
}

export function setupApi(opts: {
  isAssistant?: boolean;
  tests?: TestListItem[];
  preview?: ImportPreviewResponse;
  results?: TestResultItem[];
}) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  const org = buildMockOrgData(opts.isAssistant);
  const st: TestsState = {
    list: [...(opts.tests ?? [])],
    results: opts.results ?? [],
    published: false,
  };

  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const body: Body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ method, path, body });

    return (
      authResponse(path) ??
      orgResponse({
        path,
        group: org.group,
        counts: org.counts,
        roster: org.roster,
        board: org.board,
      }) ??
      testListOrDetailResponse(path, method, body, st) ??
      testImportActionsResponse(path, method, st, { preview: opts.preview, body }) ??
      announceResponse(path, method) ??
      json(404, { code: 'NOT_FOUND' })
    );
  });

  return calls;
}

/** Guruh sahifasidagi «Testlar» (yon panelda ham shu nomli band bor — sahifadagisi oxirgisi). */
export async function openGroupTests() {
  await userEvent.click(await screen.findByRole('button', { name: t.tabs.students }));
  await userEvent.click(await screen.findByText('IELTS B2'));
  await screen.findByRole('heading', { name: 'IELTS B2' });
  const entry = screen.getAllByText(t.groups.tests).at(-1);
  if (!entry) throw new Error('guruhda «Testlar» yoʻq');
  await userEvent.click(entry);
  await screen.findByRole('button', { name: t.testsHub.new });
}
