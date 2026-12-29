import type { PaidMonthsDto } from '@lg/contracts';
import { capitalize, formatMoney, formatYmd, miniappMessages as t, monthName } from '@lg/i18n';

const p = t.paidMonths;

/** «Dekabr toʻlangan» qatori (T-529) — holat serverda, hisobdan. */
export interface PaidRow {
  tone: 'success' | 'warning';
  title: string;
  hint: string;
  /** `hint`ning chek yozuvisiz qismi: «30.11.2026 gacha». */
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
    ? p.until.replace('{date}', formatYmd(d.until))
    : p.left
        .replace('{paid}', formatMoney(BigInt(d.paid), { withCurrency: false }))
        .replace('{billed}', formatMoney(BigInt(d.billed)));
  return {
    tone: paid ? 'success' : 'warning',
    title: capitalize((paid ? p.paid : p.partial).replace('{months}', span)),
    state,
    hint: d.receiptNumber ? `${state} · ${p.receipt}` : state,
    paymentId: d.paymentId,
    receiptNumber: d.receiptNumber,
  };
}
