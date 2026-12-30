import { miniappMessages as t } from '@lg/i18n';
import { ApiError } from '@lg/ui-core';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pullAllowed } from '../page-pull.js';
import { refreshPage } from './refresh-page.js';

async function watched(next: () => Promise<string>) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  let first = true;
  const observer = new QueryObserver(client, {
    queryKey: ['x'],
    queryFn: () => (first ? ((first = false), Promise.resolve('eski')) : next()),
  });
  observer.subscribe(() => undefined);
  await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe('eski'));
  return { client, observer };
}

afterEach(() => void vi.unstubAllGlobals());

describe('refreshPage (T-589)', () => {
  it('ochiq soʻrovni qayta oladi', async () => {
    const { client, observer } = await watched(async () => 'yangi');
    expect(await refreshPage(client)).toBeNull();
    expect(observer.getCurrentResult().data).toBe('yangi');
  });

  it('server javob bermasa eski maʼlumot xatosiz qoladi', async () => {
    const { client, observer } = await watched(() => Promise.reject(new TypeError('net')));
    expect(await refreshPage(client)).toBe(t.states.refreshFailed);
    expect(observer.getCurrentResult()).toMatchObject({ data: 'eski', isError: false });
  });

  it('ruxsat olib qoʻyilgan boʻlsa xato yashirilmaydi', async () => {
    const { client, observer } = await watched(() =>
      Promise.reject(new ApiError(403, 'FORBIDDEN', 'yoʻq')),
    );
    expect(await refreshPage(client)).toBeNull();
    expect(observer.getCurrentResult().isError).toBe(true);
  });

  it('internet yoʻq boʻlsa soʻrov ketmaydi', async () => {
    const next = vi.fn(async () => 'yangi');
    const { client } = await watched(next);
    vi.stubGlobal('navigator', { onLine: false });
    expect(await refreshPage(client)).toBe(t.states.refreshOffline);
    expect(next).not.toHaveBeenCalled();
  });

  it('yozishma va kiritish sahifalarida tortish yoʻq, maʼlumot sahifalarida bor', () => {
    for (const path of [
      '/chat',
      '/staff/chat/1',
      '/lesson/1',
      '/lesson/1/grades',
      '/staff/lessons/1/attendance',
      '/staff/leads/new',
      '/staff/student/1/edit',
      '/group/1/tests/2/import',
    ])
      expect(pullAllowed(path), path).toBe(false);
    for (const path of ['/', '/attendance', '/groups', '/staff/debtors', '/results', '/payments'])
      expect(pullAllowed(path), path).toBe(true);
  });
});
