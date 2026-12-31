import { LEAD_STATUSES, type LeadDto, type LeadStatus } from '@lg/contracts';
import { formatDate, formatPhone, formatYmd, miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskButton,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskSearch,
  EmptyState,
  SearchField,
  Segmented,
  useClientSort,
} from '@lg/ui-tg';
import { UserPlus } from 'lucide-react';
import type { LeadsViewProps } from './leads.js';
import { Who } from './payments-unpaid.js';

const c = t.leads;
const h = t.deskPages.lists;

const whenOf = (l: LeadDto) =>
  l.trial
    ? `${formatYmd(l.trial.date)} ${l.trial.startTime}`
    : formatDate(new Date(l.statusChangedAt));

const columns: DeskColumn<LeadDto>[] = [
  { key: 'name', head: h.name, sort: 'asc', cell: (l) => <Who name={l.fullName} /> },
  {
    key: 'phone',
    head: h.phone,
    cell: (l) => <span className="tabular-nums">{formatPhone(l.phone)}</span>,
  },
  {
    key: 'course',
    head: h.course,
    sort: 'asc',
    from: 'md',
    wrap: true,
    cell: (l) => l.course?.name ?? '—',
  },
  { key: 'date', head: h.date, sort: 'desc', from: 'sm', cell: whenOf },
];

const valueOf = (l: LeadDto, key: string) => {
  if (key === 'course') return l.course?.name;
  return key === 'date' ? Date.parse(l.statusChangedAt) : l.fullName;
};

const plain = (col: DeskColumn<LeadDto>): DeskColumn<LeadDto> => {
  const { sort: _, ...rest } = col;
  return rest;
};

/**
 * MS-09 kompyuterda: bosqich va qidiruv bir qatorda, qiziqqanlar jadvalda. Server roʻyxatni
 * chegaralab beradi — hammasi kelmagan boʻlsa tartiblanmaydi (yarim roʻyxat aldaydi).
 */
export function LeadsDesk(p: LeadsViewProps) {
  const table = useClientSort(p.items, valueOf);
  const total = p.counts?.[p.status];
  const full = total !== undefined && p.items.length >= total;
  return (
    <DeskPage>
      <DeskHeader title={c.title} sub={p.summary}>
        <DeskButton icon={UserPlus} onClick={p.onAdd}>
          {c.add}
        </DeskButton>
      </DeskHeader>
      <DeskFilters>
        <Segmented<LeadStatus>
          label={c.filterLabel}
          value={p.status}
          options={LEAD_STATUSES.map((value) => ({
            value,
            label: p.counts ? `${c.tabs[value]} ${p.counts[value] ?? 0}` : c.tabs[value],
          }))}
          onChange={p.onStatus}
        />
        <DeskSearch>
          <SearchField
            clearLabel={c.clear}
            value={p.query}
            onChange={p.onQuery}
            placeholder={c.search}
          />
        </DeskSearch>
      </DeskFilters>
      <DataTable
        label={c.title}
        columns={full ? columns : columns.map(plain)}
        rows={full ? table.rows : p.items}
        rowKey={(l) => l.id}
        sort={full ? table.sort : null}
        onSort={table.onSort}
        onOpen={p.onOpen}
        empty={<EmptyState title={c.empty} hint={c.emptyHint} />}
      />
    </DeskPage>
  );
}
