import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnnounceView } from './announce.js';

afterEach(cleanup);
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);

describe("MT-10 E'lon (11-ux §4.5)", () => {
  it("qoralama tiklanadi → oldindan ko'rish → tasdiqlash oynasi → yuborish", async () => {
    const wa = createFakeWebApp();
    const onSend = vi.fn();
    wrap(
      wa,
      <AnnounceView
        groupName="B2"
        recipients={20}
        draft="Ertaga dars 16:00 da."
        onAttach={vi.fn()}
        onSend={onSend}
      />,
    );
    expect(screen.getByText(t.announce.preview)).toBeTruthy();
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.announce.confirm }));
    expect(onSend).toHaveBeenCalledWith('Ertaga dars 16:00 da.');
  });

  it('matn boʻsh — yuborib boʻlmaydi', async () => {
    const wa = createFakeWebApp();
    wrap(wa, <AnnounceView groupName="B2" recipients={20} onAttach={vi.fn()} onSend={vi.fn()} />);
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
  });
});
