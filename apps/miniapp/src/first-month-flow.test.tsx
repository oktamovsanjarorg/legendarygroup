import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

/** T-532 (BR-3): «Toʻliq oy» yoki «Qolgan darslar» — ekrandan API soʻrovigacha. Bugun — 2026-11-16. */
const TODAY = '2026-11-16';
const STUDENT = {
  id: 's1',
  code: 7,
  fullName: 'Karimov Bobur',
  phone: null,
  archivedAt: null,
  groups: [],
};
const KPI = {
  revenueToday: '0',
  revenueYesterday: '0',
  attendance: 0,
  unmarked: 0,
  absentToday: 0,
  queue: 0,
  approvals: 0,
  todayLessons: [],
};
const GROUP = {
  id: 'g1',
  name: 'Matematika 9',
  status: 'active',
  course: { id: 'c1', name: 'Matematika' },
  mainTeacher: { id: 't1', fullName: 'Rustamov Aziz' },
};
const JOIN = {
  id: 'r1',
  fullName: 'Karimov Bobur',
  phone: '+998901234567',
  phoneVerified: true,
  username: null,
  createdAt: '2026-11-15T05:00:00Z',
  suggestions: [],
};

const DATA: Record<string, unknown> = {
  '/dashboard/director': KPI,
  '/students/join-requests': [JOIN],
  '/groups': [GROUP],
  '/students': { items: [STUDENT], nextCursor: null },
  '/students/s1': { ...STUDENT, guardians: [] },
  '/students/s1/enrollments': [],
};

function open(role: 'director' | 'teacher', permissions: string[], askFor = (_: string) => true) {
  const posts: { path: string; body: unknown }[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: [role], activeRole: role };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (init?.body) {
      posts.push({ path, body: JSON.parse(String(init.body)) });
      return json(200, { id: 's9', result: 'ok' });
    }
    if (path.startsWith('/billing/first-month?'))
      return json(200, {
        period: '2026-11',
        monthlyPrice: '450000',
        amount: '103000',
        lessonsLeft: 3,
        lessonsTotal: 13,
        askFullMonth: askFor(path),
      });
    const body = DATA[path.split('?')[0] ?? ''];
    return body ? json(200, body) : json(404, { code: 'NOT_FOUND' });
  });
  narrow();
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  return { wa, posts };
}
const press = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));
const pickFull = async () =>
  fireEvent.click(await screen.findByRole('radio', { name: /Toʻliq oy/ }));
const toNew = async () => {
  await press(t.staffMore.items.newStudent);
  fireEvent.change(await screen.findByLabelText(t.staffNew.fullName), {
    target: { value: STUDENT.fullName },
  });
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-532: oy oʻrtasida kelgan — qancha toʻlaydi', () => {
  it('Yangi oʻquvchi: tanlov yuboriladi; sana savolsiz kunga oʻtsa — yuborilmaydi', async () => {
    const { wa, posts } = open('director', ['student.manage'], (p) => p.endsWith(TODAY));
    await toNew();
    fireEvent.change(screen.getByLabelText(t.staffNew.phone), { target: { value: '901234567' } });
    await press(/Matematika 9/);
    await pickFull();
    const date = screen.getByLabelText(t.staffNew.startDate);
    fireEvent.change(date, { target: { value: '2026-11-01' } });
    await waitFor(() => expect(screen.queryByRole('radiogroup')).toBeNull());
    await waitFor(() => expect(screen.getByText(/3\/13/)).toBeTruthy());
    act(() => wa.MainButton.click());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ path: '/students' });
    expect((posts[0]?.body as { enrollment: object }).enrollment).toEqual({
      groupId: 'g1',
      startDate: '2026-11-01',
    });
    cleanup();

    const again = open('director', ['student.manage']);
    await toNew();
    fireEvent.change(screen.getByLabelText(t.staffNew.phone), { target: { value: '901234567' } });
    await press(/Matematika 9/);
    await pickFull();
    act(() => again.wa.MainButton.click());
    await waitFor(() => expect(again.posts).toHaveLength(1));
    expect((again.posts[0]?.body as { enrollment: object }).enrollment).toEqual({
      groupId: 'g1',
      startDate: TODAY,
      firstMonthFull: true,
    });
  });

  it('mavjud oʻquvchini guruhga yozish: xuddi shu savol', async () => {
    const { wa, posts } = open('director', ['student.manage']);
    await toNew();
    await press(new RegExp(t.staffExisting.add));
    await screen.findByRole('heading', { name: t.staffEnroll.title });
    await press(/Matematika 9/);
    expect(await screen.findByText(/Dekabrdan har oy 450.000/)).toBeTruthy();
    expect(screen.queryByText(t.staffEnroll.startHint)).toBeNull();
    await pickFull();
    act(() => wa.MainButton.click());
    await waitFor(() =>
      expect(posts).toContainEqual({
        path: '/enrollments',
        body: { studentId: 's1', groupId: 'g1', startDate: TODAY, firstMonthFull: true },
      }),
    );
  });

  const toJoinGroup = async () => {
    await press(new RegExp(t.joinReq.title));
    await press(/Karimov Bobur/);
    await press(t.joinReq.group);
    await press(/Matematika 9/);
  };
  const decision = { action: 'group', groupId: 'g1', confirmNew: true };

  it('bot soʻrovi saqlangach roʻyxat ochiladi (scrollIntoView Promise qaytaradigan brauzerda ham)', async () => {
    const scroll = vi.fn(() => Promise.resolve());
    const old = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = scroll as unknown as typeof old;
    try {
      const { wa, posts } = open('director', ['student.manage', 'student.view']);
      await toJoinGroup();
      await pickFull();
      expect(scroll).toHaveBeenCalled();
      act(() => wa.MainButton.click());
      await waitFor(() => expect(posts).toHaveLength(1));
      expect(await screen.findByText(t.joinReq.hint)).toBeTruthy();
      cleanup();
    } finally {
      Element.prototype.scrollIntoView = old;
    }
  });

  it('bot soʻrovi: Direktorga savol; kerak boʻlmasa — bosilgan zahoti qoʻshiladi', async () => {
    const asked = open('director', ['student.manage', 'student.view']);
    await toJoinGroup();
    await pickFull();
    expect(asked.posts).toEqual([]);
    act(() => asked.wa.MainButton.click());
    await waitFor(() =>
      expect(asked.posts[0]?.body).toEqual({ ...decision, firstMonthFull: true }),
    );
    cleanup();

    const plain = open('director', ['student.manage', 'student.view'], () => false);
    await toJoinGroup();
    await waitFor(() => expect(plain.posts[0]?.body).toEqual(decision));
  });
});
