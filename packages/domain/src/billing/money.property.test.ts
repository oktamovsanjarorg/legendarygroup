import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyDiscounts, calculateDiscountAmount, validateAdminDiscount } from './discount.js';
import { computeInvoiceTotal } from './invoice.js';
import {
  calculateFreezeCredit,
  calculateLessonCredit,
  calculateMidMonthEnrollmentPrice,
} from './credits-penalties.js';
import { computeLedgerNet, isDebtCritical } from './ledger.js';
import { prorate, roundDownToThousand } from './prorate.js';

/** T-201: pul funksiyalari — property-based (CLAUDE.md: fast-check). */
const money = fc.bigInt({ min: 0n, max: 10_000_000_000n });
const pos = fc.integer({ min: 1, max: 1000 });
const discount = fc.oneof(
  fc.record({ type: fc.constant('percent' as const), percent: fc.integer({ min: -10, max: 150 }) }),
  fc.record({
    type: fc.constant('fixed' as const),
    amount: fc.bigInt({ min: -1000n, max: 20_000_000n }),
  }),
);

describe('BR-38 prorate', () => {
  it('0 ≤ natija ≤ summa; qism oshsa natija kamaymaydi', () => {
    fc.assert(
      fc.property(money, pos, pos, pos, (a, p1, p2, t) => {
        const [lo, hi] = p1 <= p2 ? [p1, p2] : [p2, p1];
        const r1 = prorate(a, lo, t);
        const r2 = prorate(a, hi, t);
        expect(r1 >= 0n && r1 <= a).toBe(true);
        expect(r2 >= r1).toBe(true);
      }),
    );
  });

  it('qismlar yigʻindisi summadan oshmaydi (floor — oʻquvchi foydasiga)', () => {
    fc.assert(
      fc.property(money, pos, pos, (a, p, q) => {
        const t = p + q;
        expect(prorate(a, p, t) + prorate(a, q, t) <= a).toBe(true);
      }),
    );
  });
});

describe('BR-3 roundDownToThousand', () => {
  it('1000 ga karrali, ≤ summa, farq < 1000', () => {
    fc.assert(
      fc.property(money, (a) => {
        const r = roundDownToThousand(a);
        expect(r % 1000n).toBe(0n);
        expect(r <= a && a - r < 1000n).toBe(true);
      }),
    );
  });
});

describe('BR-18 chegirma', () => {
  it('chegirma + toʻlov = narx; 0 ≤ toʻlov ≤ narx', () => {
    fc.assert(
      fc.property(money, fc.array(discount, { maxLength: 4 }), (base, ds) => {
        const r = applyDiscounts(base, ds);
        expect(r.discountAmount + r.netPrice).toBe(r.basePrice);
        expect(r.netPrice >= 0n && r.netPrice <= base).toBe(true);
      }),
    );
  });

  it('qoʻshilmaydi — eng kattasi (har biridan kam emas)', () => {
    fc.assert(
      fc.property(money, fc.array(discount, { minLength: 1, maxLength: 4 }), (base, ds) => {
        const r = applyDiscounts(base, ds);
        for (const d of ds) expect(r.discountAmount >= calculateDiscountAmount(base, d)).toBe(true);
      }),
    );
  });

  it('Admin limiti ichidagi chegirma summasi limitdan oshmaydi', () => {
    fc.assert(
      fc.property(money, discount, fc.integer({ min: 0, max: 100 }), (base, d, limit) => {
        if (validateAdminDiscount(base, d, limit))
          expect(
            calculateDiscountAmount(base, d) <= prorate(base, limit, 100) || d.type === 'percent',
          ).toBe(true);
      }),
    );
  });
});

describe('BR-1/BR-20 yigʻindilar', () => {
  it('invoice jami = max(0, yigʻindi) (kredit oshsa 0); ledger neti — yigʻindi, tartibsiz', () => {
    fc.assert(
      fc.property(fc.array(fc.bigInt({ min: -5_000_000n, max: 5_000_000n })), (xs) => {
        const lines = xs.map((amount) => ({ amount }));
        const sum = xs.reduce((s, x) => s + x, 0n);
        expect(computeInvoiceTotal(lines)).toBe(sum > 0n ? sum : 0n);
        expect(computeLedgerNet(lines)).toBe(sum);
        expect(computeLedgerNet([...lines].reverse())).toBe(computeLedgerNet(lines));
      }),
    );
  });
});

describe('BR-3/BR-5/BR-9 kreditlar va oy oʻrtasi narxi', () => {
  const n = fc.integer({ min: -5, max: 40 });
  it('0 ≤ natija ≤ oylik narx; notoʻgʻri kirish — 0; BR-3 — 1000 ga karrali', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: -1000n, max: 5_000_000n }), n, n, (price, part, total) => {
        for (const f of [
          calculateMidMonthEnrollmentPrice,
          calculateLessonCredit,
          calculateFreezeCredit,
        ]) {
          const r = f(price, part, total);
          expect(r >= 0n && (price <= 0n ? r === 0n : r <= price)).toBe(true);
          if (part <= 0 || total <= 0) expect(r).toBe(0n);
        }
        expect(calculateMidMonthEnrollmentPrice(price, part, total) % 1000n).toBe(0n);
      }),
    );
  });

  it('BR-22: kritik qarz — narx va muddat ikkalasi ham chegaradan oʻtganda', () => {
    fc.assert(
      fc.property(money, money, fc.integer({ min: 0, max: 60 }), (debt, price, days) => {
        const r = isDebtCritical({ debt, monthlyPrice: price, overdueDays: days });
        expect(r).toBe(price > 0n && debt > 0n && debt >= price && days >= 14);
      }),
    );
  });
});
