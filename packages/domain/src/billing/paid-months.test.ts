import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { paidMonths, type PaidMonthsInput } from './paid-months.js';

const PRICE = 650_000n;
const full = { billed: PRICE, paid: PRICE };
const months = (...periods: string[]) =>
  periods.map((period) => ({ period, start: `${period}-01`, price: PRICE }));
const input = (over: Partial<PaidMonthsInput> = {}): PaidMonthsInput => ({
  current: '2026-12',
  currentBill: full,
  previousBill: null,
  prepaid: [],
  ...over,
});

describe('paidMonths — «Dekabr toʻlangan» (T-529, BR-12, BR-40)', () => {
  it('joriy oy toʻliq toʻlangan — oy oxirigacha', () => {
    expect(paidMonths(input())).toEqual({
      status: 'paid',
      from: '2026-12',
      to: '2026-12',
      until: '2026-12-31',
      ...full,
      prepaid: 0,
    });
  });

  it('oldindan: avans yopgan ketma-ket oylar qoʻshiladi, oraliqdan keyingisi yoʻq', () => {
    const r = paidMonths(input({ prepaid: months('2027-01', '2027-02', '2027-04') }));
    expect([r?.from, r?.to, r?.until, r?.prepaid]).toEqual(['2026-12', '2027-02', '2027-02-28', 2]);
  });

  it('qisman — «toʻlangan» emas', () => {
    const bill = { billed: PRICE, paid: 300_000n };
    expect(paidMonths(input({ currentBill: bill }))).toMatchObject({
      status: 'partial',
      until: null,
      ...bill,
    });
  });

  it('toʻlanmagan / bekor qilingan toʻlov — yoʻq; oldingi oy toʻlangan boʻlsa — oʻsha', () => {
    const open = { billed: PRICE, paid: 0n };
    expect(paidMonths(input({ currentBill: open }))).toBeNull();
    expect(paidMonths(input({ currentBill: open, previousBill: full }))).toMatchObject({
      from: '2026-11',
      to: '2026-11',
      until: '2026-11-30',
    });
  });

  it('BR-39: kechirilgan yoki bepul oy «toʻlangan» deyilmaydi', () => {
    expect(paidMonths(input({ currentBill: { billed: 0n, paid: 0n } }))).toBeNull();
    expect(paidMonths(input({ currentBill: null }))).toBeNull();
  });

  it('1-sana: hisob hali yozilmagan, avans yetadi — shu oy toʻlangan', () => {
    const prepaid = months('2027-01');
    const p = input({ current: '2027-01', currentBill: null, previousBill: full, prepaid });
    expect(paidMonths(p)).toMatchObject({ status: 'paid', from: '2027-01', to: '2027-01' });
    expect(paidMonths({ ...p, prepaid: [] })).toMatchObject({ from: '2026-12' });
  });

  it('xossa: qoldiq bor oy hech qachon «paid» emas', () => {
    const money = fc.bigInt({ min: 1n, max: 2_000_000n });
    fc.assert(
      fc.property(money, money, (left, paid) => {
        const r = paidMonths(input({ currentBill: { billed: paid + left, paid } }));
        expect(r?.status).toBe('partial');
      }),
    );
  });
});
