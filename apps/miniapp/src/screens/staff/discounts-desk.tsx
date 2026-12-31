import type { DiscountListItem } from '@lg/contracts';
import { scoreText, miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskHeader,
  DeskPage,
  EmptyState,
  useClientSort,
} from '@lg/ui-tg';
import { Who } from './payments-unpaid.js';

const c = t.staffDiscounts;
const h = t.deskPages.lists;

const columns: DeskColumn<DiscountListItem>[] = [
  { key: 'name', head: t.deskTables.student, sort: 'asc', cell: (d) => <Who name={d.student} /> },
  { key: 'group', head: t.deskTables.group, sort: 'asc', wrap: true, cell: (d) => d.group },
  { key: 'reason', head: h.reason, from: 'md', wrap: true, cell: (d) => d.reason ?? '—' },
  { key: 'by', head: h.by, from: 'lg', cell: (d) => d.by ?? '—' },
  {
    key: 'percent',
    head: h.discount,
    sort: 'desc',
    align: 'right',
    cell: (d) => <b className="text-base tabular-nums">{`${scoreText(d.percent)}%`}</b>,
  },
];

const valueOf = (d: DiscountListItem, key: string) => {
  if (key === 'group') return d.group;
  return key === 'percent' ? d.percent : d.student;
};

/** MS-17 kompyuterda: chegirmalar jadvali. */
export function DiscountsDesk(p: {
  items: readonly DiscountListItem[];
  onOpen: (d: DiscountListItem) => void;
}) {
  const table = useClientSort(p.items, valueOf);
  return (
    <DeskPage>
      <DeskHeader title={c.title} sub={c.subtitle} />
      <DataTable
        label={c.title}
        columns={columns}
        rows={table.rows}
        rowKey={(d) => d.enrollmentId}
        sort={table.sort}
        onSort={table.onSort}
        onOpen={p.onOpen}
        empty={<EmptyState title={c.empty} />}
      />
      <p className="px-1 text-sm text-text-muted">{c.footer}</p>
    </DeskPage>
  );
}
