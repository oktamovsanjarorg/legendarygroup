import { expect, type Page, test } from '@playwright/test';
import { miniappMessages as t } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { openStudentTest } from '../../src/student-tests.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const q = t.questionTest;
const SHOTS = process.env['E2E_SHOTS'];

const CSV = [
  'Savol;A;B;C;D;Toʻgʻri;Ball',
  'E2E: 2 + 2 nechiga teng?;3;4;5;6;B;2',
  'E2E: Oʻzbekiston poytaxti?;Samarqand;Toshkent;;;B;1',
  ';x;y;;;A;',
].join('\n');

test.use({ viewport: { width: 390, height: 844 } });

async function skipIntro(page: Page) {
  for (const [i] of t.intro.teacher.entries()) {
    const next = i === t.intro.teacher.length - 1 ? t.intro.start : t.intro.next;
    await expect.poll(() => mainButtonText(page)).toBe(next);
    await clickMainButton(page);
  }
}

async function shot(page: Page, name: string) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

const login = async (page: Page, id: string, firstName: string) =>
  openMiniApp(page, {
    initData: signInitData(fixtures().telegramBotToken, { id, firstName }),
    startParam: null,
  });

async function openTestsList(page: Page) {
  await page.getByRole('button', { name: t.tabs.students }).click();
  await page.getByRole('button', { name: fixtures().attendance.groupName }).first().click();
  // Pastki menyuda ham «Testlar» bor — guruh sahifasidagisi kerak.
  await page.getByRole('main').getByText(t.groups.tests, { exact: true }).click();
}

/** Ustoz: CSV yuklaydi, xatoni ko'radi, nom beradi, saqlaydi va ochadi. */
async function teacherImports(page: Page) {
  const { attendance } = fixtures();
  await login(page, attendance.teacherTelegramId, attendance.teacherFirstName);
  await skipIntro(page);
  await openTestsList(page);
  await shot(page, '1-testlar-royxati');
  await page.getByRole('button', { name: t.testsHub.writeQuestions }).click();
  await page.locator('input[type=file][accept=".xlsx,.csv,.docx"]').setInputFiles({
    name: 'e2e-test.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(CSV),
  });
  await expect(page.getByRole('alert').first()).toContainText('4-qator');
  await expect(page.getByLabel('1. Savol matni')).toHaveValue('E2E: 2 + 2 nechiga teng?');
  await expect(page.getByLabel('2. Savol matni')).toBeVisible();
  await shot(page, '2-import-korish-xato');
  await page.getByLabel(q.name).fill('E2E savolli test');
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/tests/online/questions') && r.request().method() === 'POST',
  );
  await expect.poll(() => mainButtonText(page)).toBe(q.saveAndOpen.replace('{n}', '2'));
  await clickMainButton(page);
  expect((await saved).status()).toBe(201);
  await expect(page.getByText(t.onlineTeacher.open, { exact: true }).first()).toBeVisible();
  await shot(page, '3-ustoz-test-sahifasi');
}

/** O'quvchi: ochiq testni boshlaydi, ikki savolga javob beradi (1-chisi to'g'ri), topshiradi. */
async function pupilSolves(page: Page) {
  const { attendance } = fixtures();
  await login(page, attendance.pupilTelegramId, attendance.pupilFirstName);
  await page.goto('/tests');
  await openStudentTest(page, 'E2E savolli test');
  await expect.poll(() => mainButtonText(page)).toBe(t.onlineTest.start);
  await clickMainButton(page);
  await expect(page.getByText('E2E: 2 + 2 nechiga teng?')).toBeVisible();
  await shot(page, '4-oquvchi-savollar');
  await page.getByRole('button', { name: /^b\s*4$/iu }).click();
  await page.getByRole('button', { name: /^a\s*Samarqand$/iu }).click();
  await expect.poll(() => mainButtonText(page)).toBe(t.onlineTest.submit);
  await clickMainButton(page);
  // Tasdiq oynasi chiqmasdan ikkinchi bosish ham birinchi bosish bo'lib hisoblanadi (poyga).
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await clickMainButton(page);
  await expect(page.getByText(t.onlineTest.resultTitle).first()).toBeVisible();
  await shot(page, '5-oquvchi-natija');
}

test.describe('Mini App: savolli test (F-07)', () => {
  test('ustoz yuklaydi → o‘quvchi yechadi → ustoz natijani ko‘radi', async ({ page, browser }) => {
    await teacherImports(page);
    const pupil = await browser.newContext({
      viewport: { width: 390, height: 844 },
      baseURL: page.url().split('/').slice(0, 3).join('/'),
    });
    await pupilSolves(await pupil.newPage());
    await pupil.close();

    await page.goto('/');
    await skipIntro(page);
    await openTestsList(page);
    await page.getByText('E2E savolli test').click();
    await expect(page.getByText('66,7%').first()).toBeVisible();
    await expect(page.getByText(t.onlineTeacher.resultsTitle, { exact: true })).toBeVisible();
    await shot(page, '6-ustoz-natija');
  });
});
