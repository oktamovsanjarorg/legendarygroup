import { expect, type Page, test } from '@playwright/test';
import { miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

/**
 * Ko'rish rejimi (ADR 0014, Sanjar 2026-12-18): ega/admin o'quvchi ilovasini AYNAN o'quvchi
 * ko'radigandek, faqat o'qish rejimida ochadi. Haqiqiy API + Mini App.
 */
const API = '/api';

async function login(page: Page, tgId: string, name: string) {
  const { telegramBotToken } = fixtures();
  const initData = signInitData(telegramBotToken, { id: tgId, firstName: name });
  const res = await page.request.post(`${API}/auth/telegram`, {
    data: { initData },
    failOnStatusCode: false,
  });
  return { initData, body: (await res.json()) as { accessToken?: string } };
}

/** C-06 tanishtiruv: tugma yozuvi chiqishi kutiladi — sekin serverda bosish boʻshga ketmasin. */
async function skipIntro(page: Page): Promise<void> {
  for (const [i] of m.intro.staff.entries()) {
    const next = i === m.intro.staff.length - 1 ? m.intro.start : m.intro.next;
    await expect.poll(() => mainButtonText(page), { timeout: 20_000 }).toBe(next);
    await clickMainButton(page);
  }
}

/** ☰ → «Boshqa boʻlimlar» (T-530: kam ishlatiladigan bandlar yig'ilgan) → panel. */
async function openPanel(page: Page): Promise<void> {
  await page.getByRole('button', { name: m.stabs.menu }).first().click();
  await page.getByRole('button', { name: m.sideMenu.other }).click();
  await page.getByText(m.staffView.title).first().click();
}

test.describe("Mini App: ko'rish rejimi", () => {
  test('API: admin ochadi, ustoz — 403, yozish — 403, audit yozuvi bor', async ({ page }) => {
    const { users, view, attendance } = fixtures();
    const [admin] = users.admin;
    if (!admin) throw new Error("admin fixture yo'q");
    const { body: adminAuth } = await login(page, admin.telegramId, admin.fullName);
    const open = (token: string | undefined) =>
      page.request.post(`${API}/students/${view.studentId}/staff-view`, {
        data: { view: 'student' },
        headers: { authorization: `Bearer ${token ?? ''}` },
        failOnStatusCode: false,
      });

    const teacher = await login(page, attendance.teacherTelegramId, attendance.teacherFirstName);
    expect((await open(teacher.body.accessToken)).status()).toBe(403);

    const ok = await open(adminAuth.accessToken);
    expect(ok.status()).toBe(200);
    const { accessToken } = (await ok.json()) as { accessToken: string };
    const as = { authorization: `Bearer ${accessToken}` };

    const me = await page.request.get(`${API}/auth/me`, { headers: as });
    expect(await me.json()).toMatchObject({ id: view.studentUserId, activeRole: 'student' });
    const write = await page.request.post(`${API}/students`, {
      data: { fullName: 'Yozilmasin' },
      headers: as,
      failOnStatusCode: false,
    });
    expect(write.status()).toBe(403);
    expect(((await write.json()) as { code: string }).code).toBe('VIEW_READ_ONLY');

    const audit = await page.request.get(`${API}/audit-logs?action=student.staff_view`, {
      headers: { authorization: `Bearer ${adminAuth.accessToken ?? ''}` },
      failOnStatusCode: false,
    });
    if (audit.ok()) expect(JSON.stringify(await audit.json())).toContain(view.studentId);
  });

  test("UI: tanlash → o'quvchi ilovasi, tasma, chiqish (390 px)", async ({ page }) => {
    const { users, view, telegramBotToken } = fixtures();
    const admin = users.admin[1];
    if (!admin) throw new Error("admin fixture yo'q");
    const initData = signInitData(telegramBotToken, {
      id: admin.telegramId,
      firstName: admin.fullName,
    });
    await openMiniApp(page, { initData, startParam: 'staff_view' });
    await skipIntro(page);
    await openPanel(page);
    await page.getByPlaceholder(m.staffView.search).fill(view.studentName.slice(0, 6));
    await page.getByText(view.studentName).first().click();
    await page.getByText(m.staffView.asStudent).click();

    const bar = page.getByText(m.staffView.bar.replace('{name}', view.studentName));
    await expect(bar).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: test.info().outputPath('view-student.png') });
    await test.info().attach('view-student', { path: test.info().outputPath('view-student.png') });

    await page.getByRole('button', { name: m.staffView.exit }).click();
    await expect(bar).toBeHidden();
  });
});
