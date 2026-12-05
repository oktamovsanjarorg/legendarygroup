import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const user = {
  id: 'u1',
  fullName: 'Ota Valiyev',
  phone: '+998901112233',
  roles: ['guardian'],
  activeRole: 'guardian',
};
const lesson = (id: string, date: string, start: string, status = 'scheduled') => ({
  id,
  group: { id: 'g1', name: 'IELTS B2' },
  date,
  startTime: start,
  endTime: '16:30',
  room: { id: 'r1', name: 'A-12' },
  isSubstitute: false,
  status,
});

/** Ota-ona: bitta farzand; dushanba (bugun) va chorshanba darslari. */
function fakeGuardianApi() {
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    paths.push(path);
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't-guardian', user });
    if (path === '/auth/me') return json(200, { ...user, permissions: [] });
    if (path.startsWith('/students?'))
      return json(200, { items: [{ id: 'c1', fullName: 'Valiyev Jasur', archivedAt: null }] });
    if (path.startsWith('/students/c1/lessons'))
      return json(200, [
        lesson('L1', '2026-11-16', '15:00'),
        lesson('L2', '2026-11-18', '15:00'),
        lesson('L3', '2026-11-20', '15:00', 'cancelled'),
      ]);
    if (path.startsWith('/attendance/history')) return json(200, []);
    if (path.includes('/summary')) return json(200, { balance: '0', totalAdvance: '0' });
    if (path.startsWith('/billing/invoices')) return json(200, []);
    return json(404, { code: 'NOT_FOUND' });
  });
  return paths;
}

describe('MG-10 farzand jadvali (T-116)', () => {
  it('Koʻproq → Dars jadvali: haftalik, kun tanlanadi, faqat koʻrish', async () => {
    const paths = fakeGuardianApi();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    await userEvent.click(await screen.findByRole('button', { name: t.gtabs.more }));
    await userEvent.click(await screen.findByText(t.more.schedule));

    expect(await screen.findByText('IELTS B2')).toBeTruthy();
    expect(screen.getByText('A-12')).toBeTruthy();
    expect(paths).toContain('/students/c1/lessons?from=2026-11-16&to=2026-11-22');
    // Ota-ona darsni ochmaydi (MT-02 — ustozniki).
    expect(screen.queryByRole('button', { name: /IELTS B2/ })).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: /18/ }));
    expect(await screen.findByText('IELTS B2')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /17/ }));
    expect(await screen.findByText(t.schedule.empty)).toBeTruthy();
  });
});
