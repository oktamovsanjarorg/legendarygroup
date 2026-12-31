import { miniappMessages, NBSP } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NarrowList } from '../../desk/pane.js';
import { CARD, CHILD_TABS } from './mock.js';
import { PayView } from './pay.js';
import { PaymentsView } from './payments.js';
import { SubmissionView } from './submission.js';

afterEach(cleanup);
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
const noop = () => undefined;
const m = miniappMessages.pay;

const active = (wa: FakeWebApp, on: boolean) =>
  waitFor(() => expect(wa.MainButton.params.is_active).toBe(on));
const amount = () => screen.getByLabelText(m.amount) as HTMLInputElement;
const openComment = () => fireEvent.click(screen.getByRole('button', { name: /^Izoh yozish/ }));

describe('MG-06 Toʻlash (FR-PAY-3)', () => {
  const pay = (over: Partial<Parameters<typeof PayView>[0]> = {}) => (
    <PayView
      childTabs={CHILD_TABS}
      childId="c1"
      onChild={noop}
      debt={650_000n}
      card={CARD}
      file={{ kind: 'empty' }}
      onPickFile={noop}
      onSubmit={noop}
      {...over}
    />
  );

  it('summa qarz bilan toʻldiriladi; chek tanlanmaguncha «Yuborish» oʻchiq va sababi yozilgan', async () => {
    const wa = createFakeWebApp();
    const r = wrap(wa, pay());
    expect(amount().value).toBe(`650${NBSP}000`);
    await active(wa, false);
    expect(wa.MainButton.params.text).toBe(m.send);
    expect(screen.getByText(m.required)).toBeTruthy();
    expect(screen.getByText(m.waitReceipt)).toBeTruthy();
    r.rerender(
      <TelegramProvider webApp={wa}>
        {pay({ file: { kind: 'uploading', name: 'chek.jpg', percent: 40 } })}
      </TelegramProvider>,
    );
    await active(wa, false);
    r.rerender(
      <TelegramProvider webApp={wa}>
        {pay({ file: { kind: 'ready', name: 'chek.jpg' } })}
      </TelegramProvider>,
    );
    await active(wa, true);
    expect(screen.getByText(m.picked)).toBeTruthy();
    expect(screen.queryByText(m.waitReceipt)).toBeNull();
    // Tugma bitta: qobiq chizadi, sahifa ichida takrorlanmaydi.
    expect(screen.queryByRole('button', { name: m.send })).toBeNull();
  });

  it('T-544: qarz keyin yuklansa yoki farzand almashsa — summa shu farzand qarzi, yozilgan izoh qoladi', () => {
    const wa = createFakeWebApp();
    const onChild = vi.fn();
    const view = (childId: string, debt: bigint) => (
      <TelegramProvider webApp={wa}>{pay({ childId, debt, onChild })}</TelegramProvider>
    );
    const r = render(view('c1', 0n));
    expect(amount().value).toBe('');
    expect(screen.getByText(m.noAmount)).toBeTruthy();
    r.rerender(view('c1', 650_000n));
    expect(amount().value).toBe(`650${NBSP}000`);
    fireEvent.change(amount(), { target: { value: '100000' } });
    openComment();
    fireEvent.change(screen.getByRole('textbox', { name: m.comment }), {
      target: { value: 'yanvar' },
    });
    fireEvent.click(screen.getByRole('button', { name: m.commentDone }));
    fireEvent.click(screen.getByRole('tab', { name: 'Sardor' }));
    expect(onChild).toHaveBeenCalledWith('c2');
    r.rerender(view('c2', 400_000n));
    expect(amount().value).toBe(`400${NBSP}000`);
    expect(screen.getByRole('button', { name: /^Izoh yozish/ }).textContent).toContain('yanvar');
  });

  it('oldindan toʻlagan (qarzi manfiy) — summa boʻsh, summasiz yuborilmaydi', async () => {
    const wa = createFakeWebApp();
    wrap(wa, pay({ debt: -150_000n, file: { kind: 'ready', name: 'a.pdf' } }));
    expect(amount().value).toBe('');
    await active(wa, false);
  });

  it('chek tayyor → summani oʻzgartirib, izohsiz yuborish: bigint va farzand uzatiladi', async () => {
    const onSubmit = vi.fn();
    const wa = createFakeWebApp();
    wrap(wa, pay({ file: { kind: 'ready', name: 'chek.jpg' }, onSubmit }));
    fireEvent.change(amount(), { target: { value: '1300000' } });
    await active(wa, true);
    act(() => wa.MainButton.click());
    expect(onSubmit).toHaveBeenCalledWith({ childId: 'c1', amount: 1_300_000n, comment: '' });
  });

  it('yuborilyapti — ikkinchi marta bosilmaydi; yuborilmadi — sababi tugma tepasida', async () => {
    const file = { kind: 'ready' as const, name: 'chek.jpg' };
    const busy = createFakeWebApp();
    const onSubmit = vi.fn();
    wrap(busy, pay({ file, sending: true, onSubmit }));
    await active(busy, false);
    expect(busy.MainButton.params.text).toBe(m.sending);
    cleanup();
    const failed = createFakeWebApp();
    wrap(failed, pay({ file, error: 'Internet yoʻq' }));
    expect(screen.getByRole('alert').textContent).toBe('Internet yoʻq');
    await active(failed, true);
  });

  it('karta raqami 4 talab boʻlinadi, nusxa — boʻshliqsiz', () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    wrap(createFakeWebApp(), pay({ card: { number: '8600123456789012', holder: 'X' } }));
    fireEvent.click(screen.getByText('8600 1234 5678 9012'));
    expect(writeText).toHaveBeenCalledWith('8600123456789012');
    vi.unstubAllGlobals();
  });
});

describe('MG-07 MainButton', () => {
  it('«Qayta yuborish» faqat rad etilgan chekda (BR-13)', async () => {
    const wa = createFakeWebApp();
    const s = { childName: 'A', amount: 1n, sentAt: new Date(0) };
    const r = wrap(
      wa,
      <SubmissionView
        s={{ ...s, status: { kind: 'pending_review' } }}
        onResend={noop}
        onReceipt={noop}
        onWrite={noop}
      />,
    );
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBe(false));
    r.rerender(
      <TelegramProvider webApp={wa}>
        <SubmissionView
          s={{ ...s, status: { kind: 'rejected', reason: 'x' } }}
          onResend={noop}
          onReceipt={noop}
          onWrite={noop}
        />
      </TelegramProvider>,
    );
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBe(true));
  });
});

it('MG-05 (T-544): cheki yoʻq qator (storno) — raqamsiz «Chek» yoʻq va ochilmaydi', () => {
  const onReceipt = vi.fn();
  const row = { date: new Date('2026-12-26T10:00:00+05:00'), method: 'transfer' as const };
  // Telefon koʻrinishi (test muhiti oynasi keng).
  render(
    <NarrowList.Provider value>
      <PaymentsView
        childName="Sardor"
        debt={0n}
        invoices={[]}
        payments={[
          { ...row, id: 'p1', amount: 800_000n, receiptNo: 'LG-1' },
          { ...row, id: 'p2', amount: -800_000n, receiptNo: '' },
        ]}
        now={new Date('2026-12-26T10:00:00+05:00')}
        onPay={noop}
        onReceipt={onReceipt}
      />
    </NarrowList.Provider>,
  );
  expect(screen.getAllByText(/^Chek/).map((e) => e.textContent)).toEqual(['Chek LG-1']);
  fireEvent.click(screen.getByText(/−800/));
  expect(onReceipt).not.toHaveBeenCalled();
});
