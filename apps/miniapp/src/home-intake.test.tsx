import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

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

function open(permissions: string[]) {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: ['director'], activeRole: 'director' };
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (path === '/dashboard/director') return json(200, KPI);
    if (path === '/leads?status=new') return json(200, [{ id: 'l1' }, { id: 'l2' }]);
    if (path.startsWith('/guardians/link-requests?')) return json(200, { items: [] });
    return json(404, { code: 'NOT_FOUND' });
  });
  render(<App webApp={appWebApp()} clock={CLOCK} />);
  return calls;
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
    expect(await screen.findByText(t.todo.intakeNew.replace('{n}', '2'))).toBeTruthy();
    expect(block?.textContent).toContain(t.staffMore.items.linkRequests);
    fireEvent.click(screen.getByRole('button', { name: new RegExp(t.staffMore.items.leads) }));
    expect(calls).toContain('/leads?status=new');
  });

  it('ruxsat yoʻq — blok ham, soʻrov ham yoʻq', async () => {
    const calls = open([]);
    expect(await screen.findByText(t.todo.numbers)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t.staffMore.sections.admission })).toBeNull();
    expect(calls.some((c) => c.startsWith('/leads'))).toBe(false);
  });
});
