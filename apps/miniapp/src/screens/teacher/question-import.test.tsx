import type { QuestionImportPreview } from '@lg/contracts';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type QuestionImportProps, QuestionImportView } from './question-import.js';

afterEach(cleanup);

const show = (props: QuestionImportProps) =>
  render(
    <TelegramProvider webApp={createFakeWebApp()}>
      <QuestionImportView {...props} />
    </TelegramProvider>,
  );

const preview: QuestionImportPreview = {
  questions: [{ text: '2+2?', options: ['3', '4'], correct: 'b', pointsMilli: 1500 }],
  errors: [{ line: 4, message: 'Savol matni boʻsh.' }],
  sectionsOk: true,
  totalPointsMilli: '1500',
};
const base: QuestionImportProps = {
  groupName: 'MATH-01',
  title: 'Test 1',
  onTitle: () => {},
  fileName: null,
  loading: false,
  preview: null,
  saving: false,
  onFile: () => {},
  onSendTemplate: () => {},
  onSave: () => {},
};

describe('F-07 test yuklash ekrani', () => {
  it('oldindan koʻrish: savollar, toʻgʻri variant belgisi, xato qator raqami bilan', () => {
    show({ ...base, fileName: 'test.xlsx', preview });
    expect(screen.getByText(/1 ta savol topildi · jami 1,5 ball/u)).toBeTruthy();
    expect(screen.getByText(/B\) 4 ✓/u)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('4-qator');
    expect(screen.getByRole('alert').textContent).toContain('Savol matni boʻsh.');
  });

  it('shablonni botga yuborish tugmasi', async () => {
    const onSendTemplate = vi.fn();
    show({ ...base, onSendTemplate });
    await userEvent.click(screen.getByRole('button', { name: /shablon/iu }));
    expect(onSendTemplate).toHaveBeenCalled();
  });
});
