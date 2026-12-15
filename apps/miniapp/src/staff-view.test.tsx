import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

const teacher = {
  id: 'u1',
  fullName: 'Ustoz',
  phone: '+998901112233',
  roles: ['teacher'],
  activeRole: 'teacher',
};
const row = {
  id: 'st1',
  code: 123456,
  fullName: 'Ali Valiyev',
  birthDate: null,
  phone: null,
  archivedAt: null,
  groups: [{ id: 'g1', name: 'Matematika A' }],
  frozen: false,
  guardian: null,
  course: null,
};

function stubApi() {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const key = `${init?.method ?? 'GET'} ${path}`;
    calls.push(key);
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't-teacher', user: teacher });
    if (path === '/auth/me') return json(200, { ...teacher, permissions: ['student.view'] });
    if (path === '/payroll/my') return json(200, []);
    if (path.startsWith('/students?')) return json(200, { items: [row], nextCursor: null });
    if (key === 'POST /students/st1/staff-view') return json(200, { id: 'st1', view: 'guardian' });
    if (path.startsWith('/students/st1/lessons') || path.startsWith('/attendance/history'))
      return json(200, []);
    return json(500, { code: 'INTERNAL' });
  });
  return calls;
}

describe('Xodim → oʻquvchi paneli (Sanjar, 2026-12-15)', () => {
  it('ustoz ota-ona panelini ochadi: audit soʻrovi, rejim paneli, toʻlovlarsiz, chiqish', async () => {
    narrow();
    const calls = stubApi();
    const wa = appWebApp();
    wa.storage.set('lg_intro_teacher', '1');
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    fireEvent.click(await screen.findByRole('button', { name: t.tabs.more }));
    fireEvent.click(await screen.findByText(t.staffView.title));
    fireEvent.click(await screen.findByText('Ali Valiyev'));
    fireEvent.click(await screen.findByText(t.staffView.asGuardian));
    const bar = await screen.findByRole('status');
    expect(bar.textContent).toContain('Ali Valiyev');
    // Ustozda moliya yoʻq — ota-ona panelida toʻlovlar tabi va qarz soʻrovi yoʻq (skd T-373).
    await screen.findByRole('heading', { name: 'Ali Valiyev' });
    expect(screen.queryByRole('button', { name: t.gtabs.payments })).toBeNull();
    expect(calls.some((c) => c.includes('/billing/'))).toBe(false);
    expect(calls).toContain('POST /students/st1/staff-view');
    expect(sessionStorage.getItem('lg_staff_view')).toContain('st1');

    fireEvent.click(screen.getByRole('button', { name: t.staffView.exit }));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    expect(sessionStorage.getItem('lg_staff_view')).toBeNull();
  });
});
