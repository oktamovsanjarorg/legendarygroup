import type { DebtorItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ALL_DEBTORS } from '../../data/staff-debtors.js';
import { DebtorsView, type DebtorsViewProps } from './debtors.js';

afterEach(cleanup);

const debtor: DebtorItem = {
  id: '1',
  name: 'Sardor Qodirov',
  code: 'LG-1',
  archived: false,
  group: 'A1',
  debt: '600000',
  overdueDays: 40,
  lastPayment: null,
  reminders: 0,
  critical: true,
  guardian: { name: 'Dilnoza', phone: '+998901112233' },
  canRemind: true,
  remindedToday: false,
  receiptPending: true,
};

function show(over: Partial<DebtorsViewProps> = {}) {
  render(
    <DebtorsView
      table
      data={{
        items: [debtor],
        total: 600_000n,
        count: 1,
        unreachable: 0,
        buckets: { all: 1, d0_7: 0, d8_30: 0, d30: 1 },
      }}
      filter={ALL_DEBTORS}
      canPay
      remind={{ count: 1, already: 0 }}
      onFilter={vi.fn()}
      onCard={vi.fn()}
      onPay={vi.fn()}
      onRemind={vi.fn()}
      onRemindAll={vi.fn()}
      {...over}
    />,
  );
}

describe('MS-08 kompyuter jadvali', () => {
  it('cheki tekshiruvdagi oʻquvchi belgisi bilan; tartib serverga aytiladi', () => {
    const onFilter = vi.fn();
    show({ onFilter });
    expect(screen.getByText(t.debtors.receiptPending)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: t.deskTables.student }));
    expect(onFilter).toHaveBeenCalledWith({ ...ALL_DEBTORS, sort: { key: 'name', dir: 'asc' } });
  });

  it('«Toʻladi» va eslatma qatorni ochmaydi; toʻlov ruxsati yoʻq boʻlsa tugma ham yoʻq', () => {
    const onCard = vi.fn();
    const onPay = vi.fn();
    const onRemind = vi.fn();
    show({ onCard, onPay, onRemind });
    fireEvent.click(screen.getByRole('button', { name: `${t.debtors.pay}: ${debtor.name}` }));
    fireEvent.click(screen.getByRole('button', { name: `${t.debtors.remind}: ${debtor.name}` }));
    expect(onPay).toHaveBeenCalledOnce();
    expect(onRemind).toHaveBeenCalledOnce();
    expect(onCard).not.toHaveBeenCalled();
    cleanup();
    show({ canPay: false });
    expect(screen.queryByRole('button', { name: `${t.debtors.pay}: ${debtor.name}` })).toBeNull();
  });
});
