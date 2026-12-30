import type { PaymentPreview } from '@lg/contracts';
import { formatMoney } from '@lg/i18n';
import { describe, expect, it } from 'vitest';
import { afterText } from './review-after.js';

const preview = (p: Partial<PaymentPreview>): PaymentPreview => ({
  debt: '900000',
  parts: [],
  advance: '0',
  coverage: {
    from: '2026-11-01',
    until: '2026-12-31',
    paidUntil: null,
    monthlyPrice: '600000',
    months: [
      {
        period: '2026-12',
        from: '2026-12-01',
        until: '2026-12-31',
        billed: true,
        left: '600000',
        toClose: '900000',
      },
    ],
  },
  ...p,
});

describe('BR-12: chek tasdiqlansa nima boʻladi', () => {
  it('yopiladigan oy, qoladigan qism va ortiqchasi', () => {
    const text = afterText(
      preview({
        parts: [
          { period: '2026-11', amount: '300000', closes: true },
          { period: '2026-12', amount: '500000', closes: false },
        ],
      }),
    );
    expect(text).toBe(`Noyabr toʻlangan boʻladi. Dekabr: ${formatMoney(100_000n)} qoladi`);
    expect(
      afterText(preview({ parts: [{ period: '2026-12', amount: '600000', closes: true }] })),
    ).toBe('Dekabr toʻlangan boʻladi');
    expect(afterText(preview({ advance: '50000' }))).toBe(
      `${formatMoney(50_000n)} oldindan qoladi`,
    );
  });
});
