import { expect, test } from '@playwright/test';
import { miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const card = m.intro.teacher;

test.describe('Mini App: birinchi ochilish tanishtiruvi (C-06, T-125)', () => {
  test('Ustoz: bitta ekran → «Boshlash» → bosh sahifa', async ({ page }) => {
    const { attendance, telegramBotToken } = fixtures();
    const initData = signInitData(telegramBotToken, {
      id: attendance.teacherTelegramId,
      firstName: attendance.teacherFirstName,
    });
    await openMiniApp(page, { initData, startParam: null });

    // C-01 (T-242): logotip ekrani ilova tayyor bo'lgach ketadi.
    await expect(page.locator('#splash')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: card.title })).toBeVisible();
    await expect.poll(() => mainButtonText(page)).toBe(m.intro.start);
    await clickMainButton(page);
    await expect(page.getByRole('button', { name: m.teacherHome.actions.test })).toBeVisible();
  });
});
