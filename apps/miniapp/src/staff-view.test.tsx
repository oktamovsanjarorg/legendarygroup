import { miniappMessages as t } from '@lg/i18n';
import { ApiClient } from '@lg/ui-core';
import { TelegramProvider } from '@lg/ui-tg';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { DepsProvider } from './data/deps.js';
import { StaffViewPage } from './pages/staff-view.js';
import { loadViewSession } from './session/staff-view.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';
import { appWebApp, narrow } from './test-webapp.js';

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

const guardianUser = {
  id: 'ug1',
  fullName: 'Ota Ona',
  phone: '+998901112233',
  roles: ['guardian'],
  activeRole: 'guardian',
  telegramLinked: true,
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
const EXPIRES = new Date(CLOCK.now().getTime() + 30 * 60_000).toISOString();

describe("Ko'rish rejimi — ega/admin (Sanjar, 2026-12-18)", () => {
  it("o'quvchini tanlash → server tokeni so'raladi va saqlanadi, ilova qayta yuklanadi", async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { ...globalThis.location, reload });
    const calls: string[] = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const path = String(url).replace('/api', '');
      calls.push(`${init?.method ?? 'GET'} ${path}`);
      if (path.startsWith('/students?')) return json(200, { items: [row], nextCursor: null });
      if (path === '/students/st1/staff-view')
        return json(200, {
          accessToken: 'view-tok',
          expiresAt: EXPIRES,
          view: 'guardian',
          name: 'Ota Ona',
          user: { ...guardianUser, roles: ['guardian', 'student'] },
        });
      return json(500, { code: 'INTERNAL' });
    });
    const api = new ApiClient(() => Promise.resolve(null));
    api.setToken('admin-tok');
    render(
      <TelegramProvider webApp={appWebApp()}>
        <QueryClientProvider client={new QueryClient()}>
          <DepsProvider api={api} clock={CLOCK}>
            <StaffViewPage />
          </DepsProvider>
        </QueryClientProvider>
      </TelegramProvider>,
    );
    fireEvent.click(screen.getByRole('radio', { name: t.staffView.guardian }));
    fireEvent.click(await screen.findByText('Ali Valiyev'));
    await waitFor(() => expect(reload).toHaveBeenCalled());
    expect(calls).toContain('POST /students/st1/staff-view');
    const saved = loadViewSession(CLOCK.nowMs());
    expect(saved?.accessToken).toBe('view-tok');
    expect(saved?.user.roles).toEqual(['guardian']);
  });

  it("ko'rish tokeni bilan ochiladi: o'z tokeni, tasma, yozish yo'q, chiqish", async () => {
    narrow();
    const reload = vi.fn();
    vi.stubGlobal('location', { ...globalThis.location, reload });
    sessionStorage.setItem(
      'lg_view_session',
      JSON.stringify({
        accessToken: 'view-tok',
        expiresAt: EXPIRES,
        view: 'guardian',
        name: 'Ota Ona',
        user: guardianUser,
      }),
    );
    const seen: { key: string; auth: string | undefined }[] = [];
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const path = String(url).replace('/api', '');
      const headers = (init?.headers ?? {}) as Record<string, string>;
      seen.push({ key: `${init?.method ?? 'GET'} ${path}`, auth: headers['authorization'] });
      if (path === '/auth/me') return json(200, { ...guardianUser, permissions: ['student.view'] });
      if (path.startsWith('/students?')) return json(200, { items: [row], nextCursor: null });
      if (path.startsWith('/students/st1/lessons') || path.startsWith('/attendance/history'))
        return json(200, []);
      return json(500, { code: 'INTERNAL' });
    });
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    expect(await screen.findByText(t.staffView.bar.replace('{name}', 'Ota Ona'))).toBeTruthy();
    await screen.findByRole('heading', { name: 'Ali Valiyev' });
    // Xodimning initData'si ishlatilmaydi — kirish faqat ko'rish tokeni bilan.
    expect(seen.some((c) => c.key === 'POST /auth/telegram')).toBe(false);
    expect(
      seen.filter((c) => c.key !== 'GET /auth/me').every((c) => c.auth === 'Bearer view-tok'),
    ).toBe(true);
    expect(seen.every((c) => c.key.startsWith('GET '))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: t.staffView.exit }));
    expect(sessionStorage.getItem('lg_view_session')).toBeNull();
    expect(reload).toHaveBeenCalled();
  });

  it("muddati o'tgan sessiya e'tiborga olinmaydi", () => {
    sessionStorage.setItem(
      'lg_view_session',
      JSON.stringify({ accessToken: 'x', expiresAt: new Date(0).toISOString() }),
    );
    expect(loadViewSession(CLOCK.nowMs())).toBeNull();
    expect(sessionStorage.getItem('lg_view_session')).toBeNull();
  });
});
