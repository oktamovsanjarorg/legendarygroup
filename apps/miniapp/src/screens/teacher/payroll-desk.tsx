import { formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskHeader,
  DeskPage,
  DeskStats,
  MoneyText,
  DeskBlock,
  StatTile,
} from '@lg/ui-tg';
import { Percent, Wallet } from 'lucide-react';
import { DeskColumns } from '../common/desk-columns.js';
import { type ListProps, PayrollChip, type PayrollMonth } from './payroll.js';

const d = t.deskPages.family;

type Revenue = NonNullable<ListProps['revenue']>['rows'][number];

const revenueColumns: DeskColumn<Revenue>[] = [
  { key: 'group', head: t.deskPages.groups.group, cell: (x) => <b>{x.title}</b> },
  { key: 'amount', head: d.sum, align: 'right', cell: (x) => <MoneyText amount={x.amount} /> },
];

const monthColumns: DeskColumn<PayrollMonth>[] = [
  { key: 'month', head: d.month, cell: (m) => <b>{m.title}</b> },
  { key: 'state', head: d.state, cell: (m) => <PayrollChip state={m.state} /> },
  {
    key: 'total',
    head: d.sum,
    align: 'right',
    cell: (m) => <MoneyText amount={m.total} className="font-bold" />,
  },
];

function Stats({ last, rate }: { last: PayrollMonth; rate: number | undefined }) {
  return (
    <DeskStats>
      <StatTile
        icon={Wallet}
        tone="green"
        value={formatMoney(last.total, { withCurrency: false })}
        label={`${monthName(last.period)}, ${t.staffPayroll.stateNames[last.state]}`}
      />
      {rate ? (
        <StatTile icon={Percent} tone="blue" value={`${rate}%`} label={t.payroll.ofRevenue} />
      ) : null}
    </DeskStats>
  );
}

/** MT-18 kompyuterda: oxirgi oy tepada, guruhlar tushumi va oylar jadvalda (qator — tafsilot). */
export function PayrollDesk({ months, onOpen, revenue, rate }: ListProps) {
  const [last] = months;
  return (
    <DeskPage>
      <DeskHeader title={t.teacherMore.payroll} />
      {last ? (
        <Stats last={last} rate={rate} />
      ) : (
        <p className="rounded-[18px] border border-border bg-bg px-4 py-4 text-text-muted">
          <b className="block text-text">{t.payroll.empty}</b>
          {t.payroll.emptyHint}
        </p>
      )}
      <div className="@container">
        <DeskColumns
          left={
            last && (
              <DeskBlock title={t.payroll.past}>
                <DataTable
                  label={t.payroll.past}
                  columns={monthColumns}
                  rows={months}
                  rowKey={(m) => m.id}
                  onOpen={onOpen}
                  flush
                />
              </DeskBlock>
            )
          }
          right={
            revenue &&
            revenue.rows.length > 0 && (
              <DeskBlock title={revenue.title}>
                <DataTable
                  label={revenue.title}
                  columns={revenueColumns}
                  rows={revenue.rows}
                  rowKey={(x) => x.id}
                  flush
                />
              </DeskBlock>
            )
          }
        />
      </div>
    </DeskPage>
  );
}
