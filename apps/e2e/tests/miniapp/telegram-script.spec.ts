import { expect, test } from '@playwright/test';

/**
 * T-504 (ochilish tezligi): `telegram-web-app.js` o'z serverimizdan keladi. telegram.org uchun alohida
 * DNS+TLS ulanishi Toshkentdan ~0,6 s qo'shardi, skript esa sinxron: ilova uni kutardi.
 */
test('Telegram skripti o‘z serverimizdan, telegram.org’ga so‘rov yo‘q (T-504)', async ({
  page,
}) => {
  const external: string[] = [];
  page.on('request', (r) => {
    if (new URL(r.url()).hostname.endsWith('telegram.org')) external.push(r.url());
  });
  const script = page.waitForResponse((r) =>
    /\/assets\/telegram-web-app-[0-9a-f]+\.js$/.test(r.url()),
  );
  await page.goto('/');
  const res = await script;
  expect(res.status(), res.url()).toBe(200);
  await expect
    .poll(() =>
      page.evaluate(() => typeof (window as { Telegram?: { WebApp?: object } }).Telegram?.WebApp),
    )
    .toBe('object');
  expect(external).toEqual([]);
});
