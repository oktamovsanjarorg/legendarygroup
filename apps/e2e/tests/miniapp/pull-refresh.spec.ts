import { type CDPSession, expect, type Page, test } from '@playwright/test';
import { miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

test.use({ viewport: { width: 375, height: 740 } });

const spinner = (page: Page) => page.locator('[data-pull-spinner]');

async function openStudents(page: Page) {
  const { view } = fixtures();
  const initData = signInitData(
    fixtures().telegramBotToken,
    { id: view.absence.teacherTelegramId, firstName: 'E2E' },
    `att_${view.absence.lessonIds[0] ?? ''}`,
  );
  await openMiniApp(page, { initData, startParam: `att_${view.absence.lessonIds[0] ?? ''}` });
  await expect(page.getByText(view.studentName).first()).toBeVisible();
}

/** Haqiqiy teginish (CDP): `dy` px pastga tortib, qoʻyib yuboradi. */
async function pull(cdp: CDPSession, dy: number, release = true) {
  const at = (y: number) => [{ x: 180, y }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(220) });
  for (let i = 1; i <= 12; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: at(220 + (dy * i) / 12),
    });
  if (release) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

/** Bosh sahifadagi guruhlar roʻyxati — maʼlumot sahifasi. */
async function openHome(page: Page) {
  const { view } = fixtures();
  const initData = signInitData(fixtures().telegramBotToken, {
    id: view.guardianTelegramId,
    firstName: 'E2E',
  });
  await openMiniApp(page, { initData, startParam: null });
  // Birinchi kirishdagi tanishtiruv (boʻlsa) — oxirigacha
  await expect(async () => {
    const text = await mainButtonText(page);
    if (text === m.intro.next || text === m.intro.start) await clickMainButton(page);
    await expect(page.getByText(view.studentName).first()).toBeVisible({ timeout: 300 });
  }).toPass();
  await page.waitForLoadState('networkidle');
}

const countApi = (page: Page) => {
  const seen: string[] = [];
  page.on('request', (r) => {
    if (r.method() === 'GET' && r.url().includes('/api/')) seen.push(r.url());
  });
  return seen;
};

test.describe('Mini App: pastga tortib yangilash (T-590)', () => {
  test('tortilsa maʼlumot qayta olinadi, ilova qayta yuklanmaydi; ketma-ket ikki marta', async ({
    page,
  }) => {
    await openHome(page);
    await page.evaluate(() => ((window as unknown as { kept: boolean }).kept = true));
    const cdp = await page.context().newCDPSession(page);
    const seen = countApi(page);
    for (let i = 0; i < 2; i++) {
      seen.length = 0;
      await pull(cdp, 300);
      await expect(spinner(page)).toHaveAttribute('data-phase', 'done');
      await expect(spinner(page)).toHaveCSS('opacity', '0');
      expect(seen.length).toBeGreaterThan(0);
    }
    expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true);
  });

  test('yarmida qoʻyilsa soʻrov ketmaydi', async ({ page }) => {
    await openHome(page);
    const cdp = await page.context().newCDPSession(page);
    const seen = countApi(page);
    await pull(cdp, 80);
    await expect(spinner(page)).toHaveCSS('opacity', '0');
    expect(seen).toHaveLength(0);
  });

  test('internet yoʻq va server xatosi — maʼlumot qoladi, qisqa xabar', async ({ page }) => {
    await openHome(page);
    const { studentName } = fixtures().view;
    const cdp = await page.context().newCDPSession(page);
    await page.route('**/api/**', (r) => r.abort());
    await pull(cdp, 300);
    await expect(page.getByText(m.states.refreshFailed)).toBeVisible();
    await expect(page.getByText(studentName).first()).toBeVisible();
    await page.context().setOffline(true);
    await pull(cdp, 300);
    await expect(page.getByText(m.states.refreshOffline)).toBeVisible();
    await expect(page.getByText(studentName).first()).toBeVisible();
  });

  test('davomat kiritishda tortish ishlamaydi', async ({ page }) => {
    await openStudents(page);
    await page.waitForLoadState('networkidle');
    const cdp = await page.context().newCDPSession(page);
    const seen = countApi(page);
    await pull(cdp, 300);
    await expect(spinner(page)).toHaveCSS('opacity', '0');
    expect(seen).toHaveLength(0);
  });
});
