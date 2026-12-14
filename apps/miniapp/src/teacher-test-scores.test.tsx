import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { parseScore, scoreChanges } from './screens/teacher/test-scores.js';
import { baseTest, CLOCK, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const s = t.testScores;

async function openTest() {
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  await userEvent.click(await screen.findByRole('button', { name: t.tabs.groups }));
  await userEvent.click(await screen.findByText('IELTS B2'));
  await userEvent.click(await screen.findByText(t.groups.tests));
  await userEvent.click(await screen.findByText('Mock IELTS — Reading'));
  await screen.findByText(s.title);
  return wa;
}

describe('T-311 ballarni qoʻlda kiritish (FR-GRD-3)', () => {
  it('parseScore/scoreChanges: boʻsh — oʻzgarish yoʻq, 0..max — toʻgʻri, boshqasi — xato', () => {
    expect(parseScore('', 40)).toBeNull();
    expect(parseScore(' 0 ', 40)).toBe(0);
    expect(parseScore('40', 40)).toBe(40);
    expect(parseScore('41', 40)).toBe('invalid');
    expect(parseScore('3.5', 40)).toBe('invalid');
    expect(parseScore('-1', 40)).toBe('invalid');
    const r = scoreChanges({ a: '30', b: '25', c: '', d: 'x' }, { a: 30, b: 20 }, 40);
    expect(r.items).toEqual([{ studentId: 'b', score: 25 }]);
    expect([...r.invalid]).toEqual(['d']);
  });

  it('Excel kerak emas: ism yonida ball → «Ballarni saqlash (1 ta)» → POST /tests/:id/results', async () => {
    const calls = setupApi({ tests: [{ ...baseTest(), resultsCount: 0 }] });
    const wa = await openTest();
    expect(screen.getByText(s.excel)).toBeTruthy();

    const input = await screen.findByLabelText(s.input.replace('{name}', 'Hasan Valiyev'));
    fireEvent.change(input, { target: { value: '41' } });
    await waitFor(() => expect(wa.MainButton.params.text).toBe(s.fixFirst));
    expect(input.getAttribute('aria-invalid')).toBe('true');

    fireEvent.change(input, { target: { value: '37' } });
    await waitFor(() => expect(wa.MainButton.params.text).toBe(s.save.replace('{n}', '1')));
    act(() => wa.MainButton.click());

    await screen.findByText(s.saved);
    const post = calls.find((c) => c.method === 'POST' && c.path === '/tests/t-new/results');
    expect(post?.body).toMatchObject({
      results: [{ studentId: 's1', score: 37, sectionScores: [] }],
    });
    // Test kuni ro'yxati: API natija qabul qiladigan o'quvchilar bilan bir xil
    expect(calls.some((c) => c.path === '/groups/g1/students?date=2026-11-16')).toBe(true);
    // Saqlangach ball maydonda qoladi, tugma yo'qoladi
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBeFalsy());
    expect((input as HTMLInputElement).value).toBe('37');
  });

  it('yordamchi ustoz (Q-62) ball kirita olmaydi', async () => {
    setupApi({ isAssistant: true, tests: [{ ...baseTest(), resultsCount: 0 }] });
    const wa = appWebApp();
    render(<App webApp={wa} clock={CLOCK} />);
    await userEvent.click(await screen.findByRole('button', { name: t.tabs.groups }));
    await userEvent.click(await screen.findByText('IELTS B2'));
    await userEvent.click(await screen.findByText(t.groups.tests));
    await userEvent.click(await screen.findByText('Mock IELTS — Reading'));
    await screen.findByText(t.testImport.title);
    expect(screen.queryByText(s.title)).toBeNull();
  });
});
