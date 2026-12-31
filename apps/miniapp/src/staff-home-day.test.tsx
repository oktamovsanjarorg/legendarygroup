import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { homeLessons } from './data/home-lessons.js';

import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

/** T-551: «Bugun»dagi hafta qatori, darslar va «Belgilash». Bugun — 2026-11-16, dushanba. */
const h = t.staffHome;
const lesson = (id: string, date: string, hours: string, status = 'planned') => ({
  id,
  group: { id: `g-${id}`, name: `Guruh ${id}` },
  date,
  startTime: hours.slice(0, 5),
  endTime: hours.slice(6),
  room: { id: 'r1', name: '1-xona' },
  teacher: { id: 't1', name: 'Karimova Nodira' },
  status,
});
const mark = (lessonId: string, marked: number, came: number, expected = 12) => ({
  lessonId,
  marked,
  came,
  expected,
  cancelled: false,
});

describe('homeLessons: dars holati', () => {
  const D = '2026-11-16';
  const week = [
    lesson('later', D, '16:00-17:30'),
    lesson('done', D, '08:00-09:00'),
    lesson('wait', D, '09:00-10:30'),
    lesson('now', D, '11:00-12:30'),
    lesson('off', D, '12:00-13:00', 'cancelled'),
    lesson('empty', D, '13:00-14:00'),
    lesson('other', '2026-11-17', '09:00-10:00'),
  ] as unknown as Parameters<typeof homeLessons>[0];
  const marks = [
    mark('done', 12, 11),
    mark('wait', 0, 0),
    mark('now', 0, 0),
    mark('empty', 0, 0, 0),
    mark('later', 0, 0),
  ] as unknown as Parameters<typeof homeLessons>[2];
  const now = new Date(`${D}T11:20:00+05:00`);

  it('belgilash, hozir, keyinroq, belgilangan, bekor, oʻquvchisiz; vaqt tartibida', () => {
    const rows = homeLessons(week, D, marks, now);
    expect(rows.map((x) => [x.id, x.state])).toEqual([
      ['done', 'marked'],
      ['wait', 'mark'],
      ['now', 'now'],
      ['off', 'cancelled'],
      ['empty', 'noStudents'],
      ['later', 'later'],
    ]);
    expect(rows[0]).toMatchObject({ start: '08:00', end: '09:00', came: 11, expected: 12 });
  });

  it('davomat maʼlumoti yoʻq (ruxsat yoʻq) — «Belgilash» taklif qilinmaydi', () => {
    const states = homeLessons(week, D, [], now).map((x) => x.state);
    expect(states).toEqual(['ended', 'ended', 'now', 'cancelled', 'later', 'later']);
  });
});

const KPI = {
  revenueToday: '800000',
  revenueYesterday: '0',
  attendance: null,
  absentToday: 0,
  queue: 0,
  approvals: 0,
  todayLessons: [
    { id: 'l1', start: '00:05:00', group: 'Guruh l1', teacher: 'T', room: 'R', status: 'unmarked' },
    { id: 'l2', start: '23:00:00', group: 'Guruh l2', teacher: 'T', room: 'R', status: 'planned' },
  ],
};
const WEEK = [
  lesson('l1', '2026-11-16', '00:05-00:10'),
  lesson('l2', '2026-11-16', '23:50-23:59'),
  lesson('l3', '2026-11-18', '10:00-11:00'),
];

function open(permissions: string[], lessons: () => Response = () => json(200, WEEK)) {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['director'], activeRole: 'director' };
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (path === '/dashboard/director') return json(200, KPI);
    if (path.startsWith('/lessons?')) return lessons();
    if (path.startsWith('/attendance/day?')) {
      const date = path.slice(-10);
      const ids = WEEK.filter((l) => l.date === date).map((l) => l.id);
      return json(200, { date, lessons: ids.map((id) => mark(id, 0, 0)) });
    }
    if (path === '/attendance/unmarked') return json(200, { items: [] });
    return json(404, { code: 'NOT_FOUND' });
  });
  render(<App webApp={appWebApp()} clock={CLOCK} />);
  return calls;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const markButton = (id: string, time: string) =>
  h.markLabel.replace('{group}', `Guruh ${id}`).replace('{time}', time);

describe('«Bugun»: kun va darslar', () => {
  it('koʻk karta: pul va «0/2»; tugagan darsda «Belgilash» — oʻsha dars davomatiga', async () => {
    const calls = open(['group.view', 'attendance.edit_past']);
    const button = await screen.findByRole('button', { name: markButton('l1', '00:05') });
    expect(screen.getByRole('heading', { name: 'Dushanba, 16-noyabr' })).toBeTruthy();
    expect(screen.getByText('0/2')).toBeTruthy();
    expect(screen.getByText(h.waiting.replace('{n}', '1'))).toBeTruthy();
    expect(screen.getByText(h.later)).toBeTruthy();
    // Belgilanmagan dars faqat roʻyxatda — «Eʼtibor kerak»da takrorlanmaydi
    expect(screen.queryByRole('heading', { name: t.todo.title })).toBeNull();
    expect(screen.queryByText(t.todo.allDone)).toBeNull();
    fireEvent.click(button);
    await waitFor(() => expect(calls.some((c) => c === '/attendance/lessons/l1')).toBe(true));
  });

  it('hafta qatorida boshqa kun — oʻsha kun darslari; darssiz kun — yozuv', async () => {
    open(['group.view', 'attendance.edit_past']);
    await screen.findByText('Guruh l1');
    fireEvent.click(screen.getByRole('button', { name: /18/ }));
    const title = await screen.findByRole('heading', {
      name: h.lessonsOn.replace('{day}', '18-noyabr'),
    });
    const block = within(title.closest('section') as HTMLElement);
    expect(await block.findByText('Guruh l3')).toBeTruthy();
    expect(block.queryByText('Guruh l1')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /19/ }));
    expect(await screen.findByText(h.empty)).toBeTruthy();
  });

  it('jadval yuklanmasa — «Qayta urinish», belgilanmagan dars «Eʼtibor kerak»da qoladi', async () => {
    let fail = true;
    open(['group.view', 'attendance.edit_past'], () =>
      fail ? json(403, { code: 'FORBIDDEN' }) : json(200, WEEK),
    );
    expect(await screen.findByText(h.failed)).toBeTruthy();
    expect(screen.getByRole('heading', { name: t.todo.title })).toBeTruthy();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: t.states.retry }));
    expect(await screen.findByText('Guruh l2')).toBeTruthy();
    expect(screen.queryByText(h.failed)).toBeNull();
  });

  it('forbidden: ruxsat yoʻq — hafta, darslar va «Jadval» yoʻq, soʻrov ham ketmaydi', async () => {
    const calls = open([]);
    const label = await screen.findByText(h.taken);
    // T-626: pulga oid ruxsati yoʻq — bugungi tushum ham koʻrinmaydi
    expect(screen.queryByText(h.revenue)).toBeNull();
    expect(screen.queryByRole('heading', { name: h.lessons })).toBeNull();
    expect(screen.queryByRole('button', { name: h.schedule })).toBeNull();
    expect(calls.some((c) => c.startsWith('/lessons?') || c.startsWith('/attendance'))).toBe(false);
    // Koʻk karta katagi ham bosilmaydi
    expect(label.closest('button')?.disabled).toBe(true);
  });
});
