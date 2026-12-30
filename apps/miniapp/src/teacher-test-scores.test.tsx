import { appWebApp } from './test-webapp.js';
import { miniappMessages as t } from '@lg/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { parseScore, scoreChanges } from './screens/teacher/test-scores.js';
import { baseTest, CLOCK, openGroupTests, setupApi } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const s = t.testScores;

async function openTest() {
  const wa = appWebApp();
  render(<App webApp={wa} clock={CLOCK} />);
  await openGroupTests();
  await userEvent.click(await screen.findByText('Mock IELTS — Reading'));
  await screen.findByText(t.testImport.open);
  return wa;
}

describe('T-311 ballarni qoʻlda kiritish (FR-GRD-3)', () => {
  it('parseScore/scoreChanges: boʻsh — oʻzgarish yoʻq, 0..max — toʻgʻri, boshqasi — xato (BR-41: kasr ham)', () => {
    expect(parseScore('', 40)).toBeNull();
    expect(parseScore(' 0 ', 40)).toBe(0);
    expect(parseScore('40', 40)).toBe(40);
    expect(parseScore('41', 40)).toBe('invalid');
    expect(parseScore('3.5', 40)).toBe(3.5);
    expect(parseScore('39,75', 40)).toBe(39.75);
    expect(parseScore('40,1', 40)).toBe('invalid');
    expect(parseScore('3,', 40)).toBe('invalid');
    expect(parseScore('1e1', 40)).toBe('invalid');
    expect(parseScore('-1', 40)).toBe('invalid');
    const r = scoreChanges({ a: '30,5', b: '25,5', c: '', d: 'x' }, { a: 30.5, b: 20 }, 40);
    expect(r.items).toEqual([{ studentId: 'b', score: 25.5 }]);
    expect([...r.invalid]).toEqual(['d']);
  });

  it('ism, titul kodi, ball → «Saqlash · 1 ta ball» → POST /tests/:id/results → yuborish soʻraladi', async () => {
    const calls = setupApi({ tests: [{ ...baseTest(), resultsCount: 0 }] });
    const wa = await openTest();
    expect(screen.getByText(s.code.replace('{n}', '104'))).toBeTruthy();
    expect(screen.getByText('IELTS B2 · eng koʻpi 40 ball')).toBeTruthy();

    const input = screen.getByLabelText(s.input.replace('{name}', 'Hasan Valiyev'));
    fireEvent.change(input, { target: { value: '41' } });
    await waitFor(() => expect(wa.MainButton.params.text).toBe(s.fixFirst));
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(s.range.replace('{max}', '40'))).toBeTruthy();

    fireEvent.change(input, { target: { value: '37' } });
    await waitFor(() => expect(wa.MainButton.params.text).toBe(s.save.replace('{n}', '1')));
    act(() => wa.MainButton.click());

    const sheet = await screen.findByRole('dialog');
    // Kelmagan oʻquvchi «balli yozilmagan»ga qoʻshilmaydi.
    expect(sheet.textContent).not.toContain('yozilmagan');
    const post = calls.find((c) => c.method === 'POST' && c.path === '/tests/t-new/results');
    expect(post?.body).toMatchObject({
      results: [{ studentId: 's1', score: 37, sectionScores: [] }],
    });
    // «Keyinroq»: ball katakda qoladi, yuborish pastki tugmada kutadi.
    await userEvent.click(within(sheet).getByRole('button', { name: s.sendLater }));
    await waitFor(() => expect(wa.MainButton.params.text).toBe(s.send));
    expect((input as HTMLInputElement).value).toBe('37');
    expect(calls.some((c) => c.path.endsWith('/publish'))).toBe(false);
  });

  it('kelmagan oʻquvchida «Kelmagan», bosilsa katak ochiladi; umumiy raqam titul kodi deb atalmaydi', async () => {
    setupApi({ tests: [{ ...baseTest(), resultsCount: 0 }] });
    await openTest();
    expect(screen.getByText(s.number.replace('{n}', '10042'))).toBeTruthy();
    const label = s.input.replace('{name}', 'Vali Karimov');
    expect(screen.queryByLabelText(label)).toBeNull();
    await userEvent.click(
      screen.getByRole('button', { name: s.absentOpen.replace('{name}', 'Vali Karimov') }),
    );
    expect(document.activeElement).toBe(screen.getByLabelText(label));
  });

  it('T-573: kompyuterda Enter — keyingi oʻquvchining katagiga', async () => {
    setupApi({ tests: [{ ...baseTest(), resultsCount: 0 }] });
    await openTest();
    const cell = (name: string) => screen.getByLabelText(s.input.replace('{name}', name));
    await userEvent.click(
      screen.getByRole('button', { name: s.absentOpen.replace('{name}', 'Vali Karimov') }),
    );
    await userEvent.type(cell('Hasan Valiyev'), '37{Enter}');
    expect(document.activeElement).toBe(cell('Vali Karimov'));
  });

  it('yordamchi ustoz ham ball kiritadi (T-535)', async () => {
    setupApi({ isAssistant: true, tests: [{ ...baseTest(), resultsCount: 0 }] });
    await openTest();
    expect(screen.getByLabelText(s.input.replace('{name}', 'Hasan Valiyev'))).toBeTruthy();
  });
});
