import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApprovalDecisionView } from './approvals.js';
import { APPROVALS, QUEUE } from './mock.js';
import { ReviewView } from './review.js';

afterEach(cleanup);
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);

const item = QUEUE[0];
const next = QUEUE[1];

describe('MS-02 chek navbati (FR-PAY-4, BR-13)', () => {
  it('summani tahrirlab tasdiqlash — tahrirlangan bigint uzatiladi', async () => {
    if (!item) throw new Error('mock');
    const wa = createFakeWebApp();
    const onApprove = vi.fn();
    wrap(
      wa,
      <ReviewView item={item} position={1} total={3} onApprove={onApprove} onReject={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText(/Chekdagi summa/), { target: { value: '600000' } });
    act(() => wa.MainButton.click());
    expect(onApprove).toHaveBeenCalledWith('q1', 600_000n);
  });

  it("keyingi chekka o'tganda summa yangilanadi (oldingisi qolmaydi)", async () => {
    if (!item || !next) throw new Error('mock');
    const wa = createFakeWebApp();
    const r = wrap(
      wa,
      <ReviewView item={item} position={1} total={3} onApprove={vi.fn()} onReject={vi.fn()} />,
    );
    fireEvent.change(screen.getByLabelText(/Chekdagi summa/), { target: { value: '1' } });
    r.rerender(
      <TelegramProvider webApp={wa}>
        <ReviewView
          item={{ ...next, amount: 450_000n }}
          position={2}
          total={3}
          onApprove={vi.fn()}
          onReject={vi.fn()}
        />
      </TelegramProvider>,
    );
    expect((screen.getByLabelText(/Chekdagi summa/) as HTMLInputElement).value).toBe(
      formatMoney(450_000n, { withCurrency: false }),
    );
  });

  it('rad etish — shablon sababi bilan; lock boʻlsa tugmalar faol emas', async () => {
    if (!item) throw new Error('mock');
    const wa = createFakeWebApp();
    const onReject = vi.fn();
    const r = wrap(
      wa,
      <ReviewView item={item} position={1} total={3} onApprove={vi.fn()} onReject={onReject} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Sababini tanlaysiz/ }));
    fireEvent.click(await screen.findByRole('radio', { name: t.review.short.notReceived }));
    const confirm = screen.getAllByRole('button', { name: t.review.reject }).at(-1);
    if (!confirm) throw new Error('tugma yoʻq');
    fireEvent.click(confirm);
    expect(onReject).toHaveBeenCalledWith('q1', 'Pul hisobga tushmagan.');
    r.rerender(
      <TelegramProvider webApp={wa}>
        <ReviewView
          item={{ ...item, id: 'q9', lockedBy: 'Admin B' }}
          position={1}
          total={3}
          onApprove={vi.fn()}
          onReject={onReject}
        />
      </TelegramProvider>,
    );
    await waitFor(() => expect(wa.MainButton.params.is_active).toBe(false));
    expect(screen.getByRole('button', { name: /Sababini tanlaysiz/ })).toHaveProperty(
      'disabled',
      true,
    );
  });
});

describe('MS-06 Yana (T-545)', () => {
  it('kam ishlatiladigani «Boshqa imkoniyatlar»da: soni band yonida, bosilsa ochiladi', async () => {
    const { StaffMoreView, StaffOtherView } = await import('./more.js');
    const { staffMenuFor } = await import('../../data/staff-menu.js');
    const onOpen = vi.fn();
    const onOther = vi.fn();
    const menu = staffMenuFor(['lead.manage', 'discount.grant']);
    const counts = { leads: 3 };
    const { unmount } = render(
      <StaffMoreView
        menu={menu}
        who="A · Direktor"
        counts={counts}
        onOpen={onOpen}
        onOther={onOther}
      />,
    );
    expect(screen.queryByText(t.staffMore.items.leads)).toBeNull();
    expect(screen.queryByText('3')).toBeNull();
    fireEvent.click(screen.getByText(t.staffMore.other));
    expect(onOther).toHaveBeenCalledOnce();
    unmount();
    render(<StaffOtherView menu={menu} counts={counts} onOpen={onOpen} />);
    expect(screen.getByText('3')).toBeTruthy();
    fireEvent.click(screen.getByText(t.staffMore.items.leads));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ to: '/staff/leads' }));
  });

  it('«Boshqa imkoniyatlar» ostida nechta va qaysi boʻlim borligi yoziladi', async () => {
    const { otherPreview } = await import('./more.js');
    const { staffMenuFor } = await import('../../data/staff-menu.js');
    const { ROLE_PERMISSIONS } = await import('@lg/contracts');
    expect(otherPreview(staffMenuFor(ROLE_PERMISSIONS.director).other)).toBe(
      'Qiziqqanlar, xodimlar, chegirmalar va yana 3\u00a0ta',
    );
    expect(otherPreview(staffMenuFor(['discount.grant']).other)).toBe(t.staffMore.items.discounts);
  });
});

describe('MS-03 qaror (T-620)', () => {
  const discount = APPROVALS[0]!;
  const som = (n: bigint) => formatMoney(n, { withCurrency: false });
  const exact = { normalizer: (x: string) => x };

  it('narx serverdagidek; asosiy tugmada foiz', () => {
    const wa = createFakeWebApp();
    const price = { before: '800000', after: '600000' };
    wrap(
      wa,
      <ApprovalDecisionView r={discount} price={price} onApprove={vi.fn()} onReject={vi.fn()} />,
    );
    expect(screen.getByText(som(800_000n), exact)).toBeTruthy();
    expect(screen.getByText(som(600_000n), exact)).toBeTruthy();
    expect(wa.MainButton.params.text).toBe(`${t.approvals.grant} · 25%`);
  });

  it('rad etish — faqat tasdiqdan keyin, javob bilan', () => {
    const onReject = vi.fn();
    wrap(
      createFakeWebApp(),
      <ApprovalDecisionView r={discount} onApprove={vi.fn()} onReject={onReject} />,
    );
    fireEvent.change(screen.getByLabelText(t.approvals.reply), { target: { value: ' Yoʻq ' } });
    fireEvent.click(screen.getByRole('button', { name: t.approvals.reject }));
    expect(onReject).not.toHaveBeenCalled();
    const sheet = screen.getByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: t.approvals.reject }));
    expect(onReject).toHaveBeenCalledWith('Yoʻq');
  });
});
