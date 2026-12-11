import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { addDaysYmd, addMonthsClamped, coverageUntil, coverageWithDebt } from './coverage.js';

const PRICE = 400_000n;

describe('coverageUntil (T-195, BR-40)', () => {
  it('bir oylik narx — keyingi oyning shu kunidan bir kun oldin', () => {
    expect(coverageUntil({ from: '2026-12-04', amount: PRICE, monthlyPrice: PRICE })).toBe(
      '2027-01-03',
    );
    expect(coverageUntil({ from: '2027-01-01', amount: PRICE, monthlyPrice: PRICE })).toBe(
      '2027-01-31',
    );
  });

  it('yarim oy — oy oralig‘i kunlarining yarmi (pastga)', () => {
    // 2027-01-01..2027-01-31 = 31 kun; 31/2 = 15 kun → 15-yanvar
    expect(coverageUntil({ from: '2027-01-01', amount: 200_000n, monthlyPrice: PRICE })).toBe(
      '2027-01-15',
    );
  });

  it('31-yanvardan: fevral oxiriga qisqaradi, mart yana 31', () => {
    expect(addMonthsClamped('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonthsClamped('2027-01-31', 2)).toBe('2027-03-31');
    expect(addMonthsClamped('2028-01-31', 1)).toBe('2028-02-29');
  });

  it('narx yoʻq, summa 0 yoki bir kunga yetmaydi — null', () => {
    expect(coverageUntil({ from: '2027-01-01', amount: PRICE, monthlyPrice: 0n })).toBeNull();
    expect(coverageUntil({ from: '2027-01-01', amount: 0n, monthlyPrice: PRICE })).toBeNull();
    expect(coverageUntil({ from: '2027-01-01', amount: 1_000n, monthlyPrice: PRICE })).toBeNull();
  });

  const ymd = fc
    .date({ min: new Date('2024-01-01'), max: new Date('2030-12-31'), noInvalidDate: true })
    .map((d) => d.toISOString().slice(0, 10));
  const money = fc.bigInt({ min: 1n, max: 50_000_000n });

  it('xossa: natija `from`dan oldin emas va summa oshsa — sana kamaymaydi', () => {
    fc.assert(
      fc.property(ymd, money, money, fc.bigInt({ min: 1_000n, max: 5_000_000n }), (f, a, b, p) => {
        const lo = a < b ? a : b;
        const hi = a < b ? b : a;
        const u1 = coverageUntil({ from: f, amount: lo, monthlyPrice: p });
        const u2 = coverageUntil({ from: f, amount: hi, monthlyPrice: p });
        if (u1 !== null) expect(u1 >= f).toBe(true);
        if (u1 !== null && u2 !== null) expect(u2 >= u1).toBe(true);
        if (u1 !== null) expect(u2).not.toBeNull();
      }),
    );
  });

  it('xossa: k oylik narx — aynan k oy (keyingi davr boshidan bir kun oldin)', () => {
    fc.assert(
      fc.property(
        ymd,
        fc.integer({ min: 1, max: 24 }),
        fc.bigInt({ min: 1n, max: 9_999_999n }),
        (f, k, p) => {
          expect(coverageUntil({ from: f, amount: p * BigInt(k), monthlyPrice: p })).toBe(
            addDaysYmd(addMonthsClamped(f, k), -1),
          );
        },
      ),
    );
  });
});

describe('coverageWithDebt (BR-40, BR-3, BR-12)', () => {
  const at = { monthlyPrice: PRICE, next: '2027-02-01' };

  it('oy oʻrtasida kelgan: proporsional qoldiq toʻlansa — oy oxirigacha', () => {
    const open = [{ period: '2027-01', outstanding: 200_000n }];
    const p = { ...at, from: '2027-01-16', open };
    expect(coverageWithDebt({ ...p, amount: 200_000n })).toBe('2027-01-31');
    expect(coverageWithDebt({ ...p, amount: 600_000n })).toBe('2027-02-28');
    expect(coverageWithDebt({ ...p, amount: 100_000n })).toBe('2027-01-23');
    expect(coverageWithDebt({ ...p, amount: 0n })).toBeNull();
  });

  it('eski qarz + shu oy: har oy oʻz qoldigʻi bilan yopiladi', () => {
    const open = [
      { period: '2026-12', outstanding: 50_000n },
      { period: '2027-01', outstanding: PRICE },
    ];
    const p = { ...at, from: '2026-12-01', open };
    expect(coverageWithDebt({ ...p, amount: 50_000n })).toBe('2026-12-31');
    expect(coverageWithDebt({ ...p, amount: 450_000n })).toBe('2027-01-31');
  });

  it('xossa: barcha qarz toʻlansa — oxirgi ochiq oyning oxirgi kuni', () => {
    const money = fc.bigInt({ min: 1n, max: 5_000_000n });
    fc.assert(
      fc.property(money, money, (a, b) => {
        const open = [
          { period: '2026-12', outstanding: a },
          { period: '2027-01', outstanding: b },
        ];
        const r = coverageWithDebt({ ...at, from: '2026-12-01', open, amount: a + b });
        expect(r).toBe('2027-01-31');
      }),
    );
  });
});
