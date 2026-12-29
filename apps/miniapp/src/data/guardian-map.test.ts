import type { Invoice, InvoiceWithLines, PaymentDetail } from '@lg/contracts';
import { describe, expect, it } from 'vitest';
import { debtOf, invoiceRows, paidAmount, paymentRows } from './guardian-map.js';

const inv = (id: string, status: Invoice['status'], dueDate: string, total = '500000') =>
  ({ id, period: '2026-11', dueDate, total, status }) as Invoice;

describe('ota-ona bosh sahifasi (T-116, BR-20)', () => {
  const today = '2026-11-12';

  it('qarz ishorasi: balans manfiy — qarz', () => {
    expect(debtOf({ balance: '-650000' } as never)).toBe(650_000n);
  });

  it('to‘langan qism: to‘liq / ochiq / qisman (taqsimot qatorlari bo‘yicha); usul nomi', () => {
    const detail = { id: 'p', lines: [{ id: 'L1' }] } as InvoiceWithLines;
    const pays = [
      {
        id: 'x',
        amount: '300000',
        method: 'bank',
        paidAt: '2026-11-03T10:00:00Z',
        receiptNumber: 'LG-2026-000001',
        allocations: [
          { invoiceLineId: 'L1', amount: '200000' },
          { invoiceLineId: 'Z', amount: '100000' },
        ],
      },
    ] as PaymentDetail[];
    expect(paidAmount(inv('p', 'partially_paid', today), detail, pays)).toBe(200_000n);
    expect(paidAmount(inv('q', 'paid', today), undefined, pays)).toBe(500_000n);
    const rows = invoiceRows(
      [inv('q', 'open', '2026-11-01'), inv('v', 'void', today)],
      () => 0n,
      today,
    );
    expect(rows.map((r) => [r.id, r.overdue])).toEqual([['q', true]]);
    expect(paymentRows(pays)[0]).toMatchObject({
      method: 'transfer',
      receiptNo: 'LG-2026-000001',
      amount: 300_000n,
    });
  });
});
