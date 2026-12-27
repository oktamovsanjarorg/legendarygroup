import { formatDate, formatMoney } from './format.js';
import { miniappMessages } from './miniapp.js';

/** Tasdiqlash so'rovi (MS-03 va W-31) — `ApprovalRequest`ning ko'rsatiladigan qismi. */
export interface ApprovalRowsInput {
  type: keyof typeof miniappMessages.approvals.types;
  payload: Record<string, unknown>;
  subject?: {
    studentName: string | null;
    groupName: string | null;
    amount: string | null;
    date: string | null;
    method: keyof typeof miniappMessages.staffPay.methods | null;
  };
}

export interface ApprovalRow {
  label: string;
  value: string;
}

const a = miniappMessages.approvals;
const DAY_LABEL: Record<ApprovalRowsInput['type'], string> = {
  reversal: a.fields.paidOn,
  attendance_edit: a.fields.lessonOn,
  refund: a.fields.requestedOn,
  discount: a.fields.requestedOn,
};

const str = (v: unknown): string =>
  typeof v === 'string' || typeof v === 'number' ? String(v) : '';

/** `2026-12-10` → `10-dekabr` (tush payti — kun vaqt zonasida siljimaydi). */
const day = (ymd: string) => formatDate(new Date(`${ymd}T12:00:00+05:00`), { withYear: false });

const money = (v: string) => (/^\d+$/.test(v) ? formatMoney(BigInt(v)) : null);

/** Summa: to'lovni bekor qilishda — to'lovdan, pulni qaytarishda — so'rovning o'zidan. */
export const approvalAmount = (r: ApprovalRowsInput): string | null =>
  money(r.subject?.amount ?? str(r.payload['amount']));

/** «10-dekabr» yoki to'lovda «10-dekabr, naqd». */
export function approvalDay(r: ApprovalRowsInput): string | null {
  const s = r.subject;
  if (!s?.date) return null;
  const method = s.method ? miniappMessages.staffPay.methods[s.method].toLowerCase() : null;
  return [day(s.date), method].filter(Boolean).join(', ');
}

/** So'rov tafsiloti: kim, qaysi guruh, qancha, qachon. UI pul hisoblamaydi — faqat formatlaydi. */
export function approvalRows(r: ApprovalRowsInput): ApprovalRow[] {
  const percent = str(r.payload['percent']);
  const status = str(r.payload['status']);
  const rows: [string, string | null | undefined][] = [
    [a.fields.student, r.subject?.studentName],
    [a.fields.group, r.subject?.groupName],
    [a.fields.percent, percent ? `${percent}%` : null],
    [a.fields.amount, approvalAmount(r)],
    [
      a.fields.status,
      status in a.attendance ? a.attendance[status as keyof typeof a.attendance] : null,
    ],
    [DAY_LABEL[r.type], approvalDay(r)],
  ];
  return rows.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}
