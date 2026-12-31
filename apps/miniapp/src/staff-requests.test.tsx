import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow, wide } from './test-webapp.js';

/** T-572: soʻrovlar menyuda turmaydi — kelganda «Bugun»da «Koʻrish» bilan chiqadi. */
const LINK = {
  id: 'k1',
  fullName: 'Rahimova Zulfiya',
  phone: '+998901234567',
  telegramUsername: null,
  createdAt: '2026-11-15T05:00:00Z',
};
const KPI = {
  revenueToday: '0',
  revenueYesterday: '0',
  attendance: 0,
  unmarked: 0,
  absentToday: 0,
  queue: 2,
  approvals: 3,
  todayLessons: [],
};
const ALL = ['stats.operational', 'student.manage', 'payment.review', 'lead.manage'];

function open(permissions: string[], links: object[] = [LINK], role = 'admin') {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: [role], activeRole: role };
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (path === '/dashboard/director') return json(200, KPI);
    if (path.startsWith('/guardians/link-requests?')) return json(200, { items: links });
    if (path === '/students/join-requests') return json(200, []);
    if (path === '/courses?status=active')
      return json(200, [
        {
          id: 'c1',
          name: 'Matematika',
          defaultMonthlyPrice: '800000',
          lessonDurationMin: 90,
          levels: [],
        },
      ]);
    if (path === '/rooms?status=active')
      return json(200, [{ id: 'r1', name: '1-xona', capacity: 20 }]);
    if (path.startsWith('/holidays')) return json(200, []);
    return json(404, { code: 'NOT_FOUND' });
  });
  render(<App webApp={appWebApp({ platform: 'android' })} clock={CLOCK} />);
  return calls;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const attention = async () => {
  const title = await screen.findByRole('heading', { name: t.todo.title });
  return within(title.closest('section') as HTMLElement);
};

describe('T-572: soʻrovlar «Eʼtibor kerak»da', () => {
  it('administrator: bogʻlanish soʻrovi va cheklar «Koʻrish» bilan, «Bugun» sonida ham', async () => {
    narrow();
    open(ALL);
    const block = await attention();
    const row = await block.findByRole('button', { name: /Rahimova Zulfiya/ });
    expect(row.textContent).toContain(t.todo.view);
    expect(block.getByRole('button', { name: new RegExp(t.staffMore.items.queue) })).toBeTruthy();
    // Qaror qila olmaydigan xodimga tasdiqlash soʻrovi chiqmaydi va sanalmaydi: 2 chek + 1 soʻrov.
    expect(block.queryByText(t.staffMore.items.approvals)).toBeNull();
    const tab = () => screen.getByRole('button', { name: new RegExp(`^${t.stabs.today}`) });
    await waitFor(() => expect(tab().textContent).toContain('3'));
    fireEvent.click(row);
    expect(await screen.findByRole('heading', { name: t.joinReq.title })).toBeTruthy();
    expect(tab().getAttribute('aria-current')).toBe('page');
  });

  it('tasdiqlash soʻrovi — rolga emas, ruxsatga qarab', async () => {
    narrow();
    open([...ALL, 'approval.decide'], []);
    const block = await attention();
    expect(await block.findByText(t.staffMore.items.approvals)).toBeTruthy();
    expect(block.queryByText(t.todo.links)).toBeNull();
  });

  it('kompyuter: yon menyuda yoʻq, qidiruvdan (Ctrl K) topiladi', async () => {
    wide();
    open(ALL);
    const side = await screen.findByRole('navigation', { name: 'Boʻlimlar' });
    await screen.findByText(t.todo.links);
    expect(side.textContent).not.toContain(t.staffMore.items.linkRequests);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    fireEvent.change(await screen.findByPlaceholderText(t.desk.palette), {
      target: { value: "bog'lanish" },
    });
    fireEvent.click(await screen.findByText(t.staffMore.items.linkRequests));
    expect(await screen.findByRole('heading', { name: t.joinReq.title })).toBeTruthy();
  });

  it('«Kurslar va xonalar»: ikkalasi bir sahifada, Bayramlar shu yerdan', async () => {
    narrow();
    open([...ALL, 'course.manage', 'lesson.manage']);
    fireEvent.click(await screen.findByRole('button', { name: t.stabs.more }));
    fireEvent.click(await screen.findByText(t.staffMore.other));
    fireEvent.click(await screen.findByText(t.staffMore.items.courses));
    expect(await screen.findByText('Matematika')).toBeTruthy();
    expect(screen.getByText('1-xona')).toBeTruthy();
    fireEvent.click(screen.getByText(t.staffCalendar.holidays));
    expect(await screen.findByRole('heading', { name: t.staffCalendar.holidays })).toBeTruthy();
  });
});
