import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type CoverageAccount,
  coverageMonths,
  coverageRange,
  coverageStart,
} from './coverage-account.js';

const PRICE = 650_000n;
const dec = { period: '2026-12', start: '2026-12-01', billed: PRICE, paid: 0n };
const nov = { period: '2026-11', start: '2026-11-01', billed: PRICE, paid: 0n };
const account = (over: Partial<CoverageAccount> = {}): CoverageAccount => ({
  open: [],
  next: '2027-01-01',
  advance: 0n,
  monthlyPrice: PRICE,
  ...over,
});

describe('coverageRange — chekdagi muddat haqiqatda yopilgan oy (T-529, BR-40, BR-12)', () => {
  it('BR-40: dekabr qarzi turib bir oylik pul — dekabr (yanvar emas)', () => {
    expect(coverageRange(account({ open: [dec] }), PRICE)).toEqual({
      from: '2026-12-01',
      until: '2026-12-31',
    });
  });

  it('BR-12: ikki oylik qarz — bir oylik pul faqat eskisini, ikki oylik ikkalasini yopadi', () => {
    const a = account({ open: [nov, dec] });
    expect(coverageRange(a, PRICE)).toEqual({ from: '2026-11-01', until: '2026-11-30' });
    expect(coverageRange(a, PRICE * 2n)).toEqual({ from: '2026-11-01', until: '2026-12-31' });
  });

  it('BR-40: qisman — kunlarga mutanosib; qolgani toʻlansa keyingi kundan oy oxirigacha', () => {
    const half = PRICE / 2n;
    expect(coverageRange(account({ open: [dec] }), half).until).toBe('2026-12-15');
    const rest = account({ open: [{ ...dec, paid: half }] });
    expect(coverageRange(rest, half)).toEqual({ from: '2026-12-16', until: '2026-12-31' });
  });

  it('BR-40: oldindan — qarzdan keyin yoki avans ustiga, oyma-oy', () => {
    expect(coverageRange(account({ open: [dec] }), PRICE * 3n).until).toBe('2027-02-28');
    expect(coverageRange(account({ advance: PRICE }), PRICE)).toEqual({
      from: '2027-02-01',
      until: '2027-02-28',
    });
    // Yarim oylik avans + yarim oylik toʻlov = yanvar toʻliq (yaxlitlash kun yoʻqotmaydi)
    const half = PRICE / 2n;
    expect(coverageRange(account({ advance: half }), half).until).toBe('2027-01-31');
  });

  it('BR-3: oy oʻrtasida kelgan — kelgan kundan; oʻz qoldigʻi yopilsa oy oxirigacha', () => {
    const open = [{ ...dec, start: '2026-12-16', billed: 300_000n }];
    expect(coverageRange(account({ open }), 300_000n)).toEqual({
      from: '2026-12-16',
      until: '2026-12-31',
    });
  });

  it('BR-40: bir kunga ham yetmasa yoki narx nomaʼlum — muddat yoʻq, qarz oyi baribir yopiladi', () => {
    expect(coverageRange(account({ open: [dec] }), 1_000n).until).toBeNull();
    expect(coverageRange(account({ monthlyPrice: 0n }), PRICE).until).toBeNull();
    expect(coverageRange(account({ open: [dec], monthlyPrice: 0n }), PRICE * 2n).until).toBe(
      '2026-12-31',
    );
    expect(coverageRange(account({ open: [dec] }), 0n).until).toBeNull();
  });
});

describe('coverageMonths — oy tugmalari (T-529)', () => {
  it('ochiq oylar eskisidan, keyin oldindan; `toClose` — shu oygacha hammasi', () => {
    const got = coverageMonths(account({ open: [{ ...nov, paid: 150_000n }, dec] }), 2);
    expect(got.map((m) => [m.period, m.billed, m.left, m.toClose])).toEqual([
      ['2026-11', true, 500_000n, 500_000n],
      ['2026-12', true, 650_000n, 1_150_000n],
      ['2027-01', false, 650_000n, 1_800_000n],
      ['2027-02', false, 650_000n, 2_450_000n],
    ]);
  });

  it('avans yopgan oy tanlovda yoʻq, qismanida — qolgani; narx nomaʼlum — faqat qarz', () => {
    const got = coverageMonths(account({ advance: PRICE + 100_000n }), 1);
    expect(got).toEqual([
      {
        period: '2027-02',
        from: '2027-02-01',
        until: '2027-02-28',
        billed: false,
        left: 550_000n,
        toClose: 550_000n,
      },
    ]);
    expect(coverageMonths(account({ open: [dec], monthlyPrice: 0n }), 3)).toHaveLength(1);
  });

  it('xossa: tugma summasi toʻlansa chekdagi muddat aynan shu oy oxirida tugaydi', () => {
    const money = fc.bigInt({ min: 1_000n, max: 3_000_000n });
    const part = fc.integer({ min: 0, max: 99 });
    fc.assert(
      fc.property(money, money, money, part, (a, b, price, pct) => {
        const open = [
          { ...nov, billed: a, paid: (a * BigInt(pct)) / 100n },
          { ...dec, billed: b },
        ];
        const debt = account({ open, monthlyPrice: price });
        const prepaid = account({ monthlyPrice: price, advance: (a * BigInt(pct)) / 100n });
        for (const acc of [debt, prepaid])
          for (const m of coverageMonths(acc, 4)) {
            const r = coverageRange(acc, m.toClose);
            expect(r.until).toBe(m.until);
            expect(r.from).toBe(coverageStart(acc));
          }
      }),
    );
  });

  it('xossa: koʻproq pul — muddat qisqarmaydi', () => {
    const money = fc.bigInt({ min: 0n, max: 5_000_000n });
    fc.assert(
      fc.property(money, money, (x, y) => {
        const a = account({ open: [{ ...nov, paid: 200_000n }, dec] });
        const [lo, hi] = x < y ? [x, y] : [y, x];
        const [l, h] = [coverageRange(a, lo).until, coverageRange(a, hi).until];
        if (l !== null) expect(h !== null && h >= l).toBe(true);
      }),
    );
  });
});
