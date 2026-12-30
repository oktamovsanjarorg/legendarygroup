import type { Invoice } from '@lg/contracts';
import { formatDateTime, formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import { type ChipTone, ListItem, MoneyText, Section, StatusChip } from '@lg/ui-tg';
import { Undo2 } from 'lucide-react';
import type { StudentFinance } from '../../data/staff-payments.js';
import { EmptyRow, Screen } from './form-kit.js';
import { coverText } from './payments.js';

const c = t.staffFinance;
const TONES: Record<Invoice['status'], ChipTone> = {
  open: 'danger',
  partially_paid: 'warning',
  paid: 'success',
  void: 'muted',
};

function Balance({ f }: { f: StudentFinance }) {
  const debt = BigInt(f.summary.totalDebt);
  const advance = BigInt(f.summary.totalAdvance);
  if (debt === 0n && advance === 0n)
    return <p className="rounded-xl bg-bg p-4 font-semibold text-success">{c.settled}</p>;
  return (
    <div
      className={`flex items-center justify-between rounded-xl p-4 ${debt > 0n ? 'bg-danger-bg' : 'bg-bg'}`}
    >
      <span className="text-sm text-text-muted">{debt > 0n ? c.debt : c.advance}</span>
      <MoneyText
        amount={debt > 0n ? debt : advance}
        owed={debt > 0n}
        className="text-2xl font-bold"
      />
    </div>
  );
}

const PaymentItem = ({
  x,
  onOpen,
}: {
  x: StudentFinance['payments'][number];
  onOpen: () => void;
}) => (
  <ListItem
    title={
      <>
        <MoneyText amount={BigInt(x.amount)} />{' '}
        <span className="text-sm font-normal text-text-muted">{x.receiptNumber}</span>
      </>
    }
    subtitle={[formatDateTime(new Date(x.paidAt)), t.staffPay.methods[x.method], coverText(x)]
      .filter(Boolean)
      .join(' · ')}
    chevron
    onClick={onOpen}
  />
);

/** Oʻquvchi hisobi (T-153): qarz/avans, oylik hisoblar, toʻlovlar. */
export function StudentFinanceView(p: {
  f: StudentFinance;
  onInvoice: (id: string) => void;
  onPayment: (id: string) => void;
  onRefund?: () => void;
}) {
  const { f } = p;
  return (
    <Screen>
      <Balance f={f} />
      {p.onRefund && BigInt(f.summary.totalAdvance) > 0n && (
        <Section>
          <ListItem
            before={<Undo2 className="size-5" aria-hidden />}
            title={c.refund}
            chevron
            onClick={p.onRefund}
          />
        </Section>
      )}
      <div className="desk:@container">
        <div className="flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5">
          <Section title={c.invoices}>
            {f.invoices.length === 0 && <EmptyRow text={c.noInvoices} />}
            {f.invoices.map((i) => (
              <ListItem
                key={i.id}
                title={formatPeriod(i.period)}
                subtitle={formatMoney(BigInt(i.total))}
                after={<StatusChip tone={TONES[i.status]}>{c.statuses[i.status]}</StatusChip>}
                chevron
                onClick={() => p.onInvoice(i.id)}
              />
            ))}
          </Section>
          <Section title={c.payments}>
            {f.payments.length === 0 && <EmptyRow text={c.noPayments} />}
            {f.payments.map((x) => (
              <PaymentItem key={x.id} x={x} onOpen={() => p.onPayment(x.id)} />
            ))}
          </Section>
        </div>
      </div>
    </Screen>
  );
}
