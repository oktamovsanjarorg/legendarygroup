import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { appWebApp, narrow } from './test-webapp.js';
import { stubApi } from './student-tests.test-util.js';
import { CLOCK } from './teacher-flow-helpers.test-util.js';

const m = t.onlineTest;

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('T-275 oʻquvchi onlayn testi: roʻyxat → boshlash → avtosaqlash → topshirish → natija', () => {
  it('toʻliq oqim', async () => {
    narrow();
    const calls = stubApi();
    const wa = appWebApp();
    wa.storage.set('lg_intro_student', '1');
    render(<App webApp={wa} clock={CLOCK} />);
    // 40/41-band: testlar — pastki menyudagi «Testlar» tabida.
    fireEvent.click(await screen.findByRole('button', { name: t.tabs.tests }));

    fireEvent.click(await screen.findByRole('button', { name: m.start }));
    await waitFor(() => expect(wa.MainButton.params.text).toBe(m.start));
    expect(screen.getByText(m.onceTimed)).toBeTruthy();
    act(() => wa.MainButton.click());

    fireEvent.click(await screen.findByRole('button', { name: '1. A' }));
    fireEvent.click(screen.getByRole('button', { name: '2. B' }));
    expect(screen.getByText('30:00')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: m.openFile }));
    await waitFor(() => expect(wa.links).toEqual(['https://s3.test/f1.pdf']));
    await waitFor(
      () => expect(calls.some((c) => c.path === '/tests/t1/attempt/answers')).toBe(true),
      { timeout: 3000 },
    );
    const save = calls.find((c) => c.path === '/tests/t1/attempt/answers');
    expect(save?.body).toEqual({ clientSeq: 1, answers: { '1': 'a', '2': 'b' } });
    expect(await screen.findByText(m.saved)).toBeTruthy();

    await waitFor(() => expect(wa.MainButton.params.text).toBe(m.submit));
    act(() => wa.MainButton.click());
    expect(screen.getByRole('dialog', { name: m.confirmTitle })).toBeTruthy();
    expect(screen.getByText(m.blankCount.replace('{n}', '1'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: m.submitAnyway }));
    expect(await screen.findByText('67%')).toBeTruthy();
    expect(screen.getByText(m.myAnswers)).toBeTruthy();
    expect(screen.getByLabelText('3. Javobsiz')).toBeTruthy();
    const submit = calls.find((c) => c.path === '/tests/t1/attempt/submit');
    expect(submit?.body).toEqual({ clientSeq: 2, answers: {} });
  });
});
