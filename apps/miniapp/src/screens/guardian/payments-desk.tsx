import { formatDateShort, formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskButton,
  DeskHeader,
  DeskPage,
  DeskStats,
  MoneyText,
  DeskBlock,
  StatTile,
  StatusChip,
  useClientSort,
} from '@lg/ui-tg';
import { CircleCheck, CreditCard, Wallet } from 'lucide-react';
import { debtNote, monthSubtitle, type Invoice, type PaymentRow, type Props } from './payments.js';

const d = t.deskPages.family;

const plain = (a: bigint) => formatMoney(a, { withCurrency: false });

function Balance({ debt, note }: { debt: bigint; note: string }) {
  if (debt === 0n)
    return <StatTile icon={CircleCheck} tone="green" value={t.childHome.settled} label="" />;
  const word = debt > 0n ? t.childHome.debt : t.childHome.advance;
  return (
    <StatTile
      icon={Wallet}
      tone={debt > 0n ? 'red' : 'green'}
      danger={debt > 0n}
      value={plain(debt > 0n ? debt : -debt)}
      label={[`${d.som} ${word.toLowerCase()}`, debt > 0n ? note : ''].filter(Boolean).join(' · ')}
    />
  );
}

const monthTone = (i: Invoice) => {
  if (i.paid >= i.amount) return 'success';
  if (i.overdue) return 'danger';
  return i.paid > 0n ? 'warning' : 'muted';
};

const monthColumns: DeskColumn<Invoice>[] = [
  { key: 'month', head: d.month, sort: 'desc', cell: (i) => <b>{i.month}</b> },
  {
    key: 'state',
    head: d.state,
    cell: (i) => <StatusChip tone={monthTone(i)}>{monthSubtitle(i)}</StatusChip>,
  },
  {
    key: 'receipt',
    head: d.receipt,
    from: 'sm',
    cell: (i) => (i.receipt ? <span className="text-link">{i.receipt.receiptNo}</span> : null),
  },
  {
    key: 'amount',
    head: d.sum,
    align: 'right',
    sort: 'desc',
    cell: (i) => <b className="tabular-nums">{plain(i.amount)}</b>,
  },
];

const paymentColumns: DeskColumn<PaymentRow>[] = [
  { key: 'date', head: d.date, sort: 'desc', cell: (x) => formatDateShort(x.date) },
  { key: 'method', head: d.method, cell: (x) => t.payments.methods[x.method] },
  {
    key: 'receipt',
    head: d.receipt,
    from: 'sm',
    cell: (x) => (x.receiptNo ? <span className="text-link">{x.receiptNo}</span> : null),
  },
  {
    key: 'amount',
    head: d.sum,
    align: 'right',
    sort: 'desc',
    cell: (x) => <MoneyText amount={x.amount} className="font-bold" />,
  },
];

const selected = (rows: readonly PaymentRow[], openNo: string | undefined) =>
  openNo ? rows.find((r) => r.receiptNo === openNo)?.id : undefined;

function Months({ p }: { p: Props }) {
  const { rows, sort, onSort } = useClientSort<Invoice>(p.invoices, (i, key) =>
    key === 'month' ? i.dueDate.getTime() : i.amount,
  );
  const open = p.invoices.find((i) => p.openNo && i.receipt?.receiptNo === p.openNo);
  return (
    <DeskBlock title={t.payments.months}>
      <DataTable
        label={t.payments.months}
        columns={monthColumns}
        rows={rows}
        rowKey={(i) => i.id}
        sort={sort}
        onSort={onSort}
        onOpen={(i) => i.receipt && p.onReceipt(i.receipt)}
        selectedKey={open?.id}
        empty={<p className="py-8 text-center text-text-muted">{t.payments.empty}</p>}
        flush
      />
    </DeskBlock>
  );
}

/** Oyga bogʻlanmaganlari: avans, qoʻshimcha toʻlov, qaytarish. */
function Others({ p, others }: { p: Props; others: readonly PaymentRow[] }) {
  const { rows, sort, onSort } = useClientSort<PaymentRow>(others, (x, key) =>
    key === 'date' ? x.date.getTime() : x.amount,
  );
  return (
    <DeskBlock title={t.payments.others}>
      <DataTable
        label={t.payments.others}
        columns={paymentColumns}
        rows={rows}
        rowKey={(x) => x.id}
        sort={sort}
        onSort={onSort}
        // Storno va qaytarishda chek yoʻq — ochiladigan narsa ham yoʻq
        onOpen={(x) => x.receiptNo && p.onReceipt(x)}
        selectedKey={selected(others, p.openNo)}
        flush
      />
    </DeskBlock>
  );
}

/** MG-05 kompyuterda: qarz va toʻlash tugmasi tepada, oylar va boshqa toʻlovlar jadvalda. */
export function PaymentsDesk({ others, ...p }: Props & { others: readonly PaymentRow[] }) {
  return (
    <DeskPage>
      <DeskHeader title={t.payments.title} sub={p.childName}>
        <DeskButton icon={CreditCard} onClick={p.onPay}>
          {p.debt > 0n ? t.payments.payNow : t.payments.makePayment}
        </DeskButton>
      </DeskHeader>
      <DeskStats>
        <Balance debt={p.debt} note={debtNote(p.invoices, p.now)} />
      </DeskStats>
      <Months p={p} />
      {others.length > 0 && <Others p={p} others={others} />}
    </DeskPage>
  );
}
