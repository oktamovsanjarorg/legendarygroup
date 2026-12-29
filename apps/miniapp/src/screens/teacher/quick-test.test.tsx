import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuickTestView } from './quick-test.js';

afterEach(cleanup);

const STUDENTS = [
  { id: 's1', name: 'Ali Valiyev' },
  { id: 's2', name: 'Vali Aliyev' },
];

function setup() {
  const wa = createFakeWebApp();
  const onSave = vi.fn();
  render(
    <TelegramProvider webApp={wa}>
      <QuickTestView
        groupName="Matematika A1"
        date="2026-12-13"
        students={STUDENTS}
        saving={false}
        onSave={onSave}
      />
    </TelegramProvider>,
  );
  return { wa, onSave };
}

describe('T-312 tezkor test', () => {
  it('nom dars kunidan, maks. ball va ball kiritilmaguncha saqlab boʻlmaydi', async () => {
    const { wa } = setup();
    expect(screen.getByLabelText(t.testCreate.name)).toHaveProperty('value', 'Test 12.13');
    await waitFor(() => expect(wa.MainButton.params.text).toBe(t.quickTest.fillFirst));
    expect(wa.MainButton.params.is_active).toBe(false);
  });

  it('maks. ball + bitta ball → «Saqlash · 1 ta ball», bosilganda natija uzatiladi', async () => {
    const { wa, onSave } = setup();
    fireEvent.change(screen.getByLabelText(t.testCreate.maxScore), { target: { value: '30' } });
    const input = await screen.findByLabelText(t.testScores.input.replace('{name}', 'Ali Valiyev'));
    fireEvent.change(input, { target: { value: '25' } });
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash · 1 ta ball'));
    expect(wa.closingConfirmation).toBe(true);
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({
      title: 'Test 12.13',
      maxScore: 30,
      results: [{ studentId: 's1', score: 25 }],
    });
  });
});
