import { miniappMessages as t, resultsMessages as r } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { attentionMock, overviewMock } from './screens/results/results-mock.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp } from './test-webapp.js';

const KPI = {
  revenueToday: '0',
  revenueYesterday: '0',
  attendance: 0,
  unmarked: 0,
  absentToday: 2,
  queue: 3,
  approvals: 0,
  todayLessons: [],
};

interface Setup {
  role: 'director' | 'teacher';
  permissions?: string[];
  overview?: () => Response;
}

function open({ role, permissions = ['group.view'], overview }: Setup) {
  const calls: string[] = [];
  const user = { id: 'u1', fullName: 'Ali Valiyev', roles: [role], activeRole: role };
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me') return json(200, { ...user, phone: '+998901112233', permissions });
    if (path === '/dashboard/director') return json(200, KPI);
    if (path.startsWith('/lessons?') || path === '/groups') return json(200, []);
    if (path.startsWith('/results/overview?'))
      return overview ? overview() : json(200, overviewMock);
    if (path.startsWith('/results/attention?')) return json(200, attentionMock);
    return json(404, { code: 'NOT_FOUND' });
  });
  render(<App webApp={appWebApp()} clock={CLOCK} />);
  return calls;
}

const tile = (label: string) => screen.findByRole('button', { name: new RegExp(`${label}$`) });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-227 bosh sahifada «Oʻquvchilar natijasi»', () => {
  it('Director: shu oy raqamlari; «Natijalar» — bitta bosishda', async () => {
    const calls = open({ role: 'director' });
    expect(await screen.findByText(r.ui.homeTitle)).toBeTruthy();
    expect(calls).toContain('/results/overview?by=group&from=2026-11-01&to=2026-11-30');
    fireEvent.click(await tile(r.ui.title));
    expect(await screen.findByRole('heading', { name: r.ui.title })).toBeTruthy();
  });

  it('cheklar va kelmaganlar faqat «Eʼtibor kerak»da — raqamlarda takrorlanmaydi', async () => {
    open({ role: 'director', permissions: ['group.view', 'payment.review'] });
    const queue = await screen.findByText(t.staffMore.items.queue);
    expect(queue.closest('button')?.textContent).toContain('3');
    expect(screen.getByText(t.todo.absent).closest('button')?.textContent).toContain('2');
    expect(screen.queryByText('Cheklar navbatda')).toBeNull();
    expect(screen.queryByText('Bugun kelmaganlar')).toBeNull();
  });

  it('Ustoz: darssiz kunda ham blok bor; «Orqada qolayotganlar» — roʻyxatga (T-557)', async () => {
    open({ role: 'teacher' });
    expect(await screen.findByText(t.teacherHome.free)).toBeTruthy();
    expect(await screen.findByText(t.teacherHome.mine)).toBeTruthy();
    fireEvent.click(await screen.findByText(t.teacherHome.behind));
    expect(await screen.findByRole('heading', { name: r.titles.attention })).toBeTruthy();
  });

  it('forbidden: `group.view` yoʻq — blok va soʻrov yoʻq', async () => {
    const calls = open({ role: 'director', permissions: [] });
    expect(await screen.findByText(t.staffHome.attendance)).toBeTruthy();
    expect(screen.queryByText(r.ui.homeTitle)).toBeNull();
    expect(calls.some((c) => c.startsWith('/results/'))).toBe(false);
  });

  it('raqamlar yuklanmasa — bosh sahifa ishlaydi, havola qoladi', async () => {
    open({ role: 'director', overview: () => json(403, { code: 'FORBIDDEN' }) });
    await waitFor(() => expect(screen.getByText(r.ui.homeFailed)).toBeTruthy());
    expect(screen.getByText(t.staffHome.attendance)).toBeTruthy();
  });
});
