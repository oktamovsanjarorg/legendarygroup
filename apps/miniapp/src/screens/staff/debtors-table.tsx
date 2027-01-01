import { DEBTOR_BUCKETS, type DebtorBucket, type DebtorItem } from '@lg/contracts';
import { formatPhone, miniappMessages as t, tidyLabel } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  DeskButton,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskSearch,
  DeskStats,
  EmptyState,
  HeroCard,
  InlineButton,
  Pills,
  RowButton,
  SearchField,
  StatTile,
  StatusChip,
} from '@lg/ui-tg';
import { Bell, BellOff, CircleAlert, Phone } from 'lucide-react';
import type { DebtorSort, DebtorSortKey } from '../../data/staff-debtors.js';
import { mayRemind, plain } from './debtor-row.js';
import type { DebtorsViewProps } from './debtors.js';

const c = t.debtors;
const d = t.deskTables;
const count = (text: string, n: number) => text.replace('{n}', String(n));
/** «Eng katta qarz birinchi» — jadvalning boshlangʻich tartibi. */
export const DEBT_FIRST: DebtorSort = { key: 'debt', dir: 'desc' };

/** Oʻquvchi: ism va eʼtibor belgilari (arxiv, cheki tekshiruvda, bugun eslatildi). */
function Who({ x }: { x: DebtorItem }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={x.name} size="sm" />
      <span className="flex min-w-0 flex-col items-start gap-0.5">
        <span className="text-base leading-snug font-semibold">{x.name}</span>
        {(x.receiptPending || x.remindedToday || x.archived) && (
          <span className="flex flex-wrap gap-1">
            {x.receiptPending && (
              <StatusChip tone="info" size="sm">
                {c.receiptPending}
              </StatusChip>
            )}
            {x.remindedToday && (
              <StatusChip tone="success" size="sm">
                {c.reminded}
              </StatusChip>
            )}
            {x.archived && (
              <StatusChip tone="muted" size="sm">
                {c.archived}
              </StatusChip>
            )}
          </span>
        )}
      </span>
    </span>
  );
}

const Late = ({ days }: { days: number }) => (
  <StatusChip tone={days > 30 ? 'danger' : days > 0 ? 'warning' : 'muted'}>
    {days > 0 ? count(c.days, days) : c.notDue}
  </StatusChip>
);

const Parent = ({ x }: { x: DebtorItem }) =>
  x.guardian ? (
    <a
      href={`tel:${x.guardian.phone}`}
      onClick={(e) => e.stopPropagation()}
      aria-label={`${c.call}: ${x.guardian.name}`}
      title={x.guardian.name}
      className="inline-flex items-center gap-2 whitespace-nowrap tabular-nums hover:text-link"
    >
      <Phone className="size-4 text-success" aria-hidden />
      {formatPhone(x.guardian.phone)}
    </a>
  ) : (
    <span className="text-text-muted">—</span>
  );

/** Eslatma (yoki nega yuborib boʻlmasligi) va «Toʻladi». */
function Actions({ x, p }: { x: DebtorItem; p: DebtorsViewProps }) {
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {p.canPay && mayRemind(x) ? (
        <button
          type="button"
          title={c.remind}
          aria-label={`${c.remind}: ${x.name}`}
          onClick={() => p.onRemind(x)}
          className="grid size-11 place-items-center rounded-xl text-link hover:bg-primary/10"
        >
          <Bell className="size-5" aria-hidden />
        </button>
      ) : (
        <span
          title={x.canRemind ? undefined : d.debtors.noBot}
          className="grid size-11 place-items-center text-text-muted/60"
        >
          {!x.canRemind && (
            <>
              <BellOff className="size-5" aria-hidden />
              <span className="sr-only">{d.debtors.noBot}</span>
            </>
          )}
        </span>
      )}
      {p.canPay && (
        <RowButton tone="soft" label={`${c.pay}: ${x.name}`} onClick={() => p.onPay(x)}>
          {c.pay}
        </RowButton>
      )}
    </span>
  );
}

function columns(p: DebtorsViewProps): DeskColumn<DebtorItem>[] {
  const group = (x: DebtorItem) => tidyLabel(x.group);
  return [
    { key: 'name', head: d.student, sort: 'asc', cell: (x) => <Who x={x} /> },
    {
      key: 'group',
      head: d.group,
      sort: 'asc',
      from: 'md',
      wrap: true,
      cell: group,
      below: group,
    },
    {
      key: 'overdue',
      head: d.debtors.late,
      sort: 'desc',
      from: 'sm',
      cell: (x) => <Late days={x.overdueDays} />,
      below: (x) => <Late days={x.overdueDays} />,
    },
    {
      key: 'parent',
      head: d.debtors.parent,
      from: 'lg',
      cell: (x) => <Parent x={x} />,
      below: (x) => <Parent x={x} />,
    },
    {
      key: 'debt',
      head: d.debtSum,
      sort: 'desc',
      align: 'right',
      cell: (x) => <b className="text-base text-danger tabular-nums">{plain(BigInt(x.debt))}</b>,
    },
    {
      key: 'act',
      head: '',
      align: 'right',
      action: true,
      cell: (x) => <Actions x={x} p={p} />,
    },
  ];
}

function Filters({ p }: { p: DebtorsViewProps }) {
  const { buckets } = p.data;
  const { filter } = p;
  const shown = DEBTOR_BUCKETS.filter((b) => b === 'all' || buckets[b] > 0 || b === filter.bucket);
  return (
    <DeskFilters>
      <DeskSearch>
        <SearchField
          value={filter.search}
          placeholder={c.search}
          clearLabel={c.clear}
          onChange={(search) => p.onFilter({ ...filter, search })}
        />
      </DeskSearch>
      {(shown.length > 2 || filter.bucket !== 'all') && (
        <Pills<DebtorBucket>
          label={c.bucketLabel}
          value={filter.bucket}
          options={shown.map((b) => ({ value: b, label: `${c.buckets[b]} ${buckets[b]}` }))}
          onChange={(bucket) => p.onFilter({ ...filter, bucket })}
        />
      )}
    </DeskFilters>
  );
}

function Stats({ data }: { data: DebtorsViewProps['data'] }) {
  return (
    <DeskStats>
      <HeroCard
        cells={[
          { key: 'sum', value: plain(data.total), label: c.owed },
          { key: 'n', value: String(data.count), label: c.people },
        ]}
      />
      <StatTile
        icon={CircleAlert}
        tone="red"
        value={String(data.buckets.d30)}
        label={d.debtors.overdueStat}
        danger={data.buckets.d30 > 0}
      />
      <StatTile
        icon={Phone}
        tone="green"
        value={String(data.unreachable)}
        label={d.debtors.unreachableStat}
      />
    </DeskStats>
  );
}

/** MS-08 kompyuterda: hamma qarzdor bitta jadvalda, tartib va jami — serverdan. */
export function DebtorsTable(p: DebtorsViewProps) {
  const remind = p.canPay ? p.remind : null;
  return (
    <DeskPage>
      <DeskHeader
        title={c.title}
        sub={remind && remind.already > 0 ? count(c.bulk.already, remind.already) : undefined}
      >
        {remind && remind.count > 0 && (
          <DeskButton icon={Bell} onClick={p.onRemindAll}>
            {count(c.remindAll, remind.count)}
          </DeskButton>
        )}
      </DeskHeader>
      <Stats data={p.data} />
      <Filters p={p} />
      <DataTable
        label={c.title}
        columns={columns(p)}
        rows={p.data.items}
        rowKey={(x) => x.id}
        sort={p.filter.sort ?? DEBT_FIRST}
        onSort={(s) =>
          p.onFilter({ ...p.filter, sort: { key: s.key as DebtorSortKey, dir: s.dir } })
        }
        onOpen={p.onCard}
        empty={<EmptyState title={c.empty} hint={c.emptyHint} />}
      />
      {p.onMore && <InlineButton onClick={p.onMore}>{c.more}</InlineButton>}
    </DeskPage>
  );
}
