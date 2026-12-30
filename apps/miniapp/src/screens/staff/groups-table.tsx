import type { GroupListItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  DeskButton,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskSearch,
  EmptyState,
  type IconTone,
  Pills,
  RowButton,
  SearchField,
  StatusChip,
  ToneMark,
  useClientSort,
} from '@lg/ui-tg';
import { Plus } from 'lucide-react';
import { type GroupRowData, groupRows, scheduleShort } from '../../data/group-list.js';
import type { GroupsFilter, GroupsViewProps } from './groups.js';

const c = t.staffGroups;
const d = t.deskPages.groups;

type Row = GroupRowData & { tone: IconTone; count: number };

const teacher = (g: GroupListItem) => g.mainTeacher?.fullName ?? '';

function Name({ r }: { r: Row }) {
  const g = r.group;
  return (
    <span className="flex min-w-0 items-center gap-3">
      <ToneMark text={r.mark} tone={r.tone} />
      <span className="flex min-w-0 flex-col items-start gap-0.5">
        <span className="text-base leading-snug font-semibold">{g.name}</span>
        {g.status !== 'active' && g.status !== 'finished' && (
          <StatusChip tone="muted" size="sm">
            {c.statuses[g.status]}
          </StatusChip>
        )}
        {r.todo && <span className="text-sm text-warning">{r.line[0]}</span>}
      </span>
    </span>
  );
}

const dash = (v: string | undefined) => v || <span className="text-text-muted">—</span>;

function columns(p: GroupsViewProps): DeskColumn<Row>[] {
  const days = (r: Row) => scheduleShort(r.group.slots, ' · ');
  const list: DeskColumn<Row>[] = [
    { key: 'name', head: d.group, sort: 'asc', cell: (r) => <Name r={r} /> },
    {
      key: 'teacher',
      head: d.teacher,
      sort: 'asc',
      from: 'sm',
      wrap: true,
      cell: (r) => dash(teacher(r.group)),
      below: (r) => teacher(r.group),
    },
    { key: 'days', head: d.days, from: 'md', wrap: true, cell: (r) => dash(days(r)), below: days },
    {
      key: 'room',
      head: d.room,
      sort: 'asc',
      from: 'lg',
      cell: (r) => dash(r.group.room?.name),
      below: (r) => r.group.room?.name,
    },
    {
      key: 'count',
      head: d.students,
      sort: 'desc',
      align: 'right',
      cell: (r) => <b className="tabular-nums">{r.filled}</b>,
    },
  ];
  if (!p.canManage) return list;
  return [
    ...list,
    {
      key: 'act',
      head: '',
      align: 'right',
      action: true,
      cell: (r) =>
        r.todo && (
          <RowButton
            tone="soft"
            label={`${c.setUp}: ${r.group.name}`}
            onClick={() => p.onOpen(r.group.id, true)}
          >
            {c.setUp}
          </RowButton>
        ),
    },
  ];
}

const valueOf = (r: Row, key: string) =>
  key === 'count'
    ? r.count
    : key === 'teacher'
      ? teacher(r.group) || null
      : key === 'room'
        ? (r.group.room?.name ?? null)
        : r.group.name;

function emptyHint(p: GroupsViewProps): string | undefined {
  if (p.query.trim()) return t.search.notFoundHint;
  return p.canManage && p.filter === 'current' ? c.emptyHint : undefined;
}

/** MS-12 kompyuterda: guruh, ustoz, kunlari, xona va oʻquvchi soni. */
export function GroupsTable(p: GroupsViewProps) {
  const { open, forming } = groupRows(p.items, p.counts);
  const rows = [...open, ...forming].map((r): Row => ({
    ...r,
    tone: r.group.status === 'forming' ? 'slate' : (p.tones.get(r.group.id) ?? 'blue'),
    count: p.counts[r.group.id] ?? 0,
  }));
  const table = useClientSort(rows, valueOf);
  return (
    <DeskPage>
      <DeskHeader title={c.title}>
        {p.canManage && (
          <DeskButton icon={Plus} onClick={p.onAdd}>
            {c.add}
          </DeskButton>
        )}
      </DeskHeader>
      <DeskFilters>
        <DeskSearch>
          <SearchField
            clearLabel={c.clear}
            value={p.query}
            onChange={p.onQuery}
            placeholder={c.search}
          />
        </DeskSearch>
        <Pills<GroupsFilter>
          label={c.filterLabel}
          value={p.filter}
          options={(['current', 'finished'] as const).map((value) => ({
            value,
            label: p.tabCounts ? `${c.filters[value]} ${p.tabCounts[value]}` : c.filters[value],
          }))}
          onChange={p.onFilter}
        />
      </DeskFilters>
      <DataTable
        label={c.title}
        columns={columns(p)}
        rows={table.rows}
        rowKey={(r) => r.group.id}
        sort={table.sort}
        onSort={table.onSort}
        onOpen={(r) => p.onOpen(r.group.id, r.todo && p.canManage)}
        empty={<EmptyState title={c.empty} hint={emptyHint(p)} />}
      />
    </DeskPage>
  );
}
