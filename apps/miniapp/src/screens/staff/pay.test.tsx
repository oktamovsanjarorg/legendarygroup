import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CoverFit } from './pay-coverage.js';
import { PayDoneView, type PayPreview, PayView, type PayViewProps } from './pay.js';

afterEach(cleanup);
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);

const PREVIEW: PayPreview = {
  debt: 1200000n,
  parts: [
    { period: '2026-10', amount: 600000n, closes: true },
    { period: '2026-11', amount: 600000n, closes: true },
  ],
  advance: 0n,
};

const props = (over: Partial<PayViewProps> = {}): PayViewProps => ({
  student: { name: 'Karimov Aziz', code: 'LG-10001' },
  preview: PREVIEW,
  amount: null,
  method: 'cash',
  saving: false,
  onAmount: vi.fn(),
  onMethod: vi.fn(),
  onSave: vi.fn(),
  ...over,
});

describe('MS-07 toʻlov kiritish (T-131, BR-12)', () => {
  it('summa yoʻq — MainButton yashirin; qarz koʻrinadi; «qarzni toʻliq» summani qoʻyadi', () => {
    const wa = createFakeWebApp();
    const p = props();
    wrap(wa, <PayView {...p} />);
    expect(wa.MainButton.params.is_visible).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /^Qarzni/ }));
    expect(p.onAmount).toHaveBeenCalledWith(1200000n);
  });

  it('summa bor — MainButton summa bilan, bosilsa saqlaydi; taqsimot oylar boʻyicha', () => {
    const wa = createFakeWebApp();
    const p = props({ amount: 600000n });
    wrap(wa, <PayView {...p} />);
    expect(wa.MainButton.params).toMatchObject({
      is_visible: true,
      text: `Saqlash · ${formatMoney(600000n)}`,
    });
    wa.MainButton.click();
    expect(p.onSave).toHaveBeenCalledOnce();
    expect(screen.getAllByText('yopiladi')).toHaveLength(2);
  });

  it('usul tanlash — Terminal → card', () => {
    const wa = createFakeWebApp();
    const p = props();
    wrap(wa, <PayView {...p} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Karta' }));
    expect(p.onMethod).toHaveBeenCalledWith('card');
  });

  it('saqlanmoqda — MainButton bloklangan (ikki marta bosish = bitta toʻlov)', () => {
    const wa = createFakeWebApp();
    wrap(wa, <PayView {...props({ amount: 600000n, saving: true })} />);
    expect(wa.MainButton.params.is_active).toBe(false);
  });

  it('qarz yoʻq — «Oldindan toʻlangan» izohi', () => {
    wrap(
      createFakeWebApp(),
      <PayView {...props({ preview: { ...PREVIEW, debt: 0n, parts: [] } })} />,
    );
    expect(screen.getByText(/«Oldindan toʻlangan»/)).toBeTruthy();
  });

  it('saqlandi — chek raqami, PDF, MainButton «Tayyor»', () => {
    const wa = createFakeWebApp();
    const onReceipt = vi.fn();
    const onFinish = vi.fn();
    wrap(wa, <PayDoneView receipt="LG-2026-000123" onReceipt={onReceipt} onFinish={onFinish} />);
    expect(screen.getByText(/LG-2026-000123/)).toBeTruthy();
    fireEvent.click(screen.getByText(t.staffPay.openReceipt));
    expect(onReceipt).toHaveBeenCalledOnce();
    wa.MainButton.click();
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it('ota-ona botga ulanmagan — «yuborildi» deyilmaydi', () => {
    const wa = createFakeWebApp();
    const noop = () => undefined;
    wrap(wa, <PayDoneView receipt="LG-1" notified={0} onReceipt={noop} onFinish={noop} />);
    expect(screen.queryByText(/ota-onaga yuborildi/)).toBeNull();
    expect(screen.getByText(/botga ulanmagan/)).toBeTruthy();
  });
});

describe('MS-07 qaysi muddat uchun (T-196, BR-40)', () => {
  const cov = { from: '2026-12-01', until: '2026-12-31', paidUntil: '2026-11-30' };
  const c = t.staffPay;

  it('BR-40: summa yoʻq — «summani kiriting»; bor — taklif va hozir toʻlangan sana', () => {
    const wa = createFakeWebApp();
    const { rerender } = wrap(wa, <PayView {...props({ onCover: vi.fn() })} />);
    expect(screen.getByText(c.coverageEnterAmount)).toBeTruthy();
    rerender(
      <TelegramProvider webApp={wa}>
        <PayView
          {...props({ amount: 400000n, preview: { ...PREVIEW, coverage: cov }, onCover: vi.fn() })}
        />
      </TelegramProvider>,
    );
    expect(screen.getByText('01.12.2026 — 31.12.2026')).toBeTruthy();
    expect(screen.getByText(c.paidUntil.replace('{date}', '30.11.2026'))).toBeTruthy();
  });

  it('BR-40: oʻzgartirish — ikki sana, notoʻgʻri oraliq qoʻllanmaydi, toʻgʻrisi qaytadi', () => {
    const wa = createFakeWebApp();
    const onCover = vi.fn();
    wrap(
      wa,
      <PayView {...props({ amount: 400000n, preview: { ...PREVIEW, coverage: cov }, onCover })} />,
    );
    fireEvent.click(screen.getByRole('button', { name: c.coverageEdit }));
    const until = screen.getByLabelText(c.coverageUntil);
    fireEvent.change(until, { target: { value: '2026-11-15' } });
    expect(screen.getByText(c.coverageBad)).toBeTruthy();
    expect(screen.queryByRole('button', { name: c.coverageApply })).toBeNull();
    fireEvent.change(until, { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByRole('button', { name: c.coverageApply }));
    expect(onCover).toHaveBeenCalledWith({ from: '2026-12-01', until: '2027-01-15' });
  });

  it('BR-40: tuzatilgan — belgi va «hisoblangan muddatga qaytarish»', () => {
    const wa = createFakeWebApp();
    const onCover = vi.fn();
    wrap(
      wa,
      <PayView
        {...props({
          amount: 400000n,
          preview: { ...PREVIEW, coverage: cov },
          cover: { from: '2026-12-10', until: '2027-01-09' },
          onCover,
        })}
      />,
    );
    expect(screen.getByText('10.12.2026 — 09.01.2027')).toBeTruthy();
    expect(screen.getByText(c.coverageEdited)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: c.coverageReset }));
    expect(onCover).toHaveBeenCalledWith(null);
  });

  describe('T-527: muddat summaga mos emas', () => {
    const cover = { from: '2027-01-01', until: '2027-12-31' };
    const view = (fit: CoverFit | null, over: Partial<PayViewProps> = {}) => {
      const wa = createFakeWebApp();
      const p = props({
        amount: 650000n,
        preview: { ...PREVIEW, coverage: { ...cov, fit } },
        cover,
        onCover: vi.fn(),
        ...over,
      });
      wrap(wa, <PayView {...p} />);
      return { wa, p };
    };

    it('BR-40: bir oylik pulga bir yil — sababi koʻrinadi, saqlanmaydi', () => {
      const { wa, p } = view({ verdict: 'impossible', enoughUntil: '2027-01-31' });
      expect(screen.getByRole('alert').textContent).toBe(
        t.payCover.wrong.replace('{date}', '31.01.2027'),
      );
      expect(wa.MainButton.params).toMatchObject({ is_visible: true, is_active: false });
      wa.MainButton.click();
      expect(p.onSave).not.toHaveBeenCalled();
    });

    it('BR-40: pulidan uzun — avval soʻraladi, tasdiqlansa saqlanadi', () => {
      const { wa, p } = view({ verdict: 'long', enoughUntil: '2027-01-31' });
      act(() => wa.MainButton.click());
      expect(p.onSave).not.toHaveBeenCalled();
      expect(screen.getByRole('dialog', { name: t.payCover.confirm })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: t.payCover.saveAnyway }));
      expect(p.onSave).toHaveBeenCalledOnce();
    });

    it('BR-40: bir necha oyga oldindan (mos) — ogohlantirishsiz darhol saqlanadi', () => {
      const { wa, p } = view({ verdict: 'ok', enoughUntil: '2027-12-31' });
      expect(screen.queryByRole('alert')).toBeNull();
      wa.MainButton.click();
      expect(p.onSave).toHaveBeenCalledOnce();
    });

    it('BR-40: tekshirib boʻlmadi (tarmoq xatosi) — jimgina emas, soʻrab saqlanadi', () => {
      const { wa, p } = view(null);
      act(() => wa.MainButton.click());
      expect(p.onSave).not.toHaveBeenCalled();
      expect(screen.getByText(t.payCover.confirmUnchecked)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: t.payCover.saveAnyway }));
      expect(p.onSave).toHaveBeenCalledOnce();
    });

    it('BR-40: summa oʻzgardi, javob kutilmoqda — eski xulosa bilan saqlanmaydi', () => {
      const { wa } = view({ verdict: 'ok', enoughUntil: null }, { checking: true });
      expect(wa.MainButton.params.is_active).toBe(false);
    });
  });
});
