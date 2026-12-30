import type { GroupLessonDay, GroupLessonDays, LessonAttendance, LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { attendanceQueue } from './data/attendance-queue.js';
import { fixedClock } from './data/clock.js';
import { json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

const d = t.lessonDays;
const a = t.attendance;
const day = (id: string, date: string, startTime: string, state: GroupLessonDay['state']) => ({
  id,
  date,
  startTime,
  endTime: '18:00',
  state,
});
const DAYS = [
  day('l1', '2026-11-28', '14:00', 'marked'),
  day('l2', '2026-12-22', '14:00', 'unmarked'),
  day('l3', '2026-12-24', '09:00', 'marked'),
  day('l4', '2026-12-24', '16:00', 'marked'),
  day('l5', '2026-12-26', '14:00', 'cancelled'),
  day('l6', '2026-12-29', '14:00', 'marked'),
];
const S1 = '00000000-0000-4000-8000-000000000001';
const NAME = 'Aliyev Jasur';

let role: 'teacher' | 'admin';
let locked: string[];
let posts: { path: string; body: unknown }[];
let broken: string[];

function lessonDto(l: (typeof DAYS)[number]): LessonDto {
  return {
    ...l,
    status: 'scheduled',
    kind: 'regular',
    group: { id: 'g1', name: 'Kimyo (1-guruh)' },
    teacher: null,
    room: { id: 'r1', name: 'Kimyo xonasi' },
    isSubstitute: false,
  } as unknown as LessonDto;
}
const attendance = (l: (typeof DAYS)[number]) =>
  ({
    lessonId: l.id,
    groupId: 'g1',
    date: l.date,
    canEdit: !locked.includes(l.id),
    editUntil: null,
    records: l.state === 'marked' ? [{ studentId: S1, status: 'present' }] : [],
    expectedStudents: [{ id: S1, fullName: NAME, code: 'LG-1' }],
  }) as unknown as LessonAttendance;

const DAY_ATTENDANCE = {
  date: '2026-12-29',
  absentees: [],
  lessons: [
    {
      lessonId: 'l6',
      groupId: 'g1',
      groupName: 'Kimyo (1-guruh)',
      teacherName: 'Karimova Nodira',
      startTime: '14:00',
      endTime: '18:00',
      cancelled: false,
      expected: 1,
      marked: 1,
      came: 1,
    },
  ],
};

function shared(path: string): unknown {
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: [role], activeRole: role };
  const permissions = ['attendance.mark', 'group.view', 'attendance.edit_past'];
  const days: GroupLessonDays = { groupId: 'g1', groupName: 'Kimyo (1-guruh)', lessons: DAYS };
  const known: Record<string, unknown> = {
    '/auth/telegram': { next: 'done', accessToken: 't', user },
    '/auth/me': { ...user, phone: '+998901112233', permissions },
    '/groups': [],
    '/attendance/groups/g1/days': days,
    '/attendance/day?date=2026-12-29': DAY_ATTENDANCE,
  };
  return known[path];
}

function api(path: string, init?: RequestInit): Response {
  const known = shared(path);
  if (known) return json(200, known);
  const id = path.split('/').at(-1) ?? '';
  const l = DAYS.find((x) => x.id === id);
  if (!l) return json(404, { code: 'NOT_FOUND' });
  if (init?.method === 'POST') posts.push({ path, body: JSON.parse(String(init.body)) });
  if (broken.includes(id)) return json(500, { code: 'INTERNAL_ERROR' });
  if (path.startsWith('/lessons/')) return json(200, lessonDto(l));
  if (path.startsWith('/attendance/lessons/')) return json(200, attendance(l));
  if (path.startsWith('/grades/lessons/'))
    return json(200, { date: l.date, scale: '0_5', allowedKinds: [], grades: [], comments: [] });
  return json(404, { code: 'NOT_FOUND' });
}

beforeEach(() => {
  role = 'teacher';
  locked = [];
  posts = [];
  broken = [];
  narrow();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
    api(String(url).replace('/api', ''), init),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const bar = (text: string) => screen.findByRole('button', { name: new RegExp(text) });
const mark = (state: string) => screen.findByRole('button', { name: `${NAME}: ${state}` });
async function open(id = 'l6') {
  const wa = appWebApp({ startParam: `att_${id}` } as never);
  render(<App webApp={wa} clock={fixedClock('2026-12-29T20:00:00+05:00')} />);
  await mark(a.present);
  await waitFor(() => expect(button(d.prev)).toHaveProperty('disabled', false));
  return wa;
}

describe('T-566 dars kunini almashtirish (MT-02, FR-ATT-4)', () => {
  it('‹ oldingi darsga (bekor qilingani tashlab), bir kundagi ikkinchisiga vaqti bilan', async () => {
    await open();
    expect(await bar('Seshanba, 29-dekabr, bugun')).toBeTruthy();
    expect(button(d.next)).toHaveProperty('disabled', true);
    await userEvent.click(button(d.prev));
    expect(await bar('Payshanba, 24-dekabr, 5 kun oldin · 16:00')).toBeTruthy();
    await userEvent.click(button(d.prev));
    expect(await bar('24-dekabr, 5 kun oldin · 09:00')).toBeTruthy();
    await userEvent.click(button(d.next));
    await userEvent.click(button(d.next));
    expect(await bar('29-dekabr, bugun')).toBeTruthy();
  });

  it('kalendar: oy almashadi, belgilanmagani bilinadi, bekor qilingani bosilmaydi', async () => {
    await open();
    await userEvent.click(await bar('29-dekabr'));
    const box = within(screen.getByRole('dialog', { name: d.calendar }));
    expect(box.getByText('Dekabr 2026')).toBeTruthy();
    expect(box.getByRole('button', { name: `22-dekabr, ${d.unmarked}` })).toBeTruthy();
    expect(box.queryByRole('button', { name: /^26-dekabr/ })).toBeNull();
    expect(box.queryByRole('button', { name: /^30-dekabr/ })).toBeNull();
    expect(box.getByRole('button', { name: d.nextMonth })).toHaveProperty('disabled', true);
    // Ikki darsli kun — qaysi biri ekani soʻraladi.
    await userEvent.click(box.getByRole('button', { name: '24-dekabr' }));
    expect(box.getByRole('button', { name: '09:00–18:00' })).toBeTruthy();
    await userEvent.click(box.getByRole('button', { name: d.prevMonth }));
    await userEvent.click(box.getByRole('button', { name: '28-noyabr' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(await bar('Shanba, 28-noyabr, 31 kun oldin')).toBeTruthy();
    expect(button(d.prev)).toHaveProperty('disabled', true);
  });

  it('saqlanmagan belgi: qolish — joyida; saqlab oʻtish — yoziladi va kun almashadi', async () => {
    await open();
    await userEvent.click(await mark(a.present));
    await userEvent.click(button(d.prev));
    expect(screen.getByRole('dialog', { name: d.leaveTitle })).toBeTruthy();
    await userEvent.click(button(d.stay));
    expect(await bar('29-dekabr, bugun')).toBeTruthy();
    expect(await mark(a.absent)).toBeTruthy();
    await userEvent.click(button(d.prev));
    await userEvent.click(button(d.saveAndGo));
    expect(await bar('24-dekabr')).toBeTruthy();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({
      path: '/attendance/lessons/l6',
      body: { items: [{ studentId: S1, status: 'absent' }] },
    });
    expect(await mark(a.present)).toBeTruthy();
  });

  it('saqlamasdan oʻtilsa — hech narsa yozilmaydi va belgi yangi kunga oʻtib ketmaydi', async () => {
    await open();
    await userEvent.click(await mark(a.present));
    await userEvent.click(button(d.prev));
    await userEvent.click(button(d.drop));
    expect(await bar('24-dekabr')).toBeTruthy();
    expect(await mark(a.present)).toBeTruthy();
    expect(posts).toEqual([]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('saqlab boʻlmasa — kun almashmaydi, belgi yoʻqolmaydi', async () => {
    await open();
    await userEvent.click(await mark(a.present));
    broken = ['l6'];
    await userEvent.click(button(d.prev));
    await userEvent.click(button(d.saveAndGo));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(await bar('29-dekabr, bugun')).toBeTruthy();
    expect(await mark(a.absent)).toBeTruthy();
  });

  it('«Orqaga» kunlar boʻylab emas — avvalgi sahifaga', async () => {
    const wa = await open();
    await userEvent.click(button(d.prev));
    await bar('· 16:00');
    await userEvent.click(button(d.prev));
    await bar('· 09:00');
    wa.BackButton.click();
    await waitFor(() => expect(screen.queryByText('Kimyo (1-guruh)')).toBeNull());
    expect(screen.queryByRole('button', { name: d.prev })).toBeNull();
  });

  it('BR-30: muddati oʻtgan kun koʻrinadi, lekin oʻzgarmaydi — sababi yozilgan', async () => {
    locked = ['l4'];
    await open();
    await userEvent.click(button(d.prev));
    expect(await screen.findByText(t.lesson.attendanceClosed)).toBeTruthy();
    expect(await mark(a.present)).toHaveProperty('disabled', true);
  });

  it('kun ochilmasa — sana qatori qoladi, qaytsa boʻladi', async () => {
    broken = ['l4'];
    await open();
    await userEvent.click(button(d.prev));
    expect(await screen.findByRole('button', { name: t.states.retry })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Kimyo (1-guruh)' })).toBeTruthy();
    await userEvent.click(button(d.next));
    expect(await mark(a.present)).toBeTruthy();
  });

  it('internetsiz saqlanadi; keyin ochilmagan kun — «Internet yoʻq», belgi navbatda turadi', async () => {
    await open();
    await userEvent.click(await mark(a.present));
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch');
    });
    await userEvent.click(button(d.prev));
    await userEvent.click(button(d.saveAndGo));
    await waitFor(() => expect(attendanceQueue.queued().map((q) => q.lessonId)).toEqual(['l6']));
    expect(await bar('24-dekabr')).toBeTruthy();
  });

  it('administratorda ham xuddi shu (MS-13 → dars)', async () => {
    role = 'admin';
    render(<App webApp={appWebApp()} clock={fixedClock('2026-12-29T20:00:00+05:00')} />);
    await userEvent.click(await screen.findByRole('button', { name: t.stabs.attendance }));
    await userEvent.click(await screen.findByRole('button', { name: /14:00 · Kimyo/ }));
    await waitFor(() => expect(button(d.prev)).toHaveProperty('disabled', false));
    await userEvent.click(button(d.prev));
    expect(await bar('24-dekabr, 5 kun oldin · 16:00')).toBeTruthy();
  });
});
