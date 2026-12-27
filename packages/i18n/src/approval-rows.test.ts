import { describe, expect, it } from 'vitest';
import { approvalRows } from './approval-rows.js';
import { formatMoney } from './format.js';

const subject = {
  studentName: 'Ali Valiyev',
  groupName: '9-A',
  amount: null,
  date: '2026-12-10',
  method: null,
};

describe('approvalRows', () => {
  it('toʻlovni bekor qilish: oʻquvchi, guruh, summa, kun va usul', () => {
    const rows = approvalRows({
      type: 'reversal',
      payload: { paymentId: 'x' },
      subject: { ...subject, amount: '800000', method: 'cash' },
    });
    expect(rows.map((r) => [r.label, r.value])).toEqual([
      ['Oʻquvchi', 'Ali Valiyev'],
      ['Guruh', '9-A'],
      ['Summa', formatMoney(800_000n)],
      ['Toʻlangan', '10-dekabr, naqd'],
    ]);
  });

  it('davomat: yangi holat va dars kuni; pul qaytarish: summa soʻrovdan', () => {
    expect(
      approvalRows({ type: 'attendance_edit', payload: { status: 'excused' }, subject }).map(
        (r) => r.value,
      ),
    ).toEqual(['Ali Valiyev', '9-A', 'Sababli', '10-dekabr']);
    expect(
      approvalRows({ type: 'refund', payload: { amount: '500000' }, subject }).map((r) => r.value),
    ).toEqual(['Ali Valiyev', '9-A', formatMoney(500_000n), '10-dekabr']);
  });

  it('tafsilot kelmasa (eski API) — faqat soʻrovdagi qiymatlar', () => {
    expect(approvalRows({ type: 'discount', payload: { percent: 25 } })).toEqual([
      { label: 'Chegirma', value: '25%' },
    ]);
  });
});
