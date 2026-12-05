import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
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
const prefs = (announcement: boolean) => [
  { type: 'attendance_absent', enabled: true, isMandatory: true, titleUz: 'x' },
  { type: 'announcement', enabled: announcement, isMandatory: false, titleUz: 'x' },
];

function fakeApi() {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    const body: unknown = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ method, path, body });
    if (path === '/auth/telegram')
      return json(200, { next: 'done', accessToken: 't-guardian', user });
    if (path === '/auth/me') return json(200, { ...user, permissions: [] });
    if (path === '/notifications/preferences')
      return json(200, prefs(method === 'PATCH' ? false : true));
    if (path === '/feedback')
      return json(201, { id: 'f1', status: 'received', message: 'ok', createdAt: '' });
    if (path.startsWith('/students?')) return json(200, { items: [] });
    return json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

async function openMore() {
  await userEvent.click(await screen.findByRole('button', { name: t.gtabs.more }));
}

describe('C-04 bildirishnomalar va C-05 fikr (T-109, T-118)', () => {
  it('eʼlon xabarini oʻchirish; majburiy tur oʻchirilmaydi (FR-RPT-4)', async () => {
    const calls = fakeApi();
    render(<App webApp={appWebApp()} clock={CLOCK} />);
    await openMore();
    await userEvent.click(await screen.findByText(t.more.notifications));
    const mandatory = await screen.findByRole('switch', {
      name: t.undelivered.types.attendance_absent,
    });
    expect((mandatory as HTMLInputElement).disabled).toBe(true);
    await userEvent.click(screen.getByRole('switch', { name: t.undelivered.types.announcement }));
    await waitFor(() =>
      expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({
        preferences: { announcement: false },
      }),
    );
    await waitFor(() =>
      expect(
        (screen.getByRole('switch', { name: t.undelivered.types.announcement }) as HTMLInputElement)
          .checked,
      ).toBe(false),
    );
  });

  it('fikr: matn → MainButton → POST /feedback (kontekst bilan)', async () => {
    const calls = fakeApi();
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    await openMore();
    await userEvent.click(await screen.findByText(t.more.feedback));
    await userEvent.type(
      await screen.findByPlaceholderText(t.feedback.placeholder),
      'Toʻlov ekrani sekin',
    );
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(await screen.findByText(t.feedback.sent)).toBeTruthy();
    expect(calls.filter((c) => c.path === '/feedback')).toHaveLength(1);
    expect(calls.find((c) => c.path === '/feedback')?.body).toMatchObject({
      text: 'Toʻlov ekrani sekin',
      platform: 'miniapp',
      screen: 'C-05',
      appVersion: 'test',
      clientContext: { role: 'guardian' },
    });
  });
});
