import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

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

const JOIN = {
  id: 'r1',
  fullName: 'Karimov Bobur',
  phone: '+998901234567',
  phoneVerified: true,
  username: null,
  createdAt: '2026-11-15T05:00:00Z',
  suggestions: [
    { studentId: 's1', fullName: 'Karimov Bobur', groupId: null, groupName: null, byPhone: true },
  ],
};

const LEAD = (id: string) => ({
  id,
  fullName: `Lid ${id}`,
  phone: '+998901234567',
  source: null,
  status: 'new',
  statusChangedAt: '2026-11-15T05:00:00Z',
  createdAt: '2026-11-15T05:00:00Z',
});

function open(permissions: string[]) {
  const calls: string[] = [];
  const bodies: unknown[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['director'], activeRole: 'director' };
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    if (init?.body) bodies.push(JSON.parse(String(init.body)));
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (path === '/dashboard/director') return json(200, KPI);
    if (path === '/leads?status=new') return json(200, [LEAD('l1'), LEAD('l2')]);
    if (path.startsWith('/guardians/link-requests?')) return json(200, { items: [] });
    if (path === '/students/join-requests') return json(200, decided ? [] : [JOIN]);
    if (path === '/students/join-requests/r1/decide') {
      decided = true;
      return json(200, { result: 'linked' });
    }
    return json(404, { code: 'NOT_FOUND' });
  });
  let decided = false;
  render(<App webApp={appWebApp()} clock={CLOCK} />);
  return Object.assign(calls, { bodies });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('«Bugun»dagi «Qabul» bloki (Sanjar, 2026-12-15)', () => {
  it('yangi lidlar soni; bosilsa — lidlar roʻyxati', async () => {
    const calls = open(['lead.manage', 'student.manage']);
    const title = await screen.findByRole('heading', { name: t.staffMore.sections.admission });
    const block = title.closest('section');
    const leads = await screen.findByRole('button', { name: `${t.todo.leads}: 2` });
    // T-530: soʻrov yoʻq katak chiqmaydi (bandning oʻzi menyuda turadi)
    expect(block?.textContent).not.toContain(t.todo.links);
    fireEvent.click(leads);
    expect(calls).toContain('/leads?status=new');
  });

  it('ruxsat yoʻq — blok ham, soʻrov ham yoʻq', async () => {
    const calls = open([]);
    expect(await screen.findByText(t.staffHome.revenue)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t.staffMore.sections.admission })).toBeNull();
    expect(calls.some((c) => c.startsWith('/leads'))).toBe(false);
  });

  it('T-530: tezkor amallar — har kungi ishlar; chek navbati va soʻrovlar plitkasi yoʻq', async () => {
    narrow();
    open(['payment.create', 'payment.review', 'student.manage', 'approval.decide']);
    expect(await screen.findByText(t.staffHome.revenue)).toBeTruthy();
    const m = t.staffMore.items;
    for (const name of [m.pay, m.debtors, m.newStudent])
      expect(screen.getByRole('button', { name })).toBeTruthy();
    for (const name of [m.queue, m.approvals])
      expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('T-527: yangi lid bor — «Hammasi joyida» chiqmaydi, ish bir joyda; bosilsa — lidlar', async () => {
    const calls = open(['lead.manage', 'student.manage']);
    const tile = await screen.findByRole('button', { name: `${t.todo.leads}: 2` });
    expect(screen.queryByText(t.todo.allDone)).toBeNull();
    expect(screen.getByRole('button', { name: `${t.joinReq.title}: 1` })).toBeTruthy();
    // T-546: «Qabul» ishi «Eʼtibor kerak»da takrorlanmaydi
    expect(screen.queryByRole('heading', { name: t.todo.title })).toBeNull();
    fireEvent.click(tile);
    await waitFor(() => expect(calls.some((c) => c.startsWith('/leads/'))).toBe(true));
  });

  it('T-527: hech ish yoʻq — «Hammasi joyida»; son kelmasa (xato) — deyilmaydi', async () => {
    open([]);
    expect(await screen.findByText(t.todo.allDone)).toBeTruthy();
    cleanup();
    open(['attendance.edit_past']); // `/attendance/unmarked` — 404
    expect(await screen.findByText(t.staffHome.revenue)).toBeTruthy();
    expect(screen.queryByText(t.todo.allDone)).toBeNull();
  });

  it('T-229: «Yangi oʻquvchilar» — Bugun → roʻyxat → bogʻlash; roʻyxat yangilanadi', async () => {
    const calls = open(['lead.manage', 'student.manage']);
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(t.joinReq.title) }));
    fireEvent.click(await screen.findByRole('button', { name: /Karimov Bobur/ }));
    fireEvent.click(
      screen.getByRole('button', { name: t.joinReq.link.replace('{name}', 'Karimov Bobur') }),
    );
    expect(await screen.findByText(t.joinReq.empty)).toBeTruthy();
    expect(calls).toContain('/students/join-requests/r1/decide');
    expect(calls.bodies).toContainEqual({ action: 'link', studentId: 's1' });
  });
});
