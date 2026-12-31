import type { StaffListItem } from '@lg/contracts';
import { formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  DeskButton,
  DeskHeader,
  DeskPage,
  EmptyState,
  StatusChip,
  useClientSort,
} from '@lg/ui-tg';
import { UserPlus } from 'lucide-react';
import { Who } from './payments-unpaid.js';
import type { PeopleProps } from './people.js';

const c = t.staffPeople;
const h = t.deskPages.lists;
const TONE = { active: 'success', invited: 'warning', blocked: 'danger' } as const;
const roleNames = (s: StaffListItem) => s.roles.map((r) => t.roles[r]).join(', ');

function columns(p: PeopleProps): DeskColumn<StaffListItem>[] {
  return [
    {
      key: 'name',
      head: h.name,
      sort: 'asc',
      cell: (s) => <Who name={s.id === p.meId ? `${s.fullName} (${c.you})` : s.fullName} />,
    },
    { key: 'role', head: h.role, sort: 'asc', wrap: true, cell: roleNames },
    {
      key: 'phone',
      head: h.phone,
      from: 'sm',
      action: true,
      cell: (s) => (
        <a href={`tel:${s.phone}`} className="text-link tabular-nums hover:underline">
          {formatPhone(s.phone)}
        </a>
      ),
    },
    {
      key: 'groups',
      head: t.deskPages.report.groups,
      sort: 'desc',
      from: 'md',
      align: 'right',
      cell: (s) => p.groups.get(s.id) ?? '—',
    },
    {
      key: 'state',
      head: h.state,
      sort: 'asc',
      cell: (s) => <StatusChip tone={TONE[s.status]}>{c.status[s.status]}</StatusChip>,
    },
  ];
}

/** MS-31 kompyuterda: xodimlar jadvali, «qoʻshish» tepada. */
export function PeopleDesk(p: PeopleProps) {
  const table = useClientSort(p.items, (s, key) => {
    if (key === 'role') return roleNames(s);
    if (key === 'groups') return p.groups.get(s.id) ?? 0;
    return key === 'state' ? c.status[s.status] : s.fullName;
  });
  return (
    <DeskPage>
      <DeskHeader title={c.title} sub={c.count.replace('{n}', String(p.items.length))}>
        <DeskButton icon={UserPlus} onClick={p.onAdd}>
          {c.addLabel}
        </DeskButton>
      </DeskHeader>
      <DataTable
        label={c.title}
        columns={columns(p)}
        rows={table.rows}
        rowKey={(s) => s.id}
        sort={table.sort}
        onSort={table.onSort}
        onOpen={(s) => p.onOpen(s.id)}
        empty={<EmptyState title={c.empty} />}
      />
    </DeskPage>
  );
}
