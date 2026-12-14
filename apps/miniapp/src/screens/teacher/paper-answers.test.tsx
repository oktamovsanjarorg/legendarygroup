import type { PaperRosterItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextPending } from '../../data/teacher-paper.js';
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

describe('T-279 qogʻoz javoblari', () => {
  it('keyingi kiritilmagan oʻquvchi — roʻyxat tartibida, aylanib', () => {
    expect(nextPending(ROSTER, 's2')).toBe('s4');
    expect(nextPending(ROSTER, 's4')).toBe('s2');
    expect(nextPending(ROSTER.slice(0, 1), 's1')).toBeNull();
  });

  it('tanlangan oʻquvchi qatori saqlanadi; onlayn yechayotganda tugma oʻchiq', async () => {
    const wa = createFakeWebApp();
    const onSave = vi.fn();
    const ui = (selectedId: string) => (
      <TelegramProvider webApp={wa}>
        <PaperAnswersView
          title="5-mavzu"
          questionCount={5}
          variants={4}
          roster={ROSTER}
          selectedId={selectedId}
          errors={[]}
          onSelect={() => undefined}
          onSave={onSave}
        />
      </TelegramProvider>
    );
    const { rerender } = render(ui('s2'));
    expect(
      screen.getByText(m.paperEntered.replace('{done}', '1').replace('{total}', '4'), {
        exact: false,
      }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        `#1 · ${m.paperScore.replace('{correct}', '3').replace('{total}', '5').replace('{percent}', '60')}`,
      ),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText(m.keyLabel), { target: { value: 'abcda' } });
    await waitFor(() =>
      expect(wa.MainButton.params).toMatchObject({ text: m.paperSave, is_active: true }),
    );
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith('s2', 'abcda');

    rerender(ui('s3'));
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
    expect(screen.getAllByText(m.paperInProgress, { exact: false }).length).toBeGreaterThan(0);
  });
});
