import { resultsMessages as r } from '@lg/i18n';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { journalMock } from './screens/results/results-mock.js';
import { appWebApp } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const URL = 'https://lg.test/api/downloads/AbCdEfGhIjKlMnOpQrStUvWxYz012345';

function stubApi(sendStatus: 'queued' | 'already_sent' = 'queued') {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const method = init?.method ?? 'GET';
    calls.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : null });
    if (path === '/auth/telegram')
      return json(200, {
        next: 'done',
        accessToken: 't',
        user: { id: 'u1', fullName: 'Ustoz', roles: ['teacher'], activeRole: 'teacher' },
      });
    if (path === '/auth/me')
      return json(200, {
        id: 'u1',
        fullName: 'Ustoz',
        phone: '+998901112233',
        roles: ['teacher'],
        activeRole: 'teacher',
        permissions: ['group.view', 'results.view'],
      });
    if (path.startsWith('/results/journal?')) return json(200, journalMock);
    if (path === '/results/link')
      return json(200, { url: URL, fileName: 'jurnal-b1.pdf', expiresAt: '2026-11-16T10:10:00Z' });
    if (path === '/results/send') return json(202, { status: sendStatus });
    return json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

describe('T-214 «Natijalar» oqimi (deep link → jurnal → fayl)', () => {
  it('PDF: server havolasi Telegram yuklab olish oynasiga beriladi', async () => {
    const calls = stubApi();
    const wa = appWebApp({ startParam: `jrn_${journalMock.group.id}` });
    render(<App webApp={wa} clock={CLOCK} />);
    expect(await screen.findByText(/Aziza Karimova/)).toBeTruthy();
    const journal = calls.find((c) => c.path.startsWith('/results/journal?'));
    // Joriy oy (soat: 2026-11-16) — to'liq oy.
    expect(journal?.path).toContain('from=2026-11-01');
    expect(journal?.path).toContain('to=2026-11-30');

    await waitFor(() => expect(wa.MainButton.params.text).toBe(r.ui.file));
    act(() => wa.MainButton.click());
    await userEvent.click(await screen.findByRole('button', { name: r.ui.pdf }));
    await waitFor(() => expect(wa.downloads).toEqual([{ url: URL, file_name: 'jurnal-b1.pdf' }]));
    const link = calls.find((c) => c.path === '/results/link');
    expect(link?.body).toMatchObject({
      format: 'pdf',
      request: { report: 'journal', query: { groupId: journalMock.group.id } },
    });
    expect(await screen.findByText(r.ui.downloaded)).toBeTruthy();
  });

  it('eski Telegram (downloadFile yoʻq): havola brauzerda ochiladi; botga — xabar', async () => {
    stubApi('already_sent');
    const wa = appWebApp({ startParam: `jrn_${journalMock.group.id}`, version: '7.10' });
    render(<App webApp={wa} clock={CLOCK} />);
    await screen.findByText(/Aziza Karimova/);
    await waitFor(() => expect(wa.MainButton.params.text).toBe(r.ui.file));
    act(() => wa.MainButton.click());
    await userEvent.click(await screen.findByRole('button', { name: r.ui.excel }));
    await waitFor(() => expect(wa.links).toContain(URL));
    expect(wa.downloads).toEqual([]);
    act(() => wa.MainButton.click());
    await userEvent.click(await screen.findByRole('button', { name: r.ui.bot }));
    expect(await screen.findByText(r.ui.alreadySent)).toBeTruthy();
  });
});
