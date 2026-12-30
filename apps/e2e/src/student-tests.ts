import type { Page } from '@playwright/test';

/**
 * Oʻquvchining «Testlar» sahifasidan testni ochish (T-564): birinchi ochiq test — koʻk kartada,
 * tugmasi bilan; qolganlari — roʻyxat qatorida. Parallel testlar sabab qaysi biri ekani nomaʼlum.
 */
export async function openStudentTest(page: Page, title: string): Promise<void> {
  await page
    .getByText(title)
    .locator('xpath=ancestor::*[(self::li or self::div) and .//button][1]')
    .getByRole('button')
    .first()
    .click();
}
