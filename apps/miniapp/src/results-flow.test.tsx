import { resultsMessages as r } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { resetResultsPeriod } from './data/results-period.js';
import { journalMock } from './screens/results/results-mock.js';
import { appWebApp, narrow } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

// Telefon oqimi: kompyuterda tugma sarlavha qatorida (desk-lists.test.tsx).
beforeEach(narrow);
afterEach(() => {
  cleanup();
  resetResultsPeriod();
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
  it('T-224: MainButton — «Botga yuborish», menyusiz; yuklab olish yoʻq', async () => {
    const calls = stubApi();
    const wa = appWebApp({ startParam: `jrn_${journalMock.group.id}` });
    render(<App webApp={wa} clock={CLOCK} />);
    expect(await screen.findByText(/Aziza Karimova/)).toBeTruthy();
    const journal = calls.find((c) => c.path.startsWith('/results/journal?'));
    // Joriy oy (soat: 2026-11-16) — to'liq oy.
    expect(journal?.path).toContain('from=2026-11-01');
    expect(journal?.path).toContain('to=2026-11-30');

    await waitFor(() => expect(wa.MainButton.params.text).toBe(r.ui.bot));
    act(() => wa.MainButton.click());
    expect(await screen.findByText(r.ui.sent)).toBeTruthy();
    const send = calls.find((c) => c.path === '/results/send');
    expect(send?.body).toMatchObject({
      request: { report: 'journal', query: { groupId: journalMock.group.id } },
    });
    expect(calls.some((c) => c.path === '/results/link')).toBe(false);
    expect(wa.downloads).toEqual([]);
  });

  it('jurnalda bitta «Botga yuborish» — pastdagi asosiy tugma', async () => {
    const calls = stubApi();
    const wa = appWebApp({ startParam: `jrn_${journalMock.group.id}` });
    render(<App webApp={wa} clock={CLOCK} />);
    await screen.findByRole('heading', { name: /natijalari/ });
    await waitFor(() => expect(wa.MainButton.params.text).toBe(r.ui.bot));
    const buttons = screen.getAllByRole('button', { name: r.ui.bot });
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]!);
    expect(await screen.findByText(r.ui.sent)).toBeTruthy();
    expect(calls.filter((c) => c.path === '/results/send')).toHaveLength(1);
  });

  it('T-238: «Kun» — bugungi natija, botga ham shu kun', async () => {
    const calls = stubApi();
    const wa = appWebApp({ startParam: `jrn_${journalMock.group.id}` });
    render(<App webApp={wa} clock={CLOCK} />);
    fireEvent.click(await screen.findByRole('radio', { name: r.ui.span[0] }));
    const day = { from: '2026-11-16', to: '2026-11-16' };
    await waitFor(() =>
      expect(calls.some((c) => c.path.includes(new URLSearchParams(day).toString()))).toBe(true),
    );
    await waitFor(() => expect(wa.MainButton.params.text).toBe(r.ui.bot));
    act(() => wa.MainButton.click());
    expect(await screen.findByText(r.ui.sent)).toBeTruthy();
    expect(calls.find((c) => c.path === '/results/send')?.body).toMatchObject({
      request: { report: 'journal', query: day },
    });
    // Oʻquvchiga kirilganda ham tanlangan kun qoladi (oyga qaytmaydi).
    fireEvent.click(screen.getByText(/Aziza Karimova/));
    await waitFor(() =>
      expect(
        calls.some(
          (c) => c.path.startsWith('/results/student?') && c.path.includes('from=2026-11-16'),
        ),
      ).toBe(true),
    );
  });

  it('qayta yuborish — «hozirgina yuborilgan» xabari', async () => {
    stubApi('already_sent');
    const wa = appWebApp({ startParam: `jrn_${journalMock.group.id}` });
    render(<App webApp={wa} clock={CLOCK} />);
    await screen.findByText(/Aziza Karimova/);
    await waitFor(() => expect(wa.MainButton.params.text).toBe(r.ui.bot));
    act(() => wa.MainButton.click());
    expect(await screen.findByText(r.ui.alreadySent)).toBeTruthy();
  });
});
