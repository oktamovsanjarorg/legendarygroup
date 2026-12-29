import { appWebApp } from './test-webapp.js';
import type { ImportPreviewResponse, TestResultItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { baseTest, CLOCK, openGroupTests, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const preview: ImportPreviewResponse = {
  matched: [
    {
      rowNumber: 2,
      studentId: 's1',
      studentName: 'Hasan Valiyev',
      studentCode: 101,
      matchType: 'code',
      score: 35,
      sectionScores: [],
    },
  ],
  suggested: [],
  unmatched: [],
};

const result: TestResultItem = {
  id: 'r1',
  testId: 't-new',
  studentId: 's1',
  studentName: 'Hasan Valiyev',
  score: 35,
  percentage: 87.5,
  sectionScores: [],
  version: 1,
  createdAt: '2026-11-16T10:00:00.000Z',
  updatedAt: '2026-11-16T10:00:00.000Z',
};

const s = t.testScores;

async function openTest() {
  await openGroupTests();
  await userEvent.click(await screen.findByText('Mock IELTS — Reading'));
  await screen.findByText(t.testImport.open);
}

describe('MT-08 import saqlangandan keyin va yordamchi ustoz (T-302, BR-35, T-535)', () => {
  it('fayl saqlangach koʻrib chiqish yopiladi va ota-onalarga yuborish bir marta soʻraladi', async () => {
    const calls = setupApi({ preview, tests: [{ ...baseTest(), resultsCount: 0 }] });
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    await openTest();
    // Ball yoʻq, fayl tanlanmagan — asosiy tugma koʻrinmaydi.
    expect(wa.MainButton.params.is_visible).toBe(false);

    const input = document.querySelector<HTMLInputElement>('input[type="file"]');
    if (!input) throw new Error('fayl input yoʻq');
    fireEvent.change(input, { target: { files: [new File(['x'], 'natija.xlsx')] } });
    expect(await screen.findByText('natija.xlsx')).toBeTruthy();
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBe(true));
    act(() => wa.MainButton.click());

    const sheet = await screen.findByRole('dialog');
    expect(sheet.textContent).toContain(s.sendAsk);
    expect(calls.some((c) => c.path.endsWith('/publish'))).toBe(false);
    await userEvent.click(within(sheet).getByRole('button', { name: s.send }));
    await waitFor(() => expect(calls.filter((c) => c.path.endsWith('/publish'))).toHaveLength(1));
    // Yuborilgach faqat koʻriladi: katak ham, Excel ham yoʻq.
    expect(await screen.findByText(s.sent)).toBeTruthy();
    expect(screen.queryByText(t.testImport.open)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText('35')).toBeTruthy();
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBe(false));
  });

  it('yordamchi ustoz ham keyinroq yubora oladi (T-535; ilgari Q-62 boʻyicha faqat koʻrardi)', async () => {
    setupApi({
      isAssistant: true,
      results: [result],
      tests: [{ ...baseTest(), resultsCount: 1 }],
    });
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    await openTest();

    expect(await screen.findByText('Hasan Valiyev')).toBeTruthy();
    await waitFor(() => expect(wa.MainButton.params.text).toBe(s.send));
    act(() => wa.MainButton.click());
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });
});
