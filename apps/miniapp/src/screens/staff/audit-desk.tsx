import type { AuditLogItem, StaffActivityItem, SuspiciousActivityItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  DataTable,
  type DeskColumn,
  EmptyState,
  StatusChip,
  ToneIcon,
  useClientSort,
} from '@lg/ui-tg';
import { actionLabel, auditLook, headline, targetText, timeText } from '../../data/audit-look.js';
import { Who } from './payments-unpaid.js';

const c = t.audit;
const h = t.deskPages.lists;

const What = ({ action, title, note }: { action: string; title: string; note?: string | null }) => {
  const look = auditLook(action);
  return (
    <span className="flex min-w-0 items-center gap-3">
      <ToneIcon icon={look.icon} tone={look.tone} />
      <span className="flex min-w-0 flex-col">
        <b>{title}</b>
        {note && <span className="text-sm text-text-muted">{note}</span>}
      </span>
    </span>
  );
};

/** Jurnal serverdan boʻlib keladi: tartib — serverniki (yangisi tepada). */
export function LogTable(p: {
  items: readonly AuditLogItem[];
  today: string;
  onOpen: (x: AuditLogItem) => void;
}) {
  const columns: DeskColumn<AuditLogItem>[] = [
    {
      key: 'what',
      head: h.what,
      wrap: true,
      cell: (x) => <What action={x.action} title={actionLabel(x.action)} note={targetText(x)} />,
    },
    { key: 'who', head: h.who, from: 'sm', cell: (x) => x.userName, below: (x) => x.userName },
    {
      key: 'value',
      head: '',
      align: 'right',
      from: 'md',
      cell: (x) => <b className="tabular-nums">{headline(x)}</b>,
    },
    { key: 'when', head: h.when, cell: (x) => timeText(x.timestamp, p.today) },
  ];
  return (
    <DataTable
      label={c.title}
      columns={columns}
      rows={p.items}
      rowKey={(x) => x.id}
      onOpen={p.onOpen}
      empty={<EmptyState title={c.empty} />}
      flush
    />
  );
}

const riskValue = (x: SuspiciousActivityItem, key: string) => {
  if (key === 'when') return Date.parse(x.timestamp);
  if (key === 'risk') return x.riskLevel === 'high' ? 1 : 0;
  return x.userName;
};

export function RiskTable(p: {
  items: readonly SuspiciousActivityItem[];
  today: string;
  onOpen: (id: string) => void;
}) {
  const table = useClientSort(p.items, riskValue);
  const columns: DeskColumn<SuspiciousActivityItem>[] = [
    {
      key: 'what',
      head: h.what,
      wrap: true,
      cell: (x) => <What action={x.action} title={x.title} note={actionLabel(x.action)} />,
    },
    { key: 'who', head: h.who, sort: 'asc', cell: (x) => <Who name={x.userName} /> },
    {
      key: 'when',
      head: h.when,
      sort: 'desc',
      from: 'sm',
      cell: (x) => timeText(x.timestamp, p.today),
    },
    {
      key: 'risk',
      head: h.risk,
      sort: 'desc',
      cell: (x) => (
        <StatusChip tone={x.riskLevel === 'high' ? 'danger' : 'warning'}>
          {c[x.riskLevel]}
        </StatusChip>
      ),
    },
  ];
  return (
    <DataTable
      label={c.tabs.suspicious}
      columns={columns}
      rows={table.rows}
      rowKey={(x) => x.id}
      sort={table.sort}
      onSort={table.onSort}
      onOpen={(x) => p.onOpen(x.id)}
      empty={<EmptyState title={c.suspiciousEmpty} />}
      flush
    />
  );
}

const staffColumns: DeskColumn<StaffActivityItem>[] = [
  { key: 'who', head: h.who, sort: 'asc', cell: (x) => <Who name={x.staffName} /> },
  { key: 'role', head: t.deskPages.lists.role, from: 'sm', cell: (x) => t.roles[x.role] },
  { key: 'pay', head: h.payments, sort: 'desc', align: 'right', cell: (x) => x.paymentsCount },
  { key: 'ok', head: h.approvals, sort: 'desc', align: 'right', cell: (x) => x.approvalsCount },
  {
    key: 'reply',
    head: h.reply,
    align: 'right',
    from: 'md',
    cell: (x) => (x.approvalsCount === 0 ? '—' : x.avgResponseTimeFormatted),
  },
];

const staffValue = (x: StaffActivityItem, key: string) => {
  if (key === 'pay') return x.paymentsCount;
  return key === 'ok' ? x.approvalsCount : x.staffName;
};

export function ActivityTable({ items }: { items: readonly StaffActivityItem[] }) {
  const table = useClientSort(items, staffValue);
  return (
    <DataTable
      label={c.tabs.staff}
      columns={staffColumns}
      rows={table.rows}
      rowKey={(x) => x.staffId}
      sort={table.sort}
      onSort={table.onSort}
      empty={<EmptyState title={c.empty} />}
    />
  );
}
