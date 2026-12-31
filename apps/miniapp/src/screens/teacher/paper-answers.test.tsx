import type { PaperRosterItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaperAnswersView } from './paper-answers.js';

const m = t.onlineTeacher;
afterEach(cleanup);

const score = { rawMilli: '3000', maxMilli: '5000', scaled: null, grade: null, wrong: 0 };
const ROSTER: PaperRosterItem[] = [
  {
    studentId: 's1',
    fullName: 'Aliyev Bek',
    code: 1,
    status: 'submitted',
    answers: 'ab-d-',
    score: { ...score, percent: 60, correct: 3, blank: 2 },
  },
  {
    studentId: 's2',
    fullName: 'Karimova Zarina',
    code: 2,
    status: null,
    answers: null,
    score: null,
  },
  {
    studentId: 's3',
    fullName: 'Toshev Olim',
    code: 3,
    status: 'started',
    answers: '-----',
    score: null,
  },
  { studentId: 's4', fullName: 'Umarov Said', code: 4, status: null, answers: null, score: null },
];

describe('T-279/T-613 qogʻoz javoblari', () => {
  it('bir nechta oʻquvchi yoziladi va bitta tugmada saqlanadi; onlayn yechayotgan ochilmaydi', async () => {
    const wa = createFakeWebApp();
    const onSave = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <PaperAnswersView
          title="5-mavzu"
          questionCount={5}
          variants={4}
          roster={ROSTER}
          failed={new Map()}
          onSave={onSave}
        />
      </TelegramProvider>,
    );
    expect(screen.getByText('a b — d —')).toBeTruthy();
    expect(screen.getByText('3/5')).toBeTruthy();
    expect(screen.getByText(m.paperInProgress)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Toshev Olim/ })).toBeNull();
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));

    const write = (name: RegExp, value: string) => {
      fireEvent.click(screen.getByRole('button', { name }));
      fireEvent.change(screen.getByLabelText(m.keyLabel), { target: { value } });
    };
    write(/Karimova Zarina/, 'abcda');
    write(/Umarov Said/, 'bbbbb');
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({
        text: m.paperSaveN.replace('{n}', '2'),
        is_active: true,
      }),
    );
    act(() => wa.MainButton.click());
    expect(onSave.mock.calls[0]?.[0]).toEqual([
      { studentId: 's2', answers: 'abcda' },
      { studentId: 's4', answers: 'bbbbb' },
    ]);
  });
});
