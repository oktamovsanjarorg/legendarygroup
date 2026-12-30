import { describe, expect, it } from 'vitest';
import { billingReminderBody, splitReminder } from './billing-reminder.js';

const inv = (dueDate: string, outstanding = 600_000n) => ({ dueDate, outstanding });
const name = { studentName: 'Ali Valiyev' };
const tail = 'Toʻlagan boʻlsangiz, chekni ilovadan yuboring.';

describe('BR-21: eslatma matni', () => {
  it('muddatgacha — soʻzma-soʻz', () => {
    expect(
      billingReminderBody({ ...name, nextAmount: '600 000 soʻm', nextDate: '28-dekabr' }),
    ).toBe(
      `Assalomu alaykum! Ali Valiyevning navbatdagi toʻlovi: 600 000 soʻm, 28-dekabrgacha. ${tail}`,
    );
  });

  it('muddat oʻtgach — soʻzma-soʻz', () => {
    expect(
      billingReminderBody({ ...name, overdueAmount: '600 000 soʻm', overdueDate: '28-dekabr' }),
    ).toBe(
      `Assalomu alaykum! Ali Valiyevning 600 000 soʻm toʻlovi kutilmoqda, muddati 28-dekabr edi. ${tail}`,
    );
  });

  it('ikkalasi — alohida summa va muddat', () => {
    expect(
      billingReminderBody({
        ...name,
        overdueAmount: '600 000 soʻm',
        overdueDate: '28-noyabr',
        nextAmount: '500 000 soʻm',
        nextDate: '28-dekabr',
      }),
    ).toBe(
      `Assalomu alaykum! Ali Valiyevning 600 000 soʻm toʻlovi kutilmoqda, muddati 28-noyabr edi. Navbatdagi toʻlov: 500 000 soʻm, 28-dekabrgacha. ${tail}`,
    );
  });

  it('BR-21: muddat kuni hali «navbatdagi»; oʻtgani eng eski muddat bilan qoʻshiladi', () => {
    const invoices = [inv('2027-01-28'), inv('2026-12-28'), inv('2026-11-28'), inv('2026-10-28')];
    expect(splitReminder(invoices, '2026-12-28')).toEqual({
      overdue: { amount: 1_200_000n, dueDate: '2026-10-28' },
      next: { amount: 600_000n, dueDate: '2026-12-28' },
    });
    expect(splitReminder([inv('2026-12-28')], '2026-12-29')).toEqual({
      overdue: { amount: 600_000n, dueDate: '2026-12-28' },
    });
  });
});
