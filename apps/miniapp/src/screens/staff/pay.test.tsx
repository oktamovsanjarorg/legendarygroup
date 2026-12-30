import type { EnrollmentDatesResult } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { untilText } from '../../data/day-text.js';
import { datesRows } from '../../data/staff-dates.js';
import { type PayPreview, suggestedAmount } from '../../data/staff-pay.js';
import { DEC, debtPreview, JAN, payMonth } from './pay-mock.js';
import { PayDoneView, PayView, type PayViewProps } from './pay.js';

afterEach(cleanup);
const c = t.payPanel;
const m = t.payMonths;
const TODAY = '2026-12-26';

const props = (over: Partial<PayViewProps> = {}): PayViewProps => ({
  student: { name: 'Hakimov Doston', group: '10-B' },
  today: TODAY,
  preview: debtPreview(),
  amount: 650_000n,
  typed: false,
  method: 'cash',
  day: TODAY,
  starts: [{ id: 'e1', group: '10-B', startDate: '2026-11-03', fixed: false }],
  saving: false,
  stale: false,
  checking: false,
  onAmount: vi.fn(),
  onMethod: vi.fn(),
  onDay: vi.fn(),
  onStart: vi.fn(),
  onSave: vi.fn(),
  ...over,
});
const take = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Toʻlov olish/ });
const btn = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const pressed = (name: string) => btn(name).getAttribute('aria-pressed');
const input = () => screen.getByLabelText<HTMLInputElement>(c.amount);

describe('Toʻlov oynasi (T-560, BR-12, BR-40)', () => {
  it('summa, muddat, toʻlagan va kelgan kuni; tugmada summa; bosilsa — saqlash', () => {
    const p = props();
    render(<PayView {...p} />);
    expect(input().value).toBe(formatMoney(650_000n, { withCurrency: false }));
    expect(screen.getByText('10-B · dekabr uchun')).toBeTruthy();
    expect(screen.getByText('31-dekabrgacha')).toBeTruthy();
    expect(screen.getByText('Bugun, 26-dekabr')).toBeTruthy();
    expect(screen.getByText('3-noyabr')).toBeTruthy();
    expect(take().textContent).toBe(`Toʻlov olish · ${formatMoney(650_000n)}`);
    fireEvent.click(take());
    expect(p.onSave).toHaveBeenCalledOnce();
  });

  it('kunlarni oʻzgartirish; `student.manage` boʻlmasa kelgan kunida tugma yoʻq', () => {
    const p = props();
    const { rerender } = render(<PayView {...p} />);
    fireEvent.click(btn('Bugun, 26-dekabr: '));
    expect(p.onDay).toHaveBeenCalledOnce();
    fireEvent.click(btn('3-noyabr: '));
    expect(p.onStart).toHaveBeenCalledWith('e1');
    rerender(<PayView {...p} onStart={undefined} />);
    expect(screen.queryByRole('button', { name: /^3-noyabr/ })).toBeNull();
  });

  it.each([
    ['toʻlov ketyapti', { saving: true }],
    ['hisob yangilanyapti', { stale: true }],
    ['summa yoʻq', { amount: null }],
  ])('BR-11: %s — tugma band', (_, over) => {
    render(<PayView {...props(over)} />);
    expect(take().disabled).toBe(true);
  });

  it('usullar: Naqd, Karta, Bank', () => {
    const p = props();
    render(<PayView {...p} />);
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
      'Naqd',
      'Karta',
      'Bank',
    ]);
    fireEvent.click(screen.getByRole('radio', { name: 'Karta' }));
    expect(p.onMethod).toHaveBeenCalledWith('card');
  });

  it('qarz yoʻq — summa boʻsh, oy tanlash taklif qilinadi', () => {
    render(
      <PayView {...props({ amount: null, preview: debtPreview({ debt: 0n, months: [JAN] }) })} />,
    );
    expect(screen.getByText(t.staffPay.noDebt)).toBeTruthy();
    expect(btn('\\+ Yanvar')).toBeTruthy();
  });

  it('BR-40: yangi summa muddati hisoblanayotganda eskisi chiqmaydi; yetmasa — aytiladi', () => {
    const { rerender } = render(<PayView {...props({ checking: true })} />);
    expect(screen.getByText(m.coverWait)).toBeTruthy();
    expect(screen.queryByText('31-dekabrgacha')).toBeNull();
    rerender(<PayView {...props({ preview: debtPreview({ until: null }) })} />);
    expect(screen.getByText(m.coverNoneTitle)).toBeTruthy();
  });
});

describe('Qaysi oy uchun (T-529, BR-12)', () => {
  function Form({ preview, start }: { preview: PayPreview; start: bigint | null }) {
    const [own, setOwn] = useState({ amount: start, typed: start !== null });
    return (
      <PayView
        {...props({ ...own, preview, onAmount: (amount, typed) => setOwn({ amount, typed }) })}
      />
    );
  }
  const open = (start: bigint | null = null, preview = debtPreview()) =>
    render(<Form preview={preview} start={start} />);

  it('«Dekabr» bosilsa summa qoʻyiladi va oy belgilanadi', () => {
    open();
    fireEvent.click(btn('Dekabr'));
    expect(take().textContent).toContain(formatMoney(650_000n));
    expect([pressed('Dekabr'), pressed('\\+ Yanvar')]).toEqual(['true', 'false']);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('dekabr qarzi turib «+ Yanvar» — «Avval dekabr yopiladi», summa ikkala oy uchun', () => {
    open();
    fireEvent.click(btn('\\+ Yanvar'));
    expect(screen.getByRole('status').textContent).toBe('Avval dekabr yopiladi, keyin yanvar.');
    expect(take().textContent).toContain(formatMoney(1_300_000n));
    expect([pressed('Dekabr'), pressed('Yanvar')]).toEqual(['true', 'true']);
    expect(screen.getByText('10-B · dekabr va yanvar uchun')).toBeTruthy();
  });

  it('yozilgan summa jimgina almashmaydi: nega yetmasligi aytiladi, tugma bilan oʻzgaradi', () => {
    open(650_000n);
    fireEvent.click(btn('\\+ Yanvar'));
    expect(take().textContent).toContain(formatMoney(650_000n));
    expect(screen.getByRole('status').textContent).toContain(m.first.replace('{first}', 'dekabr'));
    fireEvent.click(btn('Summani'));
    expect(take().textContent).toContain(formatMoney(1_300_000n));
  });

  it('qisman summa — oy «qisman»; koʻproq summada tanlangan oyga yetarlisi aytiladi', () => {
    open();
    fireEvent.change(input(), { target: { value: '300000' } });
    expect(pressed('Dekabr')).toBe('mixed');
    expect(btn('Dekabr').textContent).toBe('Dekabr (qisman)');
    fireEvent.change(input(), { target: { value: '1300000' } });
    fireEvent.click(btn('Dekabr'));
    expect(screen.getByRole('status').textContent).toContain('Summa koʻproq');
  });

  it('bir necha oy oldindan: «Yana oylar» ochadi, uzoq oy tanlanadi', () => {
    open();
    expect(screen.queryByRole('button', { name: /Mart$/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: m.more }));
    fireEvent.click(btn('\\+ Mart'));
    expect(take().textContent).toContain(formatMoney(2_600_000n));
  });

  it('bir nomli ikki oy — keyingisi yili bilan', () => {
    const next = payMonth('2027-12', '31', 8_450_000n, false);
    open(null, debtPreview({ months: [DEC, JAN, next] }));
    expect(btn('\\+ Dekabr 2027')).toBeTruthy();
  });
});

describe('Taklif qilinadigan summa (BR-12)', () => {
  const NOV = { ...payMonth('2026-11', '30', 650_000n, true) };
  const two = debtPreview({
    debt: 1_300_000n,
    months: [NOV, { ...DEC, toClose: 1_300_000n }, { ...JAN, toClose: 1_950_000n }],
  });
  it('koʻrilayotgan oygacha qarz; oy berilmasa — butun qarz', () => {
    expect(suggestedAmount(two, { period: '2026-11' })).toBe(650_000n);
    expect(suggestedAmount(two, { period: '2026-12' })).toBe(1_300_000n);
    expect(suggestedAmount(two)).toBe(1_300_000n);
  });
  it('qarz qolmagan — boʻsh: hozirgina toʻlagandan yana olinmaydi; «oldindan» — keyingi oy', () => {
    const paid = debtPreview({ debt: 0n, months: [{ ...JAN, toClose: 650_000n }] });
    expect(suggestedAmount(paid, { period: '2026-12' })).toBeNull();
    expect(suggestedAmount(paid, { ahead: true })).toBe(650_000n);
  });
});

it('muddat matni: yaqin yil — yilsiz, bir yildan uzoq — yili bilan', () => {
  expect(untilText('2027-01-31', TODAY)).toBe('31-yanvargacha');
  expect(untilText('2028-01-31', TODAY)).toBe('2028-yil 31-yanvargacha');
});

describe('Kelgan kun tuzatilsa: eski va yangi hisob (BR-51)', () => {
  const none = { before: '0', after: '0' };
  const res = (over: Partial<EnrollmentDatesResult>): EnrollmentDatesResult => ({
    months: [{ period: '2026-12', before: '800000', after: '492000' }],
    debt: { before: '800000', after: '492000' },
    advance: none,
    repriced: false,
    ...over,
  });
  const labels = (r: EnrollmentDatesResult) => datesRows(r, TODAY).map((x) => x.label);

  it('bitta oy, qarz shu oyniki — bitta qator «Dekabr qarzi»', () => {
    expect(datesRows(res({}), TODAY)).toMatchObject([
      { label: 'Dekabr qarzi', before: 800_000n, after: 492_000n, main: true },
    ]);
  });
  it('bir necha oy — har biri alohida, keyin jami qarz', () => {
    const months = [
      { period: '2026-11', before: '800000', after: '0' },
      { period: '2026-12', before: '800000', after: '492000' },
    ];
    expect(labels(res({ months, debt: { before: '1600000', after: '492000' } }))).toEqual([
      'Noyabr hisobi',
      'Dekabr hisobi',
      'Jami qarz',
    ]);
  });
  it('toʻlab boʻlgan — hisob kamayadi, ortiqchasi avansga', () => {
    const r = res({ debt: none, advance: { before: '0', after: '308000' } });
    expect(labels(r)).toEqual(['Dekabr hisobi', 'Ortiqcha toʻlov']);
  });
});

describe('Toʻlov saqlandi', () => {
  const noop = () => undefined;
  it('kim, chek raqami, muddat, PDF, «Tayyor»', () => {
    const onReceipt = vi.fn();
    const onFinish = vi.fn();
    const cover = '01.12.2026 — 31.12.2026';
    render(
      <PayDoneView
        title="Hakimov Doston"
        receipt="LG-2026-000123"
        cover={cover}
        onReceipt={onReceipt}
        onFinish={onFinish}
      />,
    );
    expect(screen.getByText('Hakimov Doston')).toBeTruthy();
    expect(screen.getByText(/LG-2026-000123/).textContent).toContain(cover);
    fireEvent.click(screen.getByText(t.staffPay.openReceipt));
    fireEvent.click(screen.getByText(t.staffPay.finish));
    expect(onReceipt).toHaveBeenCalledOnce();
    expect(onFinish).toHaveBeenCalledOnce();
  });

  it('ota-ona botga ulanmagan — «yuborildi» deyilmaydi', () => {
    render(<PayDoneView title="A" receipt="LG-1" notified={0} onReceipt={noop} onFinish={noop} />);
    expect(screen.queryByText(/ota-onaga yuborildi/)).toBeNull();
    expect(screen.getByText(/botga ulanmagan/)).toBeTruthy();
  });
});
