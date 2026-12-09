import { appWebApp } from '../test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../app.js';

const c = t.onboarding;
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const user = (role: string) => ({
  id: 'u1',
  fullName: 'Ali Valiyev',
  phone: '+998901112233',
  roles: [role],
  activeRole: role,
});

const onboardResult = (path: string, onboard: Record<string, unknown>): string | null => {
  if (path !== '/auth/telegram/contact' && path !== '/auth/telegram/join') return null;
  return String(onboard[path.endsWith('join') ? 'join' : 'contact'] ?? 'not_found');
};

/** Soxta API: `contact` — xodim/ota-ona javobi, `join` — oʻquvchi soʻrovi; bogʻlangach kiradi. */
function fakeApi(onboard: Record<string, unknown>, role = 'guardian') {
  let linked = false;
  const calls: { path: string; body: Record<string, unknown> }[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = String(url).replace('/api', '');
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    calls.push({ path, body });
    if (path === '/auth/telegram')
      return linked
        ? json(200, { next: 'done', accessToken: 't', user: user(role) })
        : json(401, { code: 'TELEGRAM_NOT_LINKED', message: 'x' });
    if (path === '/auth/me') return json(200, { ...user(role), permissions: [] });
    if (path === '/auth/telegram/status')
      return json(200, { status: onboard['status'] ?? 'not_registered' });
    const result = onboardResult(path, onboard);
    if (result === null) return json(404, { code: 'NOT_FOUND' });
    if (['linked', 'guardian_linked'].includes(result)) linked = true;
    return json(200, { result });
  });
  return calls;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const main = (wa: ReturnType<typeof appWebApp>, text: string) =>
  waitFor(() => expect(wa.MainButton.params).toMatchObject({ text, is_visible: true }));

const NAME = 'Dilnura Allayarova';
const typeName = async (name = NAME) =>
  fireEvent.change(await screen.findByLabelText(c.fullName), { target: { value: name } });

describe('C-03 Xush kelibsiz — T-229: ism → raqam → ulanadi yoki ustoz tasdigʻi', () => {
  it('«Men oʻquvchiman» va kod yoʻq; ism yozilmaguncha tugma oʻchiq', async () => {
    fakeApi({});
    const wa = appWebApp();
    render(<App webApp={wa} />);
    expect(await screen.findByText(c.title)).toBeTruthy();
    expect(screen.queryByText(/oʻquvchiman/i)).toBeNull();
    expect(screen.queryByText(/kod/i)).toBeNull();
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({ text: c.share, is_active: false }),
    );
    await typeName('Dilnura');
    expect(wa.MainButton.params).toMatchObject({ is_active: false });
    await typeName();
    expect(wa.MainButton.params).toMatchObject({ text: c.share, is_active: true });
  });

  it('xodim/ota-ona raqami — darhol kiradi (soʻrov yuborilmaydi)', async () => {
    const calls = fakeApi({ contact: 'linked' });
    const wa = appWebApp();
    render(<App webApp={wa} />);
    await typeName();
    await main(wa, c.share);
    act(() => wa.MainButton.click());
    await waitFor(() => expect(screen.queryByText(c.title)).toBeNull());
    expect(calls.find((x) => x.path === '/auth/telegram/contact')?.body).toMatchObject({
      contact: wa.contactResponse,
      createRequest: false,
    });
    expect(calls.some((x) => x.path === '/auth/telegram/join')).toBe(false);
  });

  it('oʻquvchi raqami bazada — ism bilan join → kiradi', async () => {
    const calls = fakeApi({ contact: 'not_found', join: 'linked' }, 'student');
    const wa = appWebApp();
    render(<App webApp={wa} />);
    await typeName();
    await main(wa, c.share);
    act(() => wa.MainButton.click());
    await waitFor(() => expect(screen.queryByText(c.title)).toBeNull());
    expect(calls.find((x) => x.path === '/auth/telegram/join')?.body).toMatchObject({
      fullName: NAME,
      contact: wa.contactResponse,
    });
  });

  it('topilmadi → «ustozga yuborildi»; «Boshqa raqamni yozish» → yozilgan raqam bilan soʻrov', async () => {
    const calls = fakeApi({ contact: 'not_found', join: 'pending' });
    const wa = appWebApp();
    render(<App webApp={wa} />);
    await typeName();
    await main(wa, c.share);
    act(() => wa.MainButton.click());
    expect(await screen.findByText(c.pendingTitle)).toBeTruthy();
    await main(wa, c.refresh);
    act(() => wa.MainButton.click());
    expect(await screen.findByText(c.notYet)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: c.typeOther }));
    expect(screen.queryByLabelText(c.fullName)).toBeNull();
    fireEvent.change(screen.getByLabelText(c.phone), { target: { value: '90 555 44 33' } });
    await main(wa, c.send);
    act(() => wa.MainButton.click());
    expect(await screen.findByText(c.pendingTitle)).toBeTruthy();
    expect(calls.filter((x) => x.path === '/auth/telegram/join').at(-1)?.body).toMatchObject({
      fullName: NAME,
      phone: '90 555 44 33',
    });
  });

  it('raqam boshqa Telegramda — tushuntirish', async () => {
    fakeApi({ contact: 'conflict' });
    const wa = appWebApp();
    render(<App webApp={wa} />);
    await typeName();
    await main(wa, c.share);
    act(() => wa.MainButton.click());
    expect(await screen.findByText(c.conflict)).toBeTruthy();
  });

  it('soʻrov yuborgan qayta ochsa — kutish ekrani; raqam yozishda ism soʻraladi', async () => {
    fakeApi({ status: 'pending_approval' });
    const wa = appWebApp();
    render(<App webApp={wa} />);
    expect(await screen.findByText(c.pendingTitle)).toBeTruthy();
    await main(wa, c.refresh);
    fireEvent.click(screen.getByRole('button', { name: c.typeOther }));
    expect(screen.getByLabelText(c.fullName)).toBeTruthy();
    expect(screen.getByLabelText(c.phone)).toBeTruthy();
  });

  it('raqamni ulashmasa — tushuntirish, qayta soʻraydi', async () => {
    fakeApi({});
    const wa = appWebApp();
    wa.contactAnswer = false;
    render(<App webApp={wa} />);
    await typeName();
    await main(wa, c.share);
    act(() => wa.MainButton.click());
    expect(await screen.findByText(c.declined)).toBeTruthy();
  });
});
