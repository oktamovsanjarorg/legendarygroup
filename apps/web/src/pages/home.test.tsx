import type { DirectorDashboardKpi } from '@lg/contracts';
import { webMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Call, fakeApi, json, renderApp } from '../test/app.js';

const KPI: DirectorDashboardKpi = {
  revenueMonth: '1000000',
  revenueDelta: 5,
  revenueToday: '0',
  revenueYesterday: '0',
  debtTotal: '0',
  activeStudents: 10,
  attendance: 90,
  queue: 2,
  unmarked: 1,
  absentToday: 0,
  joined: 1,
  left: 0,
  approvals: 0,
  daily: [],
  todayLessons: [],
  cachedAt: '2026-12-10T05:00:00.000Z',
};
const handler = (c: Call) => (c.path === '/dashboard/director' ? json(200, KPI) : undefined);
const card = (label: string) =>
  screen.findByRole<HTMLButtonElement>('button', { name: (n) => n.startsWith(label) });

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('W-04 bosh sahifa: KPI kartalari (T-227, FR-DASH-1)', () => {
  it.each([
    [t.dashboard.revenueMonth, '/pnl'],
    [t.dashboard.debtTotal, '/debtors'],
    [t.dashboard.activeStudents, '/students'],
    [t.dashboard.attendance, '/attendance'],
    [t.dashboard.queue, '/payments/queue'],
    [t.dashboard.unmarked, '/calendar'],
  ])('«%s» → %s', async (label, path) => {
    fakeApi(
      ['finance.view', 'payment.review', 'student.view', 'attendance.mark', 'group.view'],
      handler,
    );
    const router = renderApp('/');
    fireEvent.click(await card(label));
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
  });

  it('forbidden: ruxsat yoʻq ekran kartasi bosilmaydi (Admin — P&L)', async () => {
    fakeApi(['payment.review'], handler);
    renderApp('/');
    expect((await card(t.dashboard.revenueMonth)).disabled).toBe(true);
    expect((await card(t.dashboard.queue)).disabled).toBe(false);
  });
});

describe('W-04 bugungi darslar', () => {
  it('vaqt soniyasiz: «09:00:00» → «09:00»', async () => {
    const lesson = { id: 'l1', start: '09:00:00', group: '9-A', teacher: 'Ustoz', room: '1' };
    fakeApi([], (c) =>
      c.path === '/dashboard/director' ? json(200, { ...KPI, todayLessons: [lesson] }) : undefined,
    );
    renderApp('/');
    expect(await screen.findByText('09:00')).toBeTruthy();
    expect(screen.queryByText('09:00:00')).toBeNull();
  });
});
