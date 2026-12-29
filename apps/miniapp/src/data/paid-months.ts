import type { PaidMonthsDto } from '@lg/contracts';
import { capitalize, formatDate, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import { atTashkent } from './time.js';

const p = t.paidMonths;

/** «Dekabr toʻlangan» qatori (T-529) — holat serverda, hisobdan. */
export interface PaidRow {
  tone: 'success' | 'warning';
  title: string;
  /** «30-noyabrgacha»; qisman boʻlsa — «300 000 / 650 000 soʻm». */
  state: string;
  paymentId: string | null;
  receiptNumber: string | null;
}

export function paidRow(d: PaidMonthsDto | null | undefined): PaidRow | null {
  if (!d) return null;
  const from = monthName(d.from);
  const span =
    d.from === d.to ? from : p.span.replace('{from}', from).replace('{to}', monthName(d.to));
  const paid = d.status === 'paid';
  const state = d.until
    ? p.until.replace('{date}', formatDate(atTashkent(d.until, '12:00'), { withYear: false }))
    : p.left
        .replace('{paid}', formatMoney(BigInt(d.paid), { withCurrency: false }))
        .replace('{billed}', formatMoney(BigInt(d.billed)));
  return {
    tone: paid ? 'success' : 'warning',
    title: capitalize((paid ? p.paid : p.partial).replace('{months}', span)),
    state,
    paymentId: d.paymentId,
    receiptNumber: d.receiptNumber,
  };
}
