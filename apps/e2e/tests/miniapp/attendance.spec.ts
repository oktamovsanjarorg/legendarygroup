import { expect, test } from '@playwright/test';
import { miniappMessages as m } from '@lg/i18n';
import { fixtures } from '../../src/fixtures.js';
import { clickMainButton, mainButtonText, openMiniApp, signInitData } from '../../src/telegram.js';

const a = m.attendance;

test.describe('Mini App: davomat (MT-02, FR-ATT-1, BR-30)', () => {
  test('Ustoz: bitta “Kelmadi” + baho → bitta MainButton bilan saqlash, xulosa (T-217)', async ({
    page,
  }) => {
    const { attendance, telegramBotToken } = fixtures();
    const startParam = `att_${attendance.lessonId}`;
    const initData = signInitData(
      telegramBotToken,
      { id: attendance.teacherTelegramId, firstName: attendance.teacherFirstName },
      startParam,
    );
    await openMiniApp(page, { initData, startParam });

    const [first = '', second = '', ...rest] = attendance.students;
    const total = String(attendance.students.length);
    for (const name of [first, second, ...rest])
      await expect(page.getByLabel(`${name}: ${a.present}`)).toBeVisible();

    await page.getByLabel(`${first}: ${a.present}`).click();
    await expect(page.getByLabel(`${first}: ${a.absent}`)).toBeVisible();
    await expect(page.getByLabel(m.grades.pick.replace('{name}', first))).toHaveCount(0);
    // FR-GRD-1: baho katagi ism yonida ochiq (guruh: 0–100, uy vazifasi).
    await page.getByLabel(m.grades.pick.replace('{name}', second)).fill('87');
    await expect
      .poll(() => mainButtonText(page))
      .toBe(
        m.lesson.saveWithGrades
          .replace('{present}', String(rest.length + 1))
          .replace('{total}', total)
          .replace('{n}', '1'),
      );

    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith(`/attendance/lessons/${attendance.lessonId}`) &&
        r.request().method() !== 'GET',
    );
    const graded = page.waitForResponse(
      (r) =>
        r.url().endsWith(`/grades/lessons/${attendance.lessonId}`) &&
        r.request().method() === 'POST',
    );
    await clickMainButton(page);
    expect((await saved).ok()).toBe(true);
    expect((await graded).ok()).toBe(true);
    const status = page.getByRole('status');
    await expect(status).toContainText(m.lesson.summaryTitle);
    await expect(status).toContainText(m.lesson.absentNames.replace('{names}', first));
    await expect(status).toContainText(m.lesson.grades.replace('{n}', '1'));
  });
});

test.describe('Mini App: soxta initData (FR-AUTH-1, T-007)', () => {
  test('boshqa token bilan imzolangan initData — 401, maʼlumot koʻrinmaydi', async ({ page }) => {
    const { attendance } = fixtures();
    const startParam = `att_${attendance.lessonId}`;
    const initData = signInitData(
      '999999999:FORGED_token_not_the_real_bot_xx',
      { id: attendance.teacherTelegramId, firstName: attendance.teacherFirstName },
      startParam,
    );
    const auth = page.waitForResponse((r) => r.url().endsWith('/api/auth/telegram'));
    await openMiniApp(page, { initData, startParam });
    expect((await auth).status()).toBe(401);
    const [first = ''] = attendance.students;
    await expect(page.getByLabel(`${first}: ${a.present}`)).toHaveCount(0);
  });
});
