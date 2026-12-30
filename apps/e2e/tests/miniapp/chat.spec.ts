import { expect, type Page, test } from '@playwright/test';
import { miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const c = m.chat;

test.use({ viewport: { width: 390, height: 844 } });

async function login(page: Page, id: string, startParam: string) {
  const initData = signInitData(fixtures().telegramBotToken, { id, firstName: 'E2E' }, startParam);
  await openMiniApp(page, { initData, startParam });
}

/** Birinchi kirishdagi tanishtiruv chiqsa — oxirigacha oʻtiladi. */
async function untilVisible(page: Page, testId: string) {
  await expect(async () => {
    const text = await mainButtonText(page);
    if (text === m.intro.next || text === m.intro.start) await clickMainButton(page);
    await expect(page.getByTestId(testId)).toBeVisible({ timeout: 500 });
  }).toPass();
}

test('Xabarlar (FR-MSG-1…3): ota-ona yozadi — xodimda chiqadi, javobi ota-onaga yetadi', async ({
  page,
  browser,
}) => {
  const { view, users } = fixtures();
  const question = 'Ertaga dars soat nechada?';
  const answer = 'Soat toʻrtda, kutamiz';
  await login(page, view.guardianTelegramId, 'msg');
  await untilVisible(page, 'screen-my-chat');
  await page.getByRole('textbox', { name: c.mine.composer }).fill(question);
  await page.getByRole('button', { name: c.thread.send, exact: true }).click();
  await expect(page.getByText(question)).toBeVisible();

  const staff = await browser.newPage();
  await login(staff, users.director[0]?.telegramId ?? '', `stk_${view.studentId}`);
  await untilVisible(staff, 'screen-chat');
  await staff.getByRole('tab', { name: new RegExp(`^${c.folders.unread}`) }).click();
  await staff.getByText(view.guardianName).click();
  await expect(staff.getByText(question)).toBeVisible();
  await expect(staff.getByText(c.waiting)).toBeVisible();
  await staff.getByRole('textbox', { name: c.thread.composer }).fill(answer);
  await staff.getByRole('button', { name: c.thread.send, exact: true }).click();
  await expect(staff.getByText(answer)).toBeVisible();
  await expect(staff.getByText(c.waiting)).toBeHidden();
  await staff.close();

  await expect(page.getByText(answer)).toBeVisible({ timeout: 20_000 });
});
