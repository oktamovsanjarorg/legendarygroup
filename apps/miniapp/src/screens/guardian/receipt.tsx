import { formatDateShort, formatMoney, miniappMessages as t } from '@lg/i18n';
import { ToneIcon, useMainButton } from '@lg/ui-tg';
import { Check, X } from 'lucide-react';
import type { PaymentRow } from './payments.js';

const p = t.payments;

export interface Receipt {
  number: string;
  amount: bigint;
  date: Date;
  method: PaymentRow['method'];
  cancelled: boolean;
  cancelReason: string | null;
  /** T-529: pul yopgan oylar; boʻsh — avans yoki bekor qilingan. */
  months: string;
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 py-3">
    <dt className="text-text-muted">{label}</dt>
    <dd className="min-w-0 text-right font-semibold break-words text-text">{value}</dd>
  </div>
);

/** MG-05a Chek (FR-PAY-8, T-611): summa, rekvizitlar; PDF — asosiy tugma. */
export function ReceiptView({
  r,
  onPdf,
  pdfLoading,
}: {
  r: Receipt;
  onPdf: () => void;
  pdfLoading?: boolean;
}) {
  useMainButton({ text: p.receiptPdf, onClick: onPdf, loading: pdfLoading });
  return (
    <main className="flex flex-col gap-3.5 px-3.5 pt-3 pb-6 desk:max-w-2xl">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{p.receiptTitle}</h1>
      </header>
      <div className="rounded-[18px] bg-bg px-4 pt-5 pb-1">
        <div className="flex flex-col items-center gap-1 pb-4 text-center">
          <ToneIcon icon={r.cancelled ? X : Check} tone={r.cancelled ? 'red' : 'green'} />
          <p className="text-3xl font-bold text-text tabular-nums">{formatMoney(r.amount)}</p>
          <p className={r.cancelled ? 'font-semibold text-danger' : 'text-text-muted'}>
            {r.cancelled ? p.receiptCancelled : p.receiptPaid}
          </p>
          {r.cancelled && r.cancelReason && (
            <p className="text-sm break-words text-danger">{r.cancelReason}</p>
          )}
        </div>
        <dl className="divide-y divide-border border-t border-border">
          {r.months && <Row label={p.receiptMonths} value={r.months} />}
          <Row label={p.receiptDate} value={formatDateShort(r.date)} />
          <Row label={p.receiptMethod} value={p.methods[r.method]} />
          <Row label={p.receiptNumber} value={r.number} />
        </dl>
      </div>
      {!r.cancelled && <p className="px-1 text-sm text-text-muted">{p.receiptNote}</p>}
    </main>
  );
}
