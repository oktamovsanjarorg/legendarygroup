import { formatDateShort, formatMoney, miniappMessages as t } from '@lg/i18n';
import { ListItem, MoneyText, PrimaryButton, Section, StatusChip } from '@lg/ui-tg';
import { FileText } from 'lucide-react';

export interface Invoice {
  id: string;
  month: string;
  amount: bigint;
  paid: bigint;
  dueDate: Date;
  overdue: boolean;
}

export interface PaymentRow {
  id: string;
  date: Date;
  amount: bigint;
  method: keyof typeof t.payments.methods;
  receiptNo: string;
}

function InvoiceChip({ i }: { i: Invoice }) {
  if (i.paid >= i.amount) return <StatusChip tone="success">{t.payments.paid}</StatusChip>;
  if (i.overdue) return <StatusChip tone="danger">{t.payments.overdue}</StatusChip>;
  if (i.paid > 0n)
    return (
      <StatusChip tone="warning">
        {t.payments.partial.replace('{paid}', formatMoney(i.paid))}
      </StatusChip>
    );
  return <StatusChip tone="muted">{t.payments.unpaid}</StatusChip>;
}

/** Hisobi: qarz, avans yoki «Qarz yoʻq». */
function BalanceCard({ debt }: { debt: bigint }) {
  const label =
    debt > 0n ? t.childHome.debt : debt < 0n ? t.childHome.advance : t.childHome.balance;
  return (
    <div className={`flex flex-col gap-1 rounded-xl p-4 ${debt > 0n ? 'bg-danger-bg' : 'bg-bg'}`}>
      <span className="text-sm text-text-muted">{label}</span>
      {debt === 0n ? (
        <span className="text-xl font-semibold text-success">{t.childHome.settled}</span>
      ) : (
        // Yorliq («Qarz» / «Oldindan toʻlangan») yonida — minussiz; qarz qizil.
        <MoneyText
          amount={debt > 0n ? debt : -debt}
          owed={debt > 0n}
          className="text-2xl font-bold"
        />
      )}
    </div>
  );
}

function Invoices({ invoices }: { invoices: readonly Invoice[] }) {
  return (
    <Section title={t.payments.invoices}>
      {invoices.length === 0 ? (
        <ListItem title={<span className="text-text-muted">{t.payments.empty}</span>} />
      ) : (
        invoices.map((i) => (
          <ListItem
            key={i.id}
            title={i.month}
            subtitle={<InvoiceChip i={i} />}
            after={<MoneyText amount={i.amount} />}
          />
        ))
      )}
    </Section>
  );
}

type HistoryProps = Pick<Props, 'payments' | 'onReceipt' | 'openNo'>;

function History({ payments, onReceipt, openNo }: HistoryProps) {
  return (
    <Section title={t.payments.history}>
      {payments.map((p) => (
        <ListItem
          key={p.id}
          before={<FileText className="size-5" aria-hidden />}
          title={<MoneyText amount={p.amount} />}
          subtitle={
            <span className="flex flex-col">
              <span>
                {formatDateShort(p.date)} · {t.payments.methods[p.method]}
              </span>
              {p.receiptNo && (
                <span className="tabular-nums">
                  {t.payments.receipt.replace('{no}', p.receiptNo)}
                </span>
              )}
            </span>
          }
          // Storno va qaytarishda chek yoʻq — ochiladigan narsa ham yoʻq
          chevron={Boolean(p.receiptNo)}
          selected={Boolean(p.receiptNo) && p.receiptNo === openNo}
          onClick={p.receiptNo ? () => onReceipt(p) : undefined}
        />
      ))}
    </Section>
  );
}

interface Props {
  childName: string;
  /** BR-20: > 0 — qarz. */
  debt: bigint;
  invoices: readonly Invoice[];
  payments: readonly PaymentRow[];
  onPay: () => void;
  onReceipt: (p: PaymentRow) => void;
  /** Kompyuterda oʻngda ochilib turgan chek raqami. */
  openNo?: string;
}

/** Kompyuterda hisoblar chapda, tarix oʻngda (11-ux §4.11); chek ochilganda roʻyxat bir ustun. */
const COLUMNS =
  'flex flex-col gap-4 @2xl:grid @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:items-start @2xl:gap-5 @2xl:has-[>:only-child]:max-w-2xl';

/** MG-05 To'lovlar (FR-PAY-7): balans, hisoblar, tarix + PDF cheklar. */
export function PaymentsView(p: Props) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6 desk:@container">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{t.payments.title}</h1>
        <p className="text-sm text-text-muted">{p.childName}</p>
      </header>
      <div className={COLUMNS}>
        <div className="flex min-w-0 flex-col gap-4">
          <BalanceCard debt={p.debt} />
          <PrimaryButton onClick={p.onPay}>{t.payments.makePayment}</PrimaryButton>
          <Invoices invoices={p.invoices} />
        </div>
        {p.payments.length > 0 && (
          <History payments={p.payments} onReceipt={p.onReceipt} openNo={p.openNo} />
        )}
      </div>
    </main>
  );
}
