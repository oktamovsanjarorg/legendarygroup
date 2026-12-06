import { describe, expect, it, vi } from 'vitest';
import { httpUtestClient } from './utest.client.js';

const BODY = {
  version: 1,
  test: {
    code: 'AB12CD',
    title: 'Sinov',
    status: 'published',
    resultsVisible: true,
    maxScore: 30,
    link: 'https://t.me/Utestappbot?startapp=AB12CD',
    sections: [{ title: null, fromQ: 1, toQ: 30, max: 30 }],
    extra: 'e’tiborsiz',
  },
  attempts: [],
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

describe('httpUtestClient (ADR 0010)', () => {
  it('kalit va ustoz Telegram ID sini yuboradi, javobni tekshiradi', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(json(200, BODY));
    const client = httpUtestClient('https://u.test/api/v1/', 'k'.repeat(64), fetchMock);
    const res = await client.results('AB12CD', 777n);
    expect(res.test.maxScore).toBe(30);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://u.test/api/v1/partner/v1/tests/AB12CD/results');
    const headers = init?.headers as Record<string, string>;
    expect(headers.authorization).toBe(`Bearer ${'k'.repeat(64)}`);
    expect(headers['x-teacher-telegram-id']).toBe('777');
  });

  it('404 → UTEST_TEST_NOT_FOUND (begona yoki yo‘q test)', async () => {
    const client = httpUtestClient('https://u.test/api/v1', 'k', async () => json(404, {}));
    await expect(client.results('AB12CD', 1n)).rejects.toMatchObject({
      response: { code: 'UTEST_TEST_NOT_FOUND' },
    });
  });

  it.each([
    ['500', async () => json(500, {})],
    ['tarmoq xatosi', async () => Promise.reject(new Error('ECONNREFUSED'))],
    ['noma’lum versiya', async () => json(200, { ...BODY, version: 2 })],
    ['buzilgan JSON', async () => new Response('<html>', { status: 200 })],
  ])('%s → UTEST_UNAVAILABLE', async (_name, impl) => {
    const client = httpUtestClient('https://u.test/api/v1', 'k', impl as typeof fetch);
    await expect(client.results('AB12CD', 1n)).rejects.toMatchObject({
      response: { code: 'UTEST_UNAVAILABLE' },
    });
  });
});
