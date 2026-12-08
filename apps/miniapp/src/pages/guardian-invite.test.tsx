import { miniappMessages as t } from '@lg/i18n';
import { ApiClient } from '@lg/ui-core';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { systemClock } from '../data/clock.js';
import { DepsProvider } from '../data/deps.js';
import { inviteShareUrl } from '../data/guardian-invite.js';
import { GuardianInviteBlock } from './guardian-invite.js';

afterEach(cleanup);

const URL_ = 'https://t.me/lg_bot?start=gi_' + 'A'.repeat(32);

function setup(status: number, body: unknown) {
  const calls: string[] = [];
  const api = new ApiClient(
    async () => null,
    '/api',
    async (url, init) => {
      calls.push(`${init?.method ?? 'GET'} ${String(url)}`);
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
          <GuardianInviteBlock studentId="s1" hint={t.guardianInvite.staffHint} />
        </DepsProvider>
      </QueryClientProvider>
    </TelegramProvider>,
  );
  return { calls, wa };
}

describe('T-222: «Ota-onani taklif qilish»', () => {
  it('bosilganda havola yaratiladi, Telegram ulashish oynasi ochiladi, havola nusxa uchun koʻrinadi', async () => {
    const { calls, wa } = setup(201, { url: URL_, expiresAt: '2026-12-15T00:00:00.000Z' });
    fireEvent.click(screen.getByText(t.guardianInvite.title));
    await waitFor(() => expect(wa.links).toEqual([inviteShareUrl(URL_)]));
    expect(calls).toEqual(['POST /api/students/s1/guardian-invite']);
    expect(wa.links[0]).toContain(encodeURIComponent(URL_));
    expect(screen.getByText(URL_)).toBeTruthy();
  });

  it('ruxsat yoʻq / topilmadi → xato matni, havola ochilmaydi', async () => {
    const { wa } = setup(404, { code: 'NOT_FOUND' });
    fireEvent.click(screen.getByText(t.guardianInvite.title));
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    expect(wa.links).toEqual([]);
  });
});
