import { expect, type Page, test } from '@playwright/test';
import { absenceMessages, miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const a = m.absence;
const SHOTS = process.env['E2E_SHOTS'];

test.use({ viewport: { width: 390, height: 844 } });
// Ikkalasi bitta oʻquvchi bilan: ota-ona — ertangi, oʻquvchi — indingi dars.
test.describe.configure({ mode: 'serial' });

const shot = async (page: Page, name: string) => {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png` });
};

async function login(page: Page, id: string, startParam: string | null = null) {
  const initData = signInitData(
    fixtures().telegramBotToken,
    { id, firstName: 'E2E' },
    startParam ?? undefined,
  );
  await openMiniApp(page, { initData, startParam });
}

/** Birinchi kirishdagi tanishtiruv (boʻlsa) — oxirigacha. */
async function openHome(page: Page, entry: string) {
  const button = page.getByRole('button', { name: entry, exact: true });
  await expect(async () => {
    if (await button.isVisible()) return;
    const text = await mainButtonText(page);
    if (text === m.intro.next || text === m.intro.start) await clickMainButton(page);
    await expect(button).toBeVisible({ timeout: 300 });
  }).toPass();
}

async function send(page: Page, pick: { day: RegExp; reason: string }) {
  await page.getByRole('radio', { name: pick.day }).click();
  await page.getByRole('radio', { name: pick.reason, exact: true }).click();
  // Tugmada tanlangan kun yoziladi: «1-yanvarga xabar berish».
  await expect
    .poll(() => mainButtonText(page))
    .toMatch(new RegExp(a.sendFor.replace('{day}', '.+')));
  await clickMainButton(page);
  await expect(page.getByText(a.sent)).toBeVisible();
}

const openAsTeacher = async (page: Page, lessonId: string) => {
  const { absence, studentName } = fixtures().view;
  await login(page, absence.teacherTelegramId, `att_${lessonId}`);
  await expect(page.getByLabel(`${studentName}: ${m.attendance.excused}`)).toBeVisible();
};
const said = (reason: string) => absenceMessages.advance.replace('{reason}', reason);

test.describe('Mini App: «Darsga kelolmayman» (MG-08, M-STU-09, FR-ATT-7)', () => {
  test('ota-ona bosh ekrandan ertangi darsni aytadi — ustozda «Sababli» oʻzi chiqadi', async ({
    page,
    browser,
  }) => {
    const { view } = fixtures();
    await login(page, view.guardianTelegramId);
    await openHome(page, m.childHome.actions.absence);
    await shot(page, 'ota-ona-bosh');
    await page.getByRole('button', { name: m.childHome.actions.absence }).click();
    await expect(page.getByRole('radio', { name: /^Ertaga/ })).toContainText(
      view.absence.groupName,
    );
    await shot(page, 'ota-ona-kelolmaydi');
    await send(page, { day: /^Ertaga/, reason: absenceMessages.kinds.sick });
    await page.getByRole('button', { name: a.again }).click();
    await expect(page.getByText(a.said.replace('{reason}', 'Kasal'))).toBeVisible();

    const teacher = await browser.newPage();
    await openAsTeacher(teacher, view.absence.lessonIds[0] ?? '');
    await expect(teacher.getByText(said('Kasal'))).toBeVisible();
    await shot(teacher, 'ustoz-sababli');
    await teacher.close();
  });

  test('oʻquvchining oʻzi indingi darsni oʻz soʻzi bilan aytadi', async ({ page, browser }) => {
    const { view } = fixtures();
    await login(page, view.studentTelegramId);
    await openHome(page, m.studentPanel.actions.absence);
    await shot(page, 'oquvchi-bosh');
    await page.getByRole('button', { name: m.studentPanel.actions.absence, exact: true }).click();
    await page.getByRole('radio', { name: absenceMessages.kinds.other }).click();
    await page.getByLabel(a.otherReason).fill('Musobaqaga boraman');
    await shot(page, 'oquvchi-kelolmayman');
    await page.getByRole('radio').nth(1).click();
    await clickMainButton(page);
    await expect(page.getByText(a.sent)).toBeVisible();

    const teacher = await browser.newPage();
    await openAsTeacher(teacher, view.absence.lessonIds[1] ?? '');
    await expect(teacher.getByText(said('Musobaqaga boraman'))).toBeVisible();
    await teacher.close();
  });
});
