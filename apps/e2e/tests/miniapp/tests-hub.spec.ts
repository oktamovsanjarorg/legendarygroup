import { type Browser, expect, type Page, test } from '@playwright/test';
import { miniappMessages as t } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { openStudentTest } from '../../src/student-tests.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const n = t.newTest;
const h = t.testsHub;
const TITLE = 'E2E: kasrlar';

test.use({ viewport: { width: 390, height: 844 } });

async function skipIntro(page: Page, kind: 'teacher' | 'guardian') {
  const cards = t.intro[kind];
  for (const [i] of cards.entries()) {
    await expect
      .poll(() => mainButtonText(page))
      .toBe(i === cards.length - 1 ? t.intro.start : t.intro.next);
    await clickMainButton(page);
  }
}

async function press(page: Page, text: string) {
  await expect.poll(() => mainButtonText(page)).toBe(text);
  await clickMainButton(page);
}

const login = (page: Page, id: string, firstName: string) =>
  openMiniApp(page, {
    initData: signInitData(fixtures().telegramBotToken, { id, firstName }),
    startParam: null,
  });

const newPage = async (browser: Browser, page: Page) =>
  (
    await browser.newContext({
      viewport: { width: 390, height: 844 },
      baseURL: new URL(page.url()).origin,
    })
  ).newPage();

/** E2E muhitida S3 yoʻq: yuklash javoblari oʻrniga oldindan yozilgan `test_paper` fayli. */
async function stubUpload(page: Page) {
  const id = fixtures().attendance.paperFileId;
  await page.route('**/api/files/uploads', (r) =>
    r.fulfill({ json: { uploadId: 'u1', url: '/api/e2e-storage', fields: {} } }),
  );
  await page.route('**/api/e2e-storage', (r) => r.fulfill({ status: 204 }));
  await page.route('**/api/files/uploads/u1/complete', (r) => r.fulfill({ json: { id } }));
}

/** Ustoz: guruhga kirmasdan, bitta sahifada — nom, fayl, javoblar, ikki guruh, yuborish. */
async function teacherSends(page: Page) {
  const { attendance: a } = fixtures();
  await stubUpload(page);
  await login(page, a.teacherTelegramId, a.teacherFirstName);
  await skipIntro(page, 'teacher');
  await page.getByRole('navigation').getByRole('button', { name: t.tabs.tests }).click();
  await page.getByRole('button', { name: h.new }).click();
  await page.getByLabel(n.name).fill(TITLE);
  await page.locator('input[type=file]').setInputFiles({
    name: 'Kasrlar.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF'),
  });
  await expect(page.getByText('Kasrlar.pdf')).toBeVisible();
  await page.getByLabel(n.answers).fill('1a 2b 3c 4d');
  await press(page, n.pickWhom);
  await page.getByRole('checkbox', { name: a.groupName }).click();
  await page.getByRole('checkbox', { name: a.secondGroupName }).click();
  // 3 oʻquvchi: birinchisi ikkala guruhda ham bor, bir marta sanaladi
  await press(page, t.testWhom.done.replace('{n}', '3'));
  await press(page, n.sendTo.replace('{n}', '3'));
  await expect(page.getByText('0/3', { exact: true })).toBeVisible();
}

async function pupilSolves(page: Page) {
  const { attendance: a } = fixtures();
  await login(page, a.pupilTelegramId, a.pupilFirstName);
  await page.getByRole('navigation').getByRole('button', { name: t.tabs.tests }).click();
  await expect(page.getByText(TITLE)).toHaveCount(1);
  await openStudentTest(page, TITLE);
  await press(page, t.onlineTest.start);
  // Kalit 1a 2b 3c 4d — uchtasi toʻgʻri
  for (const answer of ['1. A', '2. B', '3. C', '4. A'])
    await page.getByRole('button', { name: answer }).click();
  await press(page, t.onlineTest.submit);
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await clickMainButton(page);
  await expect(page.getByText('75%').first()).toBeVisible();
}

/** Ota-onadagi shu test qatori (parallel e2e boshqa test ham bergan boʻlishi mumkin). */
const parentRow = (page: Page) => page.locator('section > div').filter({ hasText: TITLE });

test.describe('Mini App: «Testlar» (T-535)', () => {
  test('ustoz ikki guruhga beradi → oʻquvchida bitta test → ota-ona koʻradi', async ({
    page,
    browser,
  }) => {
    const { attendance: a } = fixtures();
    await teacherSends(page);
    const parent = await newPage(browser, page);
    await login(parent, a.parentTelegramId, a.parentFirstName);
    await skipIntro(parent, 'guardian');
    await expect(parentRow(parent).getByText(t.simpleHome.testNotStarted)).toBeVisible();
    await pupilSolves(await newPage(browser, page));
    await parent.reload();
    await skipIntro(parent, 'guardian');
    await expect(parentRow(parent).getByText(t.simpleHome.testDone)).toBeVisible();
    await page.reload();
    await skipIntro(page, 'teacher');
    await page.getByRole('navigation').getByRole('button', { name: t.tabs.tests }).click();
    // Ochiq testlar bir nechta boʻlsa, qatorda «1/3», koʻk kartada «3 tadan 1 tasi topshirdi»
    const row = page.getByRole('button', { name: TITLE });
    await expect(row).toContainText(
      new RegExp(`1/3|${h.submitted.replace('{total}', '3').replace('{done}', '1')}`, 'u'),
    );
    // BR-53: birinchi topshiruvchidanoq ball va daraja — 4 tadan 3 ta: 50 + 14·ln(3.5 / 1.5)
    await row.click();
    const rasch = page.locator('section').filter({ hasText: t.onlineTeacher.raschTitle });
    await expect(rasch).toContainText('Dastlabki ball');
    await expect(rasch).toContainText('61,9');
    await expect(rasch.getByText('B+', { exact: true })).toBeVisible();
  });
});
