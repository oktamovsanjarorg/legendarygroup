import type { GroupInvite } from '@lg/contracts';
import { errorMessages, miniappMessages as t } from '@lg/i18n';
import { ApiClient } from '@lg/ui-core';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { systemClock } from '../data/clock.js';
import { DepsProvider } from '../data/deps.js';
import { shareUrl } from '../data/invites.js';
import { GroupInviteSheet } from './group-invite.js';
import { OwnGuardianSheet, StudentInviteSheet } from './invite.js';

afterEach(cleanup);
const c = t.invites;
const url = (n: string) => `https://t.me/lg_bot?start=g_${n.repeat(32)}`;
const active = (n: string): GroupInvite => ({
  status: 'active',
  url: url(n),
  expiresAt: '2027-01-05T07:00:00.000Z',
});
type Reply = [number, unknown];

function setup(ui: ReactNode, reply: (call: string, body: unknown) => Reply) {
  const calls: string[] = [];
  const api = new ApiClient(
    async () => null,
    '/api',
    async (path, init) => {
      const call = `${init?.method ?? 'GET'} ${String(path).replace('/api', '')}`;
      calls.push(call);
      const [status, body] = reply(call, init?.body ? JSON.parse(String(init.body)) : null);
      return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      });
    },
  );
  const wa = createFakeWebApp();
  render(
    <TelegramProvider webApp={wa}>
      <QueryClientProvider client={new QueryClient()}>
        <DepsProvider api={api} clock={systemClock}>
          {ui}
        </DepsProvider>
      </QueryClientProvider>
    </TelegramProvider>,
  );
  return { calls, wa };
}
const button = (name: string | RegExp) => screen.findByRole('button', { name });
const noop = () => undefined;

describe('T-558: oʻquvchi va ota-ona havolasi', () => {
  it('Telegrami ulangan oʻquvchi: «Oʻzi uchun» — havola oʻrniga izoh, ota-onaniki ishlaydi', async () => {
    setup(<StudentInviteSheet id="s1" name="Ali" onClose={noop} />, (call) =>
      call.endsWith('self-invite')
        ? [409, { code: 'STUDENT_TELEGRAM_LINKED', message: 'x' }]
        : [201, { url: url('A'), expiresAt: '' }],
    );
    expect(await screen.findByRole('img', { name: c.qr.replace('{name}', 'Ali') })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: c.student }));
    expect(await screen.findByText(c.linked)).toBeTruthy();
  });

  it('xato — matni va «Qayta urinish»; keyin QR chiqadi', async () => {
    let fail = true;
    setup(<OwnGuardianSheet studentId="s1" onClose={noop} />, () =>
      fail
        ? [404, { code: 'NOT_FOUND', message: 'yoʻq' }]
        : [201, { url: url('A'), expiresAt: '' }],
    );
    expect(await screen.findByRole('alert')).toBeTruthy();
    fail = false;
    fireEvent.click(await button(c.retry));
    expect(await screen.findByRole('img')).toBeTruthy();
    expect(screen.getByText(new RegExp(c.scan.own))).toBeTruthy();
  });

  it('nusxa olish: bufer yopiq telefonda havola koʻrinadi (qoʻlda belgilanadi)', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText: async () => Promise.reject(new Error('yopiq')) },
    });
    setup(<OwnGuardianSheet studentId="s1" onClose={noop} />, () => [
      201,
      { url: url('A'), expiresAt: '' },
    ]);
    fireEvent.click(await button(c.copy));
    expect(await screen.findByText(url('A'))).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

describe('T-558: guruh havolasi', () => {
  const sheet = <GroupInviteSheet id="g1" name="9-A" onClose={noop} />;

  it('hali yoʻq — oʻzi ochiladi; yuborish guruh nomi bilan', async () => {
    const { calls, wa } = setup(sheet, (call) =>
      call.startsWith('GET')
        ? [200, { status: 'none', url: null, expiresAt: null }]
        : [200, active('A')],
    );
    expect(await screen.findByRole('img', { name: c.qr.replace('{name}', '9-A') })).toBeTruthy();
    expect(calls).toEqual(['GET /groups/g1/invite', 'POST /groups/g1/invite']);
    fireEvent.click(await button(c.send));
    expect(wa.links).toEqual([shareUrl(url('A'), c.share.group.replace('{name}', '9-A'))]);
    expect(screen.getByText(/05\.01\.2027/)).toBeTruthy();
  });

  it('almashtirish va oʻchirish — faqat tasdiqdan keyin; oʻchiq havola qayta ochiladi', async () => {
    const bodies: unknown[] = [];
    const { calls } = setup(sheet, (call, body) => {
      bodies.push(body);
      if (call.startsWith('DELETE')) return [200, { status: 'off', url: null, expiresAt: null }];
      return [200, active(call.startsWith('POST') ? 'B' : 'A')];
    });
    fireEvent.click(await button(c.replace));
    expect(calls).toHaveLength(1);
    expect(screen.getByText(c.replaceAsk)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: c.replace }).at(-1)!);
    await waitFor(() => expect(bodies.at(-1)).toEqual({ replace: true }));
    fireEvent.click(await button(c.disable));
    fireEvent.click(screen.getAllByRole('button', { name: c.disable }).at(-1)!);
    expect(await screen.findByText(c.groupOff)).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    fireEvent.click(await button(c.groupOpen));
    expect(await screen.findByRole('img')).toBeTruthy();
    expect(bodies.at(-1)).toEqual({ replace: false });
  });

  it('chop etish: Telegrami yoʻq xodimga sababi yoziladi', async () => {
    setup(sheet, (call) =>
      call.includes('invite-sheets')
        ? [409, { code: 'NO_TELEGRAM', message: errorMessages.NO_TELEGRAM }]
        : [200, active('A')],
    );
    fireEvent.click(await button(new RegExp(c.sheet.guardian)));
    expect((await screen.findByRole('alert')).textContent).toBe(errorMessages.NO_TELEGRAM);
  });
});
