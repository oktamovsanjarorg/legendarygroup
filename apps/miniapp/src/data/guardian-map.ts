import type { Invoice, InvoiceWithLines, PaymentDetail, StudentLedgerSummary } from '@lg/contracts';
import { formatMonth } from '@lg/i18n';
import type { PaymentRow } from '../screens/guardian/payments.js';
import type { Invoice as InvoiceRow } from '../screens/guardian/payments.js';
import type { AttendanceHistoryRow } from './student-map.js';
import { atTashkent } from './time.js';

/** `GET /attendance/history` qatori — kech qolish daqiqasi bilan. */
export type AttendanceRow = AttendanceHistoryRow & { lateMinutes: number | null };

/** BR-20: ledger summary `balance` — musbat avans; ekranda `debt` > 0 qarz, < 0 avans. */
export const debtOf = (s: StudentLedgerSummary): bigint => -BigInt(s.balance);

/** Hisoblar ro'yxati (MG-05): to'langan qism — status bo'yicha (to'liq/qisman). */
export const invoiceRows = (
  invoices: readonly Invoice[],
  paidOf: (i: Invoice) => bigint,
  today: string,
  receiptFor: (i: Invoice) => PaymentRow | undefined = () => undefined,
): InvoiceRow[] =>
  invoices
    .filter((i) => i.status !== 'void')
    .map((i) => ({
      id: i.id,
      month: periodTitle(i.period),
      amount: BigInt(i.total),
      paid: paidOf(i),
      dueDate: atTashkent(i.dueDate, '23:59'),
      overdue: i.status !== 'paid' && i.dueDate < today,
      receipt: receiptFor(i),
    }));

/** Oyni yopgan oxirgi toʻlov (cheki bor, summasi musbat) — «Chek» shuni ochadi. */
export function receiptOf(
  detail: InvoiceWithLines | undefined,
  payments: readonly PaymentDetail[],
): PaymentRow | undefined {
  if (!detail) return undefined;
  const lines = new Set(detail.lines.map((l) => l.id));
  const covering = payments.filter(
    (p) =>
      p.receiptNumber &&
      BigInt(p.amount) > 0n &&
      p.allocations.some((a) => lines.has(a.invoiceLineId)),
  );
  const last = covering.sort((a, b) => Date.parse(b.paidAt) - Date.parse(a.paidAt))[0];
  return last ? paymentRows([last])[0] : undefined;
}

export const periodTitle = (period: string): string =>
  formatMonth(atTashkent(`${period}-15`, '12:00'));

/**
 * To'langan qism: to'liq — jami; ochiq — 0; qisman — shu hisob qatorlariga to'lovlar
 * taqsimoti (allocations) yig'indisi (BR-12 eng eski qarzdan).
 */
export function paidAmount(
  inv: Invoice,
  detail: InvoiceWithLines | undefined,
  payments: readonly PaymentDetail[],
): bigint {
  if (inv.status === 'paid') return BigInt(inv.total);
  if (inv.status !== 'partially_paid' || !detail) return 0n;
  const lines = new Set(detail.lines.map((l) => l.id));
  return payments
    .flatMap((p) => p.allocations)
    .filter((a) => lines.has(a.invoiceLineId))
    .reduce((s, a) => s + BigInt(a.amount), 0n);
}

/** To'lovlar tarixi (MG-05): chek raqami bo'lganlari (bekor qilinganlari ham — tarix). */
export const METHOD: Record<PaymentDetail['method'], PaymentRow['method']> = {
  cash: 'cash',
  card: 'card_terminal',
  bank: 'transfer',
  other: 'other',
};

export const paymentRows = (payments: readonly PaymentDetail[]): PaymentRow[] =>
  payments.map((p) => ({
    id: p.id,
    date: new Date(p.paidAt),
    amount: BigInt(p.amount),
    method: METHOD[p.method],
    receiptNo: p.receiptNumber ?? '',
  }));
