import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { fixedClock } from './data/clock.js';
import { lesson } from './screens/staff/lists-mock.js';
import { json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow, wide } from './test-webapp.js';

const c = t.staffCalendar;
const G = '01900000-0000-7000-8000-0000000000a1';

let day: string;
let lessons: LessonDto[];
let posts: { path: string; body: Record<string, unknown> }[];
let sendFails: boolean;

const PERMISSIONS = ['lesson.manage', 'group.manage', 'group.view', 'attendance.mark'];
let permissions: string[];

const make = (id: string, startTime: string, endTime: string): LessonDto => ({
  ...lesson,
  id,
  group: { id: G, name: '9-A matematika' },
  date: '2026-12-26',
  startTime,
  endTime,
});

function get(path: string): unknown {
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['admin'], activeRole: 'admin' };
  if (path === '/auth/telegram') return { next: 'done', accessToken: 't', user };
  if (path === '/auth/me') return { ...user, phone: '+998901112233', permissions };
  if (path.startsWith('/lessons?')) return lessons;
  if (path.startsWith('/lessons/')) return lessons.find((l) => path === `/lessons/${l.id}`);
  if (path.startsWith('/announcements/preview'))
    return { recipientCount: 16, blockedCount: 2, sampleRecipients: [] };
  return undefined;
}

function post(path: string, body: Record<string, unknown>): Response {
  posts.push({ path, body });
  if (path === '/announcements')
    return sendFails ? json(500, { code: 'INTERNAL_ERROR' }) : json(201, { id: 'a1' });
  const id = path.split('/')[2];
  lessons = lessons.map((l) =>
    l.id === id ? { ...l, status: 'cancelled', cancelReason: String(body.reason) } : l,
  );
  return json(
    200,
    lessons.find((l) => l.id === id),
  );
}

beforeEach(() => {
  day = '2026-12-26T08:00:00+05:00';
  permissions = [...PERMISSIONS, 'announcement.send'];
  lessons = [make('l1', '09:00', '10:30'), make('l2', '16:00', '17:30')];
  posts = [];
  sendFails = false;
  narrow();
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    if (init?.method === 'POST' && !path.startsWith('/auth'))
      return post(path, JSON.parse(String(init.body)) as Record<string, unknown>);
    const known = get(path);
    return known ? json(200, known) : json(404, { code: 'NOT_FOUND' });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
async function openCalendar() {
  render(<App webApp={appWebApp()} clock={fixedClock(day)} />);
  await screen.findByRole('navigation');
  // Telefonda — «Yana» ichida, kompyuterda — yon menyuda.
  const more = screen.queryByRole('button', { name: t.stabs.more });
  if (more) await userEvent.click(more);
  else await userEvent.click(screen.getByRole('button', { name: new RegExp(t.sideMenu.study) }));
  await userEvent.click(await screen.findByRole('button', { name: c.title }));
  await screen.findByRole('heading', { name: c.title });
}
async function toCancel() {
  await openCalendar();
  await userEvent.click(await screen.findByRole('button', { name: '09:00 · 9-A matematika' }));
  await userEvent.click(button(new RegExp(c.cancel)));
  await userEvent.type(await screen.findByLabelText(c.reasonLabel), 'Ustoz kasal');
}
const cancelButton = () => screen.getByRole('button', { name: c.cancel });

describe('T-569 Dars jadvali (MS-22, BR-5)', () => {
  it('telefonda dars — oynada: davomat (kuni kelgan), koʻchirish, oʻrniga ustoz, bekor qilish', async () => {
    await openCalendar();
    await userEvent.click(await screen.findByRole('button', { name: '09:00 · 9-A matematika' }));
    const box = within(screen.getByRole('dialog', { name: '9-A matematika' }));
    expect(screen.getByRole('dialog').textContent).toContain(
      'Bugun, 09:00–10:30 · Karimov Anvar · 2-xona',
    );
    for (const x of [c.attendance, c.move, c.substituteSet, c.cancel, c.group])
      expect(box.getByRole('button', { name: new RegExp(x) })).toBeTruthy();
    // Soat 08:00 — dars hali boshlanmagan.
    expect(box.queryByRole('button', { name: new RegExp(t.grades.open) })).toBeNull();
    expect(box.getByText(c.cancelRowHint)).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('bekor qilish: necha kishiga borishi koʻrinadi, dars va xabar ketma-ket yuboriladi', async () => {
    await toCancel();
    expect(await screen.findByText('14 kishiga, botda')).toBeTruthy();
    await userEvent.click(cancelButton());
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[0]).toEqual({
      path: '/lessons/l1/cancel',
      body: { reason: 'Ustoz kasal', compensation: null },
    });
    expect(posts[1]).toMatchObject({
      path: '/announcements',
      body: {
        targetType: 'group',
        groupIds: [G],
        recipients: 'everyone',
        title: c.notify.subject,
        body: '9-A matematika: shanba, 26-dekabr, soat 09:00–10:30 dagi dars boʻlmaydi.',
      },
    });
    // Sababi markaz ichida qoladi.
    expect(JSON.stringify(posts[1])).not.toContain('Ustoz kasal');
    expect(await screen.findByText(c.cancelledTag)).toBeTruthy();
  });

  it('xabar ketmasa — dars ikkinchi marta bekor qilinmaydi, faqat xabar qayta yuboriladi', async () => {
    sendFails = true;
    await toCancel();
    await screen.findByText('14 kishiga, botda');
    await userEvent.click(cancelButton());
    expect(await screen.findByText(c.notify.unsent)).toBeTruthy();
    sendFails = false;
    await userEvent.click(button(c.notify.resend));
    await screen.findByText(c.cancelledTag);
    expect(posts.map((x) => x.path)).toEqual([
      '/lessons/l1/cancel',
      '/announcements',
      '/announcements',
    ]);
  });

  it('dars vaqti oʻtgan yoki ruxsat yoʻq — xabar yuborilmaydi va shunday yoziladi', async () => {
    day = '2026-12-26T12:00:00+05:00';
    await toCancel();
    expect(screen.getByText(c.notify.past)).toBeTruthy();
    await userEvent.click(cancelButton());
    await screen.findByText(c.cancelledTag);
    expect(posts.map((x) => x.path)).toEqual(['/lessons/l1/cancel']);
    cleanup();
    permissions = PERMISSIONS;
    lessons = [make('l1', '16:00', '17:30')];
    await openCalendar();
    await userEvent.click(await screen.findByRole('button', { name: '16:00 · 9-A matematika' }));
    expect(screen.queryByText(c.cancelRowHint)).toBeNull();
    await userEvent.click(button(new RegExp(c.cancel)));
    expect(await screen.findByText(c.notify.noRight)).toBeTruthy();
  });

  it('kompyuterda dars jadval yonida ochiladi va qatori belgilanadi', async () => {
    wide();
    await openCalendar();
    // Hech narsa tanlanmagan — butun hafta toʻri.
    const grid = await screen.findByRole('table', { name: c.title });
    await userEvent.click(within(grid).getByRole('button', { name: '16:00 · 9-A matematika' }));
    expect(await screen.findByText(t.staffCalendar.statuses.scheduled)).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { name: c.title })).toBeTruthy();
    const row = screen.getByRole('button', { name: '16:00 · 9-A matematika' });
    expect(row.getAttribute('aria-current')).toBe('true');
  });
});
