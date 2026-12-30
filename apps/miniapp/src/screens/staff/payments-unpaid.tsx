import type { UnpaidItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  type DeskColumn,
  EmptyState,
  RowButton,
  type SortState,
} from '@lg/ui-tg';
import { plain } from './debtor-row.js';
import type { PaymentsViewProps } from './payments.js';

const c = t.staffPayments;
const d = t.deskTables.payments;

export const Who = ({ name }: { name: string }) => (
  <span className="flex min-w-0 items-center gap-3">
    <Avatar name={name} size="sm" />
    <span className="min-w-0 text-base leading-snug font-semibold">{name}</span>
  </span>
);

const UNPAID_KEY: Record<string, (u: UnpaidItem) => string | bigint> = {
  name: (u) => u.student,
  group: (u) => u.group,
  due: (u) => BigInt(u.due),
  left: (u) => BigInt(u.remaining),
};

/** «Toʻlamaganlar» toʻliq keladi (sahifasiz), shuning uchun tartib shu yerda. */
export function sortUnpaid(items: readonly UnpaidItem[], sort: SortState): UnpaidItem[] {
  const of = UNPAID_KEY[sort.key];
  if (!of) return [...items];
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const [x, y] = [of(a), of(b)];
    if (typeof x === 'string') return sign * x.localeCompare(String(y), 'uz');
    return sign * Number(BigInt(x) - BigInt(y as bigint));
  });
}

function unpaidColumns(p: PaymentsViewProps): DeskColumn<UnpaidItem>[] {
  return [
    { key: 'name', head: t.deskTables.student, sort: 'asc', cell: (u) => <Who name={u.student} /> },
    {
      key: 'group',
      head: t.deskTables.group,
      sort: 'asc',
      from: 'sm',
      wrap: true,
      cell: (u) => u.group,
      below: (u) => u.group,
    },
    {
      key: 'due',
      head: d.due,
      sort: 'desc',
      align: 'right',
      from: 'md',
      cell: (u) => <span className="tabular-nums">{plain(BigInt(u.due))}</span>,
    },
    {
      key: 'left',
      head: d.left,
      sort: 'desc',
      align: 'right',
      cell: (u) => (
        <b className="text-base text-danger tabular-nums">{plain(BigInt(u.remaining))}</b>
      ),
    },
    {
      key: 'act',
      head: '',
      align: 'right',
      action: true,
      cell: (u) =>
        p.onPay && (
          <RowButton
            tone="soft"
            label={`${t.debtors.pay}: ${u.student}`}
            onClick={() => p.onPay?.({ id: u.studentId, name: u.student })}
          >
            {t.debtors.pay}
          </RowButton>
        ),
    },
  ];
}

export interface UnpaidSort {
  unpaidSort: SortState;
  onUnpaidSort: (s: SortState) => void;
}

export function Unpaid(p: PaymentsViewProps & UnpaidSort) {
  const sort = p.unpaidSort;
  return (
    <DataTable
      label={c.tabs.unpaid}
      columns={unpaidColumns(p)}
      rows={sortUnpaid(p.unpaid, sort)}
      rowKey={(u) => `${u.studentId}-${u.group}`}
      sort={sort}
      onSort={p.onUnpaidSort}
      empty={<EmptyState title={c.emptyUnpaid} />}
    />
  );
}
