import { NBSP } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuardianHomeView } from './home.js';
import { CARD, CHILD_TABS, CHILDREN } from './mock.js';
import { PayView } from './pay.js';
import { PaymentsView } from './payments.js';
import { SubmissionView } from './submission.js';

afterEach(cleanup);
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
const noop = () => undefined;

describe('MG-06 Toʻlov qilish (FR-PAY-3)', () => {
  it("summa qarz bilan to'ldiriladi; chek tayyor bo'lmaguncha Yuborish yopiq", async () => {
    const wa = createFakeWebApp();
    wrap(
      wa,
      <PayView
        childTabs={CHILD_TABS}
        childId="c1"
        onChild={noop}
        debt={650_000n}
        card={CARD}
        file={{ kind: 'empty' }}
        onPickFile={noop}
        onSubmit={vi.fn()}
      />,
    );
    expect((screen.getByLabelText('Summa') as HTMLInputElement).value).toBe(`650${NBSP}000`);
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
  });

  it('T-544: qarz keyin yuklansa yoki farzand almashsa — summa shu farzand qarzi, yozilgan izoh qoladi', async () => {
    const wa = createFakeWebApp();
    const onChild = vi.fn();
    const view = (childId: string, debt: bigint) => (
      <TelegramProvider webApp={wa}>
        <PayView
          childTabs={CHILD_TABS}
          childId={childId}
          onChild={onChild}
          debt={debt}
          card={CARD}
          file={{ kind: 'empty' }}
          onPickFile={noop}
          onSubmit={noop}
        />
      </TelegramProvider>
    );
    const amount = () => (screen.getByLabelText('Summa') as HTMLInputElement).value;
    const r = render(view('c1', 0n));
    expect(amount()).toBe('');
    r.rerender(view('c1', 650_000n));
    expect(amount()).toBe(`650${NBSP}000`);
    fireEvent.change(screen.getByLabelText('Summa'), { target: { value: '100000' } });
    fireEvent.change(screen.getByLabelText('Izoh (ixtiyoriy)'), { target: { value: 'yanvar' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Sardor' }));
    expect(onChild).toHaveBeenCalledWith('c2');
    r.rerender(view('c2', 400_000n));
    expect(amount()).toBe(`400${NBSP}000`);
    expect((screen.getByLabelText('Izoh (ixtiyoriy)') as HTMLTextAreaElement).value).toBe('yanvar');
  });

  it('chek tayyor → summani oʻzgartirib yuborish: bigint va farzand uzatiladi', async () => {
    const wa = createFakeWebApp();
    const onSubmit = vi.fn();
    wrap(
      wa,
      <PayView
        childTabs={CHILD_TABS}
        childId="c1"
        onChild={noop}
        debt={650_000n}
        card={CARD}
        file={{ kind: 'ready', name: 'chek.jpg' }}
        onPickFile={noop}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(screen.getByLabelText('Summa'), { target: { value: '1300000' } });
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(true));
    act(() => wa.MainButton.click());
    expect(onSubmit).toHaveBeenCalledWith({ childId: 'c1', amount: 1_300_000n, comment: '' });
  });
});

describe('MG-01 / MG-07 MainButton', () => {
  it("qarz bo'lsa — «To'lash», avansda — yo'q", async () => {
    const wa = createFakeWebApp();
    const r = wrap(
      wa,
      <GuardianHomeView items={CHILDREN} selected="c1" onSelect={noop} onPay={noop} />,
    );
    // Tab ildizi (Q-113): MainButton emas — kontentdagi tugma, pastki menyu siljimaydi.
    expect(screen.getByRole('button', { name: 'Toʻlash' })).toBeTruthy();
    expect(wa.MainButton.params.is_visible).toBeFalsy();
    r.rerender(
      <TelegramProvider webApp={wa}>
        <GuardianHomeView items={CHILDREN} selected="c2" onSelect={noop} onPay={noop} />
      </TelegramProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Toʻlash' })).toBeNull();
  });

  it('T-227: «Oxirgi natija» → Natijalar; natija boʻlmasa blok yoʻq', () => {
    const onResults = vi.fn();
    const last = { title: 'Unit 5', date: new Date(0), value: '76%' };
    const view = (p: { last?: typeof last }) => (
      <GuardianHomeView
        items={CHILDREN}
        selected="c1"
        onSelect={noop}
        onPay={noop}
        onResults={onResults}
        {...p}
      />
    );
    const wa = createFakeWebApp();
    const r = wrap(wa, view({ last }));
    fireEvent.click(screen.getByRole('button', { name: /Unit 5/ }));
    expect(onResults).toHaveBeenCalledOnce();
    r.rerender(<TelegramProvider webApp={wa}>{view({})}</TelegramProvider>);
    expect(screen.queryByText('Oxirgi natija')).toBeNull();
  });

  it('«Qayta yuborish» faqat rad etilgan chekda (BR-13)', async () => {
    const wa = createFakeWebApp();
    const s = { childName: 'A', amount: 1n, sentAt: new Date(0) };
    const r = wrap(
      wa,
      <SubmissionView
        s={{ ...s, status: { kind: 'pending_review' } }}
        onResend={noop}
        onReceipt={noop}
      />,
    );
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBe(false));
    r.rerender(
      <TelegramProvider webApp={wa}>
        <SubmissionView
          s={{ ...s, status: { kind: 'rejected', reason: 'x' } }}
          onResend={noop}
          onReceipt={noop}
        />
      </TelegramProvider>,
    );
    await waitFor(() => expect(wa.MainButton.params.is_visible).toBe(true));
  });
});

it('MG-05 (T-544): cheki yoʻq qator (storno) — raqamsiz «Chek» yoʻq va ochilmaydi', () => {
  const onReceipt = vi.fn();
  const row = { date: new Date('2026-12-26T10:00:00+05:00'), method: 'transfer' as const };
  render(
    <PaymentsView
      childName="Sardor"
      debt={0n}
      invoices={[]}
      payments={[
        { ...row, id: 'p1', amount: 800_000n, receiptNo: 'LG-1' },
        { ...row, id: 'p2', amount: -800_000n, receiptNo: '' },
      ]}
      onPay={noop}
      onReceipt={onReceipt}
    />,
  );
  expect(screen.getAllByText(/^Chek/).map((e) => e.textContent)).toEqual(['Chek LG-1']);
  fireEvent.click(screen.getByText(/−800/));
  expect(onReceipt).not.toHaveBeenCalled();
});
