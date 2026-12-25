import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { errorMessages } from '@lg/i18n';
import { createRealTestApp, type TestApp } from '../../test/test-app.js';
import { LOGIN_LIMITS } from './login-limits.js';

let t: TestApp;
/** Har chaqiruvda yangi tashqi (ishonchsiz) manzil — Redis hisoblagichlari to'qnashmasin. */
const octet = () => 1 + Math.floor(Math.random() * 250);
const publicIp = () => `11.${octet()}.${octet()}.${octet()}`;
const PROXY = '172.18.0.5';

const URLS = {
  miniApp: { url: 'telegram', payload: { initData: 'auth_date=1&hash=00' }, open: 401 },
  refresh: { url: 'refresh', payload: {}, open: 401 },
  poll: {
    url: 'telegram/poll',
    payload: { challengeId: '00000000-0000-4000-8000-000000000000' },
    open: 401,
  },
} as const;
type Path = keyof typeof URLS;

const post = (path: Path, remoteAddress: string, forwardedFor?: string) =>
  t.app.inject({
    method: 'POST',
    url: `/api/auth/${URLS[path].url}`,
    payload: URLS[path].payload,
    remoteAddress,
    headers: forwardedFor ? { 'x-forwarded-for': forwardedFor } : {},
  });

/** Limitni to'liq sarflaydi; oxirgi ruxsat etilgan javob holati qaytadi. */
async function exhaust(path: Path, send: () => ReturnType<typeof post>): Promise<number> {
  let last = 0;
  for (let i = 0; i < LOGIN_LIMITS[path].limit; i += 1) last = (await send()).statusCode;
  return last;
}

beforeAll(async () => {
  t = await createRealTestApp();
});
afterAll(async () => {
  await t.close();
});

describe("Kirish yo'llarida IP limiti (T-534)", () => {
  it.each(Object.keys(URLS) as Path[])(
    '%s: chegaradan oshsa 429 + retryAfter, boshqa IP ishlayveradi',
    async (path) => {
      const ip = publicIp();
      expect(await exhaust(path, () => post(path, ip))).toBe(URLS[path].open);

      const blocked = await post(path, ip);
      expect(blocked.statusCode).toBe(429);
      const body = blocked.json<{
        code: string;
        message: string;
        details: { retryAfter: number };
      }>();
      expect(body.code).toBe('LOGIN_RATE_LIMITED');
      expect(body.message).toBe(errorMessages.LOGIN_RATE_LIMITED);
      expect(body.details.retryAfter).toBeGreaterThan(0);
      expect(body.details.retryAfter).toBeLessThanOrEqual(60);
      expect((await post(path, publicIp())).statusCode).toBe(URLS[path].open);
    },
  );

  it("to'g'ridan-to'g'ri mijozning soxta X-Forwarded-For'i yordam bermaydi", async () => {
    const ip = publicIp();
    await exhaust('refresh', () => post('refresh', ip, publicIp()));
    expect((await post('refresh', ip, publicIp())).statusCode).toBe(429);
  });

  it('proksi ortida: hisob proksi yozgan oxirgi manzil bo‘yicha, oldiga qo‘shilgani e’tiborsiz', async () => {
    const client = publicIp();
    await exhaust('refresh', () => post('refresh', PROXY, `${publicIp()}, ${client}`));
    expect((await post('refresh', PROXY, `${publicIp()}, ${client}`)).statusCode).toBe(429);
    // Shu proksi ortidagi boshqa mijoz to'silmaydi.
    expect((await post('refresh', PROXY, publicIp())).statusCode).toBe(401);
  });

  it('telegram/start: soxta X-Forwarded-For 30/daq limitini aylanib o‘tmaydi', async () => {
    const ip = publicIp();
    const start = () =>
      t.app.inject({
        method: 'POST',
        url: '/api/auth/telegram/start',
        payload: { phone: `+99890${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}` },
        remoteAddress: ip,
        headers: { 'x-forwarded-for': publicIp() },
      });
    for (let i = 0; i < LOGIN_LIMITS.start.limit; i += 1)
      expect((await start()).statusCode).toBe(200);
    expect((await start()).statusCode).toBe(429);
  });
});
