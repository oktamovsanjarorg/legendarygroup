import type { DayAttendance, UnmarkedLessonItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { fixedClock } from './data/clock.js';
import { json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

const d = t.staffDay;
const h = t.staffHome;
const TODAY = '2026-12-26';
const lesson = (id: string, group: string, time: `${string}–${string}`, came = 0) => ({
  lessonId: id,
  groupId: `g-${group}`,
  groupName: group,
  teacherName: 'Karimova Nodira',
  startTime: time.slice(0, 5),
  endTime: time.slice(6),
  cancelled: false,
  expected: 11,
  marked: came > 0 ? 11 : 0,
  came,
});
const absentee = {
  lessonId: 'p1',
  studentId: 's1',
  studentName: 'Aliyev Jasur',
  groupName: '9-A matematika',
  status: 'absent' as const,
  lateMinutes: null,
};
const DAYS: Record<string, DayAttendance> = {
  [TODAY]: {
    date: TODAY,
    absentees: [],
    lessons: [
      lesson('a', '9-A matematika', '09:00–10:30'),
      lesson('b', 'Ingliz tili B1', '11:00–12:30'),
      lesson('c', 'Kimyo 11-sinf', '16:00–17:30'),
    ],
  },
  '2026-12-24': {
    date: '2026-12-24',
    absentees: [
      {
        ...absentee,
        studentId: 's2',
        studentName: 'Rahimov Sardor',
        status: 'late',
        lateMinutes: 15,
      },
      absentee,
    ],
    lessons: [lesson('p1', '9-A matematika', '09:00–10:30', 9)],
  },
  '2026-11-28': {
    date: '2026-11-28',
    absentees: [],
    lessons: [lesson('n1', 'Ingliz tili B1', '11:00–12:30', 11)],
  },
};
const oldItem = (n: number) =>
  ({
    lessonId: `old${n}`,
    groupId: 'g-k',
    groupName: 'Kimyo 11-sinf',
    date: `2026-12-${String(n).padStart(2, '0')}`,
    startTime: '16:00',
    endTime: '17:30',
  }) as UnmarkedLessonItem;

let permissions: string[];
let old: UnmarkedLessonItem[];
let broken: boolean;
let asked: string[];

const lessonsIn = (q: URLSearchParams) =>
  Object.values(DAYS)
    .filter((x) => x.date >= (q.get('from') ?? '') && x.date <= (q.get('to') ?? ''))
    .flatMap((x) => x.lessons.map((l) => ({ id: l.lessonId, date: x.date, status: 'scheduled' })));

function api(url: URL): Response {
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['director'], activeRole: 'director' };
  const q = url.searchParams;
  const known: Record<string, () => unknown> = {
    '/auth/telegram': () => ({ next: 'done', accessToken: 't', user }),
    '/auth/me': () => ({ ...user, phone: '+998901112233', permissions }),
    '/lessons': () => lessonsIn(q),
    '/attendance/unmarked': () => ({ items: old }),
    '/attendance/day': () =>
      broken
        ? undefined
        : (DAYS[q.get('date') ?? ''] ?? { date: q.get('date'), lessons: [], absentees: [] }),
    '/results/overview': () => ({ rows: [], total: { attendancePct: 89.5 } }),
  };
  const path = url.pathname.replace('/api', '');
  asked.push(path);
  const body = known[path]?.();
  return body ? json(200, body) : json(404, { code: 'NOT_FOUND' });
}

beforeEach(() => {
  permissions = ['attendance.mark', 'attendance.edit_past', 'group.view'];
  old = [oldItem(24)];
  broken = false;
  asked = [];
  narrow();
  vi.stubGlobal('fetch', async (url: string) => api(new URL(url, 'http://x')));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

async function open() {
  render(<App webApp={appWebApp()} clock={fixedClock(`${TODAY}T11:24:00+05:00`)} />);
  await userEvent.click(await screen.findByRole('button', { name: t.stabs.attendance }));
  await screen.findByRole('heading', { name: d.title });
}
/** Sana ikki boʻlakda yoziladi — qator matni boʻyicha. */
const oldRow = (text: string) =>
  section(d.old).queryByText((_, el) => el?.textContent === text && el.childElementCount === 1);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const section = (title: string) => within(screen.getByText(title).closest('section')!);

describe('MS-13 «Davomat» sahifasi (T-567, FR-ATT-4/5)', () => {
  it('bugun: sonlar, darslar, belgilanmay qolgani va «Hali maʼlum emas»', async () => {
    await open();
    expect(await screen.findByText('0/3')).toBeTruthy();
    expect(screen.getByText(d.ended.replace('{n}', '1'))).toBeTruthy();
    expect(await screen.findByText('89,5%')).toBeTruthy();
    expect(screen.getByText('Bugun, 26-dekabr')).toBeTruthy();
    const list = section(h.lessons);
    // Tugagan va ketayotgan dars belgilanadi, boshlanmagani — «Keyinroq».
    expect(list.getAllByText(h.mark)).toHaveLength(2);
    expect(list.getByText(h.later)).toBeTruthy();
    expect(list.getAllByText('Karimova N.')).toHaveLength(3);
    await screen.findByText(d.old);
    expect(oldRow('Payshanba, 24-dekabr')).toBeTruthy();
    expect(section(d.absentToday).getByText(d.unknown)).toBeTruthy();
  });

  it('hafta qatoridan oʻtgan kun: kelmaganlar avval, kechikkani keyin; eskilar roʻyxati yashirin', async () => {
    await open();
    await userEvent.click(button(/^Pa\s*24$/));
    expect(await screen.findByText('9/11 keldi')).toBeTruthy();
    expect(screen.getByText('1/1')).toBeTruthy();
    const box = section('24-dekabr kelmaganlar');
    expect(box.getByText('1 kelmadi · 1 kechikdi')).toBeTruthy();
    const rows = box.getAllByRole('button').map((x) => x.textContent);
    expect(rows[0]).toContain('Aliyev Jasur');
    expect(rows[1]).toContain('Kech: 15 daq');
    expect(box.getByRole('img', { name: t.attendance.absent })).toBeTruthy();
    expect(screen.queryByText(d.old)).toBeNull();
  });

  it('kalendardan oldingi oy kuni; hammasi kelgan kun', async () => {
    await open();
    await userEvent.click(button(`Bugun, 26-dekabr, ${d.pick}`));
    const box = within(screen.getByRole('dialog', { name: d.calendar }));
    expect(
      await box.findByRole('button', { name: `24-dekabr, ${t.lessonDays.unmarked}` }),
    ).toBeTruthy();
    expect(box.queryByRole('button', { name: /^25-dekabr/ })).toBeNull();
    await userEvent.click(box.getByRole('button', { name: t.lessonDays.prevMonth }));
    await userEvent.click(await box.findByRole('button', { name: '28-noyabr' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await screen.findByText(d.allCame)).toBeTruthy();
    expect(screen.getByText('Shanba, 28-noyabr')).toBeTruthy();
    expect(button(/^Sh\s*28$/).getAttribute('aria-pressed')).toBe('true');
  });

  it('«Belgilash» — dars davomatiga; «Oylik» — guruhlar davomatiga', async () => {
    await open();
    await userEvent.click(
      await screen.findByRole('button', { name: /Kimyo 11-sinf, 24-dekabr 16:00/ }),
    );
    await waitFor(() => expect(asked).toContain('/attendance/lessons/old24'));
    cleanup();
    await open();
    await userEvent.click(button(d.month));
    await waitFor(() => expect(screen.queryByRole('heading', { name: d.title })).toBeNull());
  });

  it('eskisi koʻp boʻlsa — oxirgi beshtasi, qolgani «Hammasi»da', async () => {
    old = [20, 21, 22, 23, 24, 25, 19].map(oldItem);
    await open();
    await screen.findByText(d.old);
    expect(oldRow('Juma, 25-dekabr')).toBeTruthy();
    expect(oldRow('Shanba, 19-dekabr')).toBeNull();
    await userEvent.click(button(d.oldAll.replace('{n}', '7')));
    expect(oldRow('Shanba, 19-dekabr')).toBeTruthy();
  });

  it('kun yuklanmasa — sahifa turadi, qayta urinsa keladi', async () => {
    broken = true;
    await open();
    expect(await screen.findByText(h.failed)).toBeTruthy();
    broken = false;
    await userEvent.click(button(t.states.retry));
    expect(await screen.findByText('0/3')).toBeTruthy();
  });

  it('jadvalni koʻrish ruxsati yoʻq: hafta qatori va «Oylik»siz ishlaydi', async () => {
    permissions = ['attendance.mark', 'attendance.edit_past'];
    await open();
    expect(await screen.findByText('0/3')).toBeTruthy();
    expect(screen.queryByRole('button', { name: d.month })).toBeNull();
    expect(asked).not.toContain('/lessons');
    expect(asked).not.toContain('/results/overview');
  });
});
