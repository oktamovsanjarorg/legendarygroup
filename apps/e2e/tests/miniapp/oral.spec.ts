import { expect, test } from '@playwright/test';
import { miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const o = m.oral;

test.describe('Mini App: savol-javob (T-319, BR-48)', () => {
  test("Ustoz: mavzu → «O'tdi»/«O'tmadi» → saqlash; ro'yxatda «1/2 o'tdi»", async ({ page }) => {
    const { attendance, telegramBotToken } = fixtures();
    const initData = signInitData(telegramBotToken, {
      id: attendance.teacherTelegramId,
      firstName: attendance.teacherFirstName,
    });
    await openMiniApp(page, { initData, startParam: null });
    // C-06: birinchi ochilishda tanishtiruv (intro.spec bilan bir xil) — o'tkazib yuboriladi.
    for (const [i] of m.intro.teacher.entries()) {
      const next = i === m.intro.teacher.length - 1 ? m.intro.start : m.intro.next;
      await expect.poll(() => mainButtonText(page)).toBe(next);
      await clickMainButton(page);
    }
    await expect(page.getByRole('button', { name: m.teacherHome.actions.test })).toBeVisible();

    await page.getByRole('button', { name: m.tabs.students }).click();
    await page.getByRole('button', { name: attendance.groupName }).first().click();
    await page.getByRole('button', { name: o.groupAction }).click();
    await expect(page.getByText(o.title).first()).toBeVisible();
    await expect.poll(() => mainButtonText(page)).toBe(o.create);
    await clickMainButton(page);

    await page.getByLabel(o.topic).fill('E2E: Present Perfect');
    const [first = '', second = ''] = attendance.students;
    const row = (name: string) => page.getByRole('listitem').filter({ hasText: name });
    await row(first).getByRole('button', { name: o.passed }).click();
    await row(second).getByRole('button', { name: o.failed }).click();
    await expect
      .poll(() => mainButtonText(page))
      .toBe(o.save.replace('{p}', '1').replace('{n}', '2'));

    const saved = page.waitForResponse(
      (r) => r.url().endsWith('/api/oral-checks') && r.request().method() === 'POST',
    );
    await clickMainButton(page);
    expect((await saved).status()).toBe(201);
    await expect(page.getByText('E2E: Present Perfect')).toBeVisible();
    await expect(page.getByText(o.count.replace('{p}', '1').replace('{n}', '2'))).toBeVisible();
  });
});
