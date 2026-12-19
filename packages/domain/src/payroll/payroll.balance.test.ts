import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { payrollBalance } from './payroll.balance.js';

const som = fc.bigInt({ min: 0n, max: 1_000_000_000n });

describe('BR-50: hisoblandi / berildi / qoldi', () => {
  it('avans va boʻlib berilgan oylik', () => {
    expect(payrollBalance(4_000_000n, 1_000_000n, [1_500_000n, 500_000n])).toEqual({
      accrued: 5_000_000n,
      given: 3_000_000n,
      left: 2_000_000n,
    });
  });

  it('manfiy net — qoldiq 0', () => {
    expect(payrollBalance(-100n, 0n, []).left).toBe(0n);
  });

  it('BR-50: berilgani netdan oshmasa, hisoblandi = berildi + qoldi', () => {
    fc.assert(
      fc.property(som, som, fc.array(som, { maxLength: 5 }), (extra, withheld, payouts) => {
        const net = payouts.reduce((s, x) => s + x, 0n) + extra;
        const b = payrollBalance(net, withheld, payouts);
        expect(b.given + b.left).toBe(b.accrued);
        expect(b.left).toBe(extra);
      }),
    );
  });
});
