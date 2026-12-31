import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnnounceView } from './announce.js';

afterEach(cleanup);
const B2 = { groups: [{ id: 'g1', name: 'B2' }], groupId: 'g1', onGroup: () => undefined };
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);

describe("MT-10 E'lon (11-ux §4.5)", () => {
  it('matn → tasdiqlash oynasi → yuborish; tugmada necha kishi', async () => {
    const wa = createFakeWebApp();
    const onSend = vi.fn();
    wrap(wa, <AnnounceView {...B2} recipients={20} onAttach={vi.fn()} onSend={onSend} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Ertaga dars 16:00 da.' } });
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    expect(wa.MainButton.params.text).toBe(t.announce.sendTo.replace('{n}', '20'));
    act(() => wa.MainButton.click());
    expect(onSend).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: t.announce.confirm }));
    expect(onSend).toHaveBeenCalledWith('Ertaga dars 16:00 da.');
  });

  it('matn boʻsh — yuborib boʻlmaydi', async () => {
    const wa = createFakeWebApp();
    wrap(wa, <AnnounceView {...B2} recipients={20} onAttach={vi.fn()} onSend={vi.fn()} />);
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
  });
});
