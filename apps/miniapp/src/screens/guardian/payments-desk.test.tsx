import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaymentsView } from './payments.js';

afterEach(cleanup);

const receipt = {
  id: 'p1',
  date: new Date('2026-12-05T10:00:00+05:00'),
  amount: 800_000n,
  method: 'transfer' as const,
  receiptNo: 'LG-1',
};

describe('MG-05 kompyuterda (T-607)', () => {
  it('oy qatori chekni ochadi, oyga bogʻlanmagan toʻlov alohida jadvalda', () => {
    const onReceipt = vi.fn();
    render(
      <PaymentsView
        childName="Sardor"
        debt={800_000n}
        invoices={[
          {
            id: 'i1',
            month: 'Dekabr, 2026',
            amount: 800_000n,
            paid: 800_000n,
            dueDate: new Date('2026-12-10T00:00:00+05:00'),
            overdue: false,
            receipt,
          },
        ]}
        payments={[receipt, { ...receipt, id: 'p2', receiptNo: 'LG-2' }]}
        now={new Date('2026-12-26T10:00:00+05:00')}
        onPay={vi.fn()}
        onReceipt={onReceipt}
      />,
    );
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expect(screen.getAllByText(/^LG-/).map((e) => e.textContent)).toEqual(['LG-1', 'LG-2']);
    fireEvent.click(screen.getByText('Dekabr, 2026'));
    expect(onReceipt).toHaveBeenCalledWith(receipt);
  });
});
