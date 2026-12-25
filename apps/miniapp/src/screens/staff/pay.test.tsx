import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PayMonth } from './pay-months.js';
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
    // T-530: «Qarz» yozuvi yonida — minussiz.
    expect(screen.getByText('Qarz').parentElement?.textContent).toBe(
      `Qarz${formatMoney(1200000n)}`,
    );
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

const month = (period: string, last: string, toClose: bigint, billed: boolean): PayMonth => ({
  period,
  from: `${period}-01`,
  until: `${period}-${last}`,
  billed,
  left: 650_000n,
  toClose,
});
const DEC = month('2026-12', '31', 650_000n, true);
const JAN = month('2027-01', '31', 1_300_000n, false);
const FEB = month('2027-02', '28', 1_950_000n, false);
const MAR = month('2027-03', '31', 2_600_000n, false);

describe('MS-07 qaysi oy uchun (T-529, BR-40, BR-12)', () => {
  const m = t.payMonths;
  const debtPreview = (months: readonly PayMonth[], until: string | null = null): PayPreview => ({
    debt: 650_000n,
    parts: [{ period: '2026-12', amount: 650_000n, closes: true }],
    advance: 0n,
    coverage: { from: '2026-12-01', until, months },
  });
  function Form({ preview, start = null }: { preview: PayPreview; start?: bigint | null }) {
    const [amount, setAmount] = useState<bigint | null>(start);
    return <PayView {...props({ amount, preview, onAmount: setAmount })} />;
  }
  const open = (preview = debtPreview([DEC, JAN, FEB, MAR]), start: bigint | null = null) => {
    const wa = createFakeWebApp();
    wrap(wa, <Form preview={preview} start={start} />);
    return wa;
  };
  const btn = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
  const pressed = (name: string) => btn(name).getAttribute('aria-pressed');
  const input = () => screen.getByLabelText<HTMLInputElement>(t.staffPay.amount);

  it('sana maydoni yoʻq; «Dekabr» bosilsa summa qoʻyiladi va oy belgilanadi', () => {
    const wa = open();
    expect(document.querySelector('input[type="date"]')).toBeNull();
    fireEvent.click(btn('Dekabr'));
    expect(wa.MainButton.params.text).toBe(`Saqlash · ${formatMoney(650_000n)}`);
    expect([pressed('Dekabr'), pressed('Yanvar')]).toEqual(['true', 'false']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('BR-12: dekabr qarzi turib «Yanvar» — «Avval dekabr yopiladi», summa ikkala oy uchun', () => {
    const wa = open();
    fireEvent.click(btn('Yanvar'));
    expect(screen.getByRole('status').textContent).toBe('Avval dekabr yopiladi, keyin yanvar.');
    expect(wa.MainButton.params.text).toBe(`Saqlash · ${formatMoney(1_300_000n)}`);
    expect([pressed('Dekabr'), pressed('Yanvar')]).toEqual(['true', 'true']);
  });

  it('yozilgan summa jimgina almashmaydi: nega yetmasligi aytiladi, tugma bilan oʻzgaradi', () => {
    const wa = open(undefined, 650_000n);
    fireEvent.click(btn('Yanvar'));
    expect(wa.MainButton.params.text).toBe(`Saqlash · ${formatMoney(650_000n)}`);
    expect([pressed('Dekabr'), pressed('Yanvar')]).toEqual(['true', 'false']);
    expect(screen.getByRole('status').textContent).toContain(m.first.replace('{first}', 'dekabr'));
    fireEvent.click(btn('Summani'));
    expect(wa.MainButton.params.text).toBe(`Saqlash · ${formatMoney(1_300_000n)}`);
  });

  it('qisman summa — oy «qisman»; koʻproq summada tanlangan oyga yetarlisi aytiladi', () => {
    open();
    fireEvent.change(input(), { target: { value: '300000' } });
    expect(pressed('Dekabr')).toBe('mixed');
    expect(btn('Dekabr').textContent).toContain(m.partial);
    fireEvent.change(input(), { target: { value: '1300000' } });
    fireEvent.click(btn('Dekabr'));
    expect(screen.getByRole('status').textContent).toContain('Summa koʻproq');
  });

  it('bir necha oy oldindan: «Yana oylar» ochadi, uzoq oy tanlanadi', () => {
    const wa = open();
    expect(screen.queryByRole('button', { name: /^Mart/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: m.more }));
    fireEvent.click(btn('Mart'));
    expect(wa.MainButton.params.text).toBe(`Saqlash · ${formatMoney(2_600_000n)}`);
  });

  it('BR-40: chekka yoziladigan muddat — serverdan; javob kutilayotganda eskisi chiqmaydi', () => {
    const preview = debtPreview([DEC, JAN], '2026-12-31');
    const wa = createFakeWebApp();
    const { rerender } = wrap(wa, <PayView {...props({ amount: 650_000n, preview })} />);
    expect(screen.getByText('Chekda yoziladi: 01.12.2026 — 31.12.2026')).toBeTruthy();
    rerender(
      <TelegramProvider webApp={wa}>
        <PayView {...props({ amount: 1_300_000n, preview, checking: true })} />
      </TelegramProvider>,
    );
    expect(screen.getByText(m.coverWait)).toBeTruthy();
  });

  it('bir nomli ikki oy — keyingisi yili bilan; «Qarzni toʻliq» faqat bir necha oylik qarzda', () => {
    open(debtPreview([DEC, JAN, month('2027-12', '31', 8_450_000n, false)]));
    expect(screen.getByText('Dekabr')).toBeTruthy();
    expect(btn('Dekabr 2027')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Qarzni/ })).toBeNull();
  });

  it('saqlandi — chekdagi muddat koʻrinadi', () => {
    const noop = () => undefined;
    const cover = '01.12.2026 — 31.12.2026';
    wrap(
      createFakeWebApp(),
      <PayDoneView receipt="LG-1" cover={cover} onReceipt={noop} onFinish={noop} />,
    );
    expect(screen.getByText(new RegExp(cover))).toBeTruthy();
  });
});
