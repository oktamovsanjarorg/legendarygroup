import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  discountCall,
  monthEnd,
  parsePercent,
  refundCall,
  reverseCall,
} from '../../data/staff-payments.js';
import { DiscountFormView } from './discount-form.js';
import { narrow } from '../../test-webapp.js';
import { DiscountsView } from './discounts.js';
import { PaymentDetailView, ReverseView } from './payment-detail.js';
import { PaymentsView } from './payments.js';
import { invoiceDue } from '../../data/invoice-lines.js';
import { InvoiceView, WaiveView } from './invoice.js';
import { RefundView } from './refund.js';
import { StudentFinanceView } from './student-finance.js';
import {
  cancelledItems,
  finance,
  invoice,
  paidItems,
  paymentView,
  unpaidItems,
} from './student-mock.js';

afterEach(cleanup);
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const noop = () => undefined;
const c = t.staffPayments;
const base = {
  period: '2026-11',
  current: '2026-11',
  method: null,
  tab: 'paid' as const,
  counts: { paid: 2, unpaid: 2, cancelled: 1 },
  total: 1_000_000n,
  items: [],
  unpaid: [],
  unpaidTotal: 900_000n,
  hasMore: false,
  loadingMore: false,
  today: '2026-11-24',
  onStep: noop,
  onMethod: noop,
  onTab: noop,
  onOpen: noop,
  onMore: noop,
};

describe('MS-24 Toʻlovlar (T-153)', () => {
  it('soʻrov: huquq bor — bevosita, yoʻq — Directorga; qaytarish kaliti bilan', () => {
    expect(reverseCall('p1', 'xato', true)).toEqual({
      path: '/billing/payments/p1/reverse',
      body: { reason: 'xato' },
    });
    expect(reverseCall('p1', 'xato', false)).toMatchObject({
      path: '/approvals',
      body: { type: 'reversal', payload: { paymentId: 'p1' } },
    });
    const refund = { studentId: 's1', amount: '10', method: 'cash', reason: 'ortiqcha' } as const;
    expect(refundCall(refund, true, 'k1')).toMatchObject({ idempotencyKey: 'k1', body: refund });
    expect(refundCall(refund, false, 'k1')).toMatchObject({
      path: '/approvals',
      idempotencyKey: 'k1',
    });
    expect(monthEnd('2026-02')).toBe('2026-02-28');
  });

  it('roʻyxat: toʻlaganlar; usul filtri; davomi; almashtirgichda sonlar', () => {
    const fns = { onMethod: vi.fn(), onOpen: vi.fn(), onMore: vi.fn(), onTab: vi.fn() };
    wrap(<PaymentsView {...base} items={paidItems} hasMore {...fns} />);
    expect(screen.getAllByText(/ uchun/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Valiyeva Lola/)).toBeNull();
    expect(button(t.studentMoney.unpaidTab.replace('{n}', '2'))).toBeTruthy();
    fireEvent.click(button(t.studentMoney.cancelledTab.replace('{n}', '1')));
    expect(fns.onTab).toHaveBeenCalledWith('cancelled');
    fireEvent.click(button(t.staffPay.methods.card));
    expect(fns.onMethod).toHaveBeenCalledWith('card');
    fireEvent.click(button(/Karimov Aziz/));
    expect(fns.onOpen).toHaveBeenCalledWith('p1');
    fireEvent.click(button(c.more));
    expect(fns.onMore).toHaveBeenCalledOnce();
  });

  it('toʻlamaganlar: ism, guruh, qolgan summa; qatordan toʻlov oynasiga', () => {
    const onPay = vi.fn();
    wrap(<PaymentsView {...base} tab="unpaid" unpaid={unpaidItems} onPay={onPay} />);
    expect(screen.getByText(/IELTS-1/)).toBeTruthy();
    fireEvent.click(button(/Gʻaniyev Sardor/));
    expect(onPay).toHaveBeenCalledWith({
      id: 's2',
      name: unpaidItems.find((x) => x.studentId === 's2')?.student,
    });
  });

  it('toʻlamaganlar: ruxsat yoʻq — qator bosilmaydi; boʻsh holat bir gap', () => {
    wrap(<PaymentsView {...base} tab="unpaid" unpaid={unpaidItems} />);
    expect(screen.queryByRole('button', { name: /Gʻaniyev Sardor/ })).toBeNull();
    cleanup();
    wrap(<PaymentsView {...base} tab="unpaid" unpaid={[]} />);
    expect(screen.getByText(c.emptyUnpaid)).toBeTruthy();
  });

  it('bekor qilinganlar: kim, qachon, summa, sabab; boʻsh holat', () => {
    wrap(<PaymentsView {...base} tab="cancelled" items={cancelledItems} />);
    expect(screen.getByText(/Valiyeva Lola/)).toBeTruthy();
    expect(screen.getByText(/Adashib kiritilgan/)).toBeTruthy();
    expect(screen.getByText(/Bekor qilindi: /)).toBeTruthy();
    cleanup();
    wrap(<PaymentsView {...base} tab="cancelled" items={[]} />);
    expect(screen.getByText(c.emptyCancelled)).toBeTruthy();
  });

  it('tafsilot: ruxsat boʻlsa bekor qilish; bekor qilingani — sababi', () => {
    const props = { today: '2026-11-24', onStudent: noop, onReceipt: noop };
    wrap(<PaymentDetailView v={paymentView} {...props} onReverse={noop} />);
    expect(button(new RegExp(c.reverse))).toBeTruthy();
    cleanup();
    const reversed = { reason: 'Adashib kiritilgan', at: '2026-11-21T10:00:00Z' };
    wrap(<PaymentDetailView v={{ ...paymentView, reversed }} {...props} />);
    expect(screen.queryByText(c.reverse)).toBeNull();
    expect(screen.getByText(/Adashib kiritilgan/)).toBeTruthy();
  });

  it('T-527: storno tugmasi — «Toʻlovni bekor qilish», «orqaga»ga oʻxshamaydi', () => {
    const v = { ...paymentView, canReverseNow: true };
    const wa = wrap(<ReverseView v={v} saving={false} onSave={vi.fn()} />);
    expect(wa.MainButton.params.text).toBe('Bekor qilish');
  });

  it('BR-16: kechagi toʻlov — «Soʻrov yuborish», sabab shart', () => {
    const onSave = vi.fn();
    const wa = wrap(<ReverseView v={paymentView} saving={false} onSave={onSave} />);
    expect(wa.MainButton.params).toMatchObject({ text: c.sendRequest, is_active: false });
    type(c.reason, 'Xato summa');
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith('Xato summa');
  });
});

describe('Oʻquvchi hisobi (T-153, BR-8, BR-17)', () => {
  it('avans bor — qaytarish; hisob va toʻlov ochiladi', () => {
    const fns = { onInvoice: vi.fn(), onPayment: vi.fn(), onRefund: vi.fn() };
    wrap(<StudentFinanceView f={finance} {...fns} />);
    fireEvent.click(button(t.staffFinance.refund));
    fireEvent.click(button(/noyabr/i));
    fireEvent.click(button(/LG-2026-000100/));
    expect(fns.onRefund).toHaveBeenCalledOnce();
    expect(fns.onInvoice).toHaveBeenCalledWith('i1');
    expect(fns.onPayment).toHaveBeenCalledWith('p1');
    cleanup();
    const noAdvance = { ...finance, summary: { ...finance.summary, totalAdvance: '0' } };
    wrap(<StudentFinanceView f={noAdvance} {...fns} />);
    expect(screen.queryByText(t.staffFinance.refund)).toBeNull();
    expect(screen.getByText(t.staffFinance.settled)).toBeTruthy();
  });

  it('BR-8: faqat summasi bor va toʻlanmagan jarima kechiladi', () => {
    const onWaive = vi.fn();
    const props = { student: 'A', today: '2026-11-24', invoice };
    wrap(<InvoiceView {...props} onWaive={onWaive} />);
    fireEvent.click(button(new RegExp(t.studentMoney.waiveTitle)));
    expect(onWaive).toHaveBeenCalledWith('l2');
    cleanup();
    wrap(<InvoiceView {...props} />);
    expect(screen.queryByText(t.studentMoney.waiveTitle)).toBeNull();
    cleanup();
    const paid = { ...invoice, lines: invoice.lines.map((l) => ({ ...l, paid: l.amount })) };
    wrap(<InvoiceView {...props} invoice={paid} onWaive={onWaive} />);
    expect(screen.queryByText(t.studentMoney.waiveTitle)).toBeNull();
  });

  it('BR-12: tugmada qolgan summa; kechishdan keyingi qarz oldindan koʻrinadi', () => {
    const lines = invoice.lines.map((l) => (l.id === 'l1' ? { ...l, paid: '200000' } : l));
    const partial = { ...invoice, lines };
    expect(invoiceDue(partial)).toBe(450_000n);
    const onPay = vi.fn();
    const wa = wrap(<InvoiceView student="A" today="2026-11-24" invoice={partial} onPay={onPay} />);
    expect(wa.MainButton.params.text).toBe('Toʻlov olish · 450\u00a0000');
    cleanup();
    const onSave = vi.fn();
    const waive = wrap(
      <WaiveView student="A" invoice={partial} lineId="l2" saving={false} onSave={onSave} />,
    );
    expect(screen.getByText('400 000')).toBeTruthy();
    type(t.staffPayments.reason, 'Kasal boʻlgan');
    act(() => waive.MainButton.click());
    expect(onSave).toHaveBeenCalledWith('Kasal boʻlgan');
  });

  it('BR-17: avansdan koʻp emas; Admin — soʻrov', () => {
    const onSave = vi.fn();
    const props = { student: 'A', advance: 120_000n, saving: false, onSave };
    const wa = wrap(<RefundView {...props} direct={false} />);
    expect(wa.MainButton.params.text).toBe(c.sendRequest);
    type(c.reason, 'Koʻchib ketdi');
    type(t.staffFinance.refundAmount, '130000');
    expect(wa.MainButton.params.is_active).toBe(false);
    type(t.staffFinance.refundAmount, '120000');
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({
      amount: 120_000n,
      method: 'cash',
      reason: 'Koʻchib ketdi',
    });
  });
});

describe('MS-17 Chegirmalar (T-141, BR-18)', () => {
  it('foiz 0–100 butun; limitdan yuqori — soʻrov', () => {
    expect([parsePercent('10'), parsePercent('101'), parsePercent('1.5')]).toEqual([
      10,
      null,
      null,
    ]);
    const body = { enrollmentId: 'e1', percent: 5, reason: 'aka-uka' };
    expect(discountCall(body, true)).toMatchObject({ method: 'PATCH' });
    expect(discountCall(body, false)).toMatchObject({ path: '/approvals' });
    const onSave = vi.fn();
    const form = (limit: number | null) => (
      <DiscountFormView
        student="A"
        group="G"
        initial={0}
        limit={limit}
        preview={{
          period: '2027-01',
          before: '800000',
          after: '720000',
          current: { period: '2026-12', amount: '800000' },
        }}
        onPercent={noop}
        saving={false}
        onSave={onSave}
      />
    );
    let wa = wrap(form(10));
    type(t.staffDiscounts.reason, 'Aka-uka');
    expect(wa.MainButton.params.is_active).toBe(false);
    fireEvent.click(button(t.studentForms.other));
    type(t.studentForms.percentField, '30');
    expect(wa.MainButton.params.text).toBe(t.staffDiscounts.sendRequest);
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith({ percent: 30, reason: 'Aka-uka', direct: false });
    cleanup();
    wa = wrap(form(null));
    fireEvent.click(button('10%'));
    // BR-18: keyingi oydan yangi oylik, shu oy hisobi oʻzgarmaydi.
    expect(screen.getByText('720 000')).toBeTruthy();
    expect(wa.MainButton.params.text?.replace(/\s/g, ' ')).toBe('Saqlash · oyiga 720 000');
  });

  it('roʻyxat: kim, nega, necha foiz', () => {
    const item = {
      enrollmentId: 'e1',
      studentId: 's1',
      student: 'Karimov Aziz',
      group: 'IELTS-1',
      percent: 10,
      reason: 'Aka-uka',
      by: 'Director',
    };
    const onOpen = vi.fn();
    narrow();
    wrap(<DiscountsView items={[item]} onOpen={onOpen} />);
    fireEvent.click(button(/Karimov Aziz.*Aka-uka.*10%/));
    expect(onOpen).toHaveBeenCalledWith(item);
  });
});
