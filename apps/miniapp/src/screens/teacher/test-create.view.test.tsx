import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestCreateView } from './test-create.js';

afterEach(cleanup);

const label = (s: string, n: number) => s.replace('{n}', String(n));

describe('T-302: MT-07a boʻlimli test yaratish', () => {
  it('boʻlim qoʻshiladi, maks. ball yigʻindidan, MainButton boʻlimlar bilan yuboradi', async () => {
    const wa = createFakeWebApp();
    const onSubmit = vi.fn();
    render(
      <TelegramProvider webApp={wa}>
        <TestCreateView groupName="G" defaultDate="2026-11-16" onSubmit={onSubmit} />
      </TelegramProvider>,
    );
    fireEvent.change(screen.getByLabelText(t.testCreate.name), { target: { value: 'Mock' } });
    for (const n of [1, 2]) {
      fireEvent.click(screen.getByText(t.testCreate.addSection));
      fireEvent.change(screen.getByLabelText(label(t.testCreate.sectionName, n)), {
        target: { value: n === 1 ? 'Reading' : 'Listening' },
      });
      fireEvent.change(screen.getByLabelText(label(t.testCreate.sectionMax, n)), {
        target: { value: n === 1 ? '40' : '30' },
      });
    }
    expect((screen.getByLabelText(t.testCreate.maxScore) as HTMLInputElement).value).toBe('70');
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Mock',
      date: '2026-11-16',
      maxScore: 70,
      sections: [
        { name: 'Reading', maxScore: 40 },
        { name: 'Listening', maxScore: 30 },
      ],
    });
  });

  it('takror nom — xato, MainButton nofaol; olib tashlansa tuzaladi', async () => {
    const wa = createFakeWebApp();
    render(
      <TelegramProvider webApp={wa}>
        <TestCreateView
          groupName="G"
          defaultDate="2026-11-16"
          onSubmit={vi.fn()}
          initialSections={[
            { key: 1, name: 'Reading', max: '40' },
            { key: 2, name: 'reading', max: '10' },
          ]}
        />
      </TelegramProvider>,
    );
    fireEvent.change(screen.getByLabelText(t.testCreate.name), { target: { value: 'Mock' } });
    expect(screen.getAllByText(t.testCreate.sectionNameError)).toHaveLength(1);
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
    fireEvent.click(screen.getAllByLabelText(t.testCreate.removeSection)[1]!);
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
  });
});
