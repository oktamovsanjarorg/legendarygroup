import type { ChatSendRequest } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useDraft } from './use-draft.js';

const wrapper = ({ children }: { children: ReactNode }) => (
  <TelegramProvider webApp={createFakeWebApp()}>{children}</TelegramProvider>
);
const pdf = (name = 'a.pdf', type = 'application/pdf') => new File(['x'], name, { type });

describe('Yozish joyi (T-562)', () => {
  it('uzilib qayta yuborilsa — oʻsha kalit; matn oʻzgarsa — yangi kalit', async () => {
    const deliver = vi.fn((_: ChatSendRequest) => Promise.reject(new Error('net')));
    const { result } = renderHook(() => useDraft('u1', deliver, vi.fn()), { wrapper });
    act(() => result.current.change('Salom'));
    await act(() => result.current.send());
    await act(() => result.current.send());
    act(() => result.current.change('Salom!'));
    await act(() => result.current.send());
    const keys = deliver.mock.calls.map(([m]) => m.key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[1]);
    expect(result.current.text).toBe('Salom!');
    expect(result.current.note).not.toBeNull();
  });

  it('chatdan chiqib qaytsa yozilgani turadi; yuborilgach boʻshaydi', async () => {
    const deliver = vi.fn(() => Promise.resolve());
    const first = renderHook(() => useDraft('u2', deliver, vi.fn()), { wrapper });
    act(() => first.result.current.change('Chala'));
    first.unmount();
    const { result } = renderHook(() => useDraft('u2', deliver, vi.fn()), { wrapper });
    expect(result.current.text).toBe('Chala');
    await act(() => result.current.send());
    expect(result.current.text).toBe('');
  });

  it('fayl bir marta yuklanadi, xatodan keyin faqat xabar qayta ketadi; boshqa tur rad etiladi', async () => {
    const deliver = vi
      .fn((_: ChatSendRequest) => Promise.resolve())
      .mockRejectedValueOnce(new Error('net'));
    const upload = vi.fn(() => Promise.resolve('f1'));
    const { result } = renderHook(() => useDraft('u3', deliver, upload), { wrapper });
    act(() => result.current.attach(pdf('a.exe', 'application/x-msdownload')));
    expect(result.current.file).toBeNull();
    expect(result.current.note).toBe(t.chat.thread.badFile);
    act(() => result.current.attach(pdf()));
    await act(() => result.current.send());
    expect(result.current.file?.failed).toBe(true);
    await act(() => result.current.send());
    expect(upload).toHaveBeenCalledTimes(1);
    expect(deliver).toHaveBeenLastCalledWith(
      expect.objectContaining({ fileId: 'f1', fileName: 'a.pdf', text: '' }),
    );
    expect(result.current.file).toBeNull();
  });
});
