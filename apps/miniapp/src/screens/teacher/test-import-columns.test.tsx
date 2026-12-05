import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportColumnsView } from './test-import-columns.js';

afterEach(cleanup);

function renderWithTelegram(ui: ReactNode) {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
}

const HEADERS = ['Natija', 'Sinf', 'Talaba', 'Grammar'];

describe('MT-08a ustunlarni moslashtirish (FR-GRD-4)', () => {
  it('tanlangan ustunlar MainButton bilan qoʻllanadi', async () => {
    const onApply = vi.fn();
    const tg = renderWithTelegram(
      <ImportColumnsView
        headers={HEADERS}
        sections={[{ name: 'Grammar', maxScore: 20 }]}
        value={{ code: 1, name: 2, score: 3, sections: { Grammar: 4 } }}
        onApply={onApply}
        onCancel={() => undefined}
      />,
    );
    fireEvent.change(screen.getByLabelText(t.testImport.fields.studentId), {
      target: { value: '' },
    });
    fireEvent.change(screen.getByLabelText(t.testImport.fields.student), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText(t.testImport.fields.score), { target: { value: '1' } });
    await waitFor(() => expect(tg.MainButton.params.is_active).toBe(true));
    act(() => tg.MainButton.click());
    expect(onApply).toHaveBeenCalledWith({
      code: null,
      name: 3,
      score: 1,
      sections: { Grammar: 4 },
    });
  });

  it('kod ham, ism ham yoʻq — xato va tugma nofaol', async () => {
    const onApply = vi.fn();
    const tg = renderWithTelegram(
      <ImportColumnsView
        headers={HEADERS}
        sections={[]}
        value={{ code: null, name: 2, score: 1, sections: {} }}
        onApply={onApply}
        onCancel={() => undefined}
      />,
    );
    fireEvent.change(screen.getByLabelText(t.testImport.fields.student), { target: { value: '' } });
    expect(screen.getByRole('alert').textContent).toBe(t.testImport.columnsNeedStudent);
    await waitFor(() => expect(tg.MainButton.params.is_active).toBe(false));
    act(() => tg.MainButton.click());
    expect(onApply).not.toHaveBeenCalled();
  });
});
