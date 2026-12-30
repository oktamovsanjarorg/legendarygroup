import type { PaymentHistoryItem, PaymentMethod } from '@lg/contracts';
import { capitalize, formatDateTime, formatYmd, miniappMessages as t, monthName } from '@lg/i18n';
import {
  DataTable,
  DeskButton,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskStats,
  EmptyState,
  FilterSelect,
  HeroCard,
  type IconTone,
  InlineButton,
  MonthSwitch,
  Pills,
  StatTile,
  TONE_COLORS,
} from '@lg/ui-tg';
import { Banknote, Building2, CreditCard, HandCoins, type LucideIcon, Plus } from 'lucide-react';
import { plain } from './debtor-row.js';
import { Unpaid, type UnpaidSort, Who } from './payments-unpaid.js';
import { cancelledRow, METHODS, type PaymentsViewProps, type PaymentTab } from './payments.js';

const c = t.staffPayments;
const d = t.deskTables.payments;
const ALL = 'all';
const HOW: Record<PaymentMethod, { icon: LucideIcon; tone: IconTone }> = {
  cash: { icon: Banknote, tone: 'green' },
  card: { icon: CreditCard, tone: 'blue' },
  bank: { icon: Building2, tone: 'violet' },
  other: { icon: HandCoins, tone: 'slate' },
};
const TABS: readonly PaymentTab[] = ['paid', 'unpaid', 'cancelled'];

/** «‹ Dekabr ›»; boshqa yil — yili bilan. */
function Month(p: PaymentsViewProps) {
  const name = capitalize(monthName(p.period));
  const year = p.period.slice(0, 4);
  return (
    <div className="rounded-2xl border border-border">
      <MonthSwitch
        label={year === p.current.slice(0, 4) ? name : `${name} ${year}`}
        prevLabel={t.staffKit.prevMonth}
        nextLabel={t.staffKit.nextMonth}
        nextDisabled={p.period >= p.current}
        onStep={p.onStep}
      />
    </div>
  );
}

/** Jami: sof tushum va usullar (yoki «Toʻlamaganlar»da qolgan qarz) — hammasi serverdan. */
function Stats(p: PaymentsViewProps) {
  if (p.tab === 'cancelled') return null;
  if (p.tab === 'unpaid')
    return (
      <DeskStats>
        <HeroCard
          cells={[
            { key: 's', value: plain(p.unpaidTotal), label: d.remaining },
            {
              key: 'n',
              value: String(new Set(p.unpaid.map((u) => u.studentId)).size),
              label: d.remainingCount,
            },
          ]}
        />
      </DeskStats>
    );
  const by = p.byMethod;
  const shown = METHODS.filter((m) => m !== 'other' || (by && by.other !== '0'));
  return (
    <DeskStats>
      <HeroCard
        cells={[
          { key: 's', value: plain(p.total), label: d.paid },
          { key: 'n', value: String(p.counts.paid), label: d.count },
        ]}
      />
      {by &&
        shown.map((m) => (
          <StatTile
            key={m}
            icon={HOW[m].icon}
            tone={HOW[m].tone}
            value={plain(BigInt(by[m]))}
            label={t.staffPay.methods[m]}
          />
        ))}
    </DeskStats>
  );
}

function Filters(p: PaymentsViewProps) {
  return (
    <DeskFilters>
      <Pills<PaymentTab>
        label={c.tabsLabel}
        value={p.tab}
        options={TABS.map((v) => ({ value: v, label: `${c.tabs[v]} ${p.counts[v]}` }))}
        onChange={p.onTab}
      />
      {p.tab !== 'unpaid' && (
        <span className="ml-auto [&>label]:h-11 [&>label]:text-[15px]">
          <FilterSelect
            label={d.method}
            icon={CreditCard}
            value={p.method ?? ALL}
            defaultValue={ALL}
            options={[
              { value: ALL, label: d.allMethods },
              ...METHODS.map((m) => ({ value: m, label: t.staffPay.methods[m] })),
            ]}
            onChange={(v) => p.onMethod(v === ALL ? null : (v as PaymentMethod))}
          />
        </span>
      )}
    </DeskFilters>
  );
}

const Method = ({ i }: { i: PaymentHistoryItem }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap">
    <span
      aria-hidden
      className="size-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: TONE_COLORS[HOW[i.method].tone] }}
    />
    {i.kind === 'payment' ? t.staffPay.methods[i.method] : c.kinds[i.kind]}
  </span>
);

function PaidAt({ iso }: { iso: string }) {
  const [day, time] = formatDateTime(new Date(iso)).split(' ');
  return (
    <span className="whitespace-nowrap tabular-nums">
      {day} <span className="text-text-muted">{time}</span>
    </span>
  );
}

const until = (i: PaymentHistoryItem) => (i.coversUntil ? formatYmd(i.coversUntil) : '—');

function historyColumns(cancelled: boolean): DeskColumn<PaymentHistoryItem>[] {
  return [
    { key: 'name', head: t.deskTables.student, sort: 'asc', cell: (i) => <Who name={i.student} /> },
    {
      key: 'date',
      head: d.date,
      sort: 'desc',
      from: 'sm',
      cell: (i) => <PaidAt iso={i.paidAt} />,
      below: (i) => <PaidAt iso={i.paidAt} />,
    },
    {
      key: 'method',
      head: d.method,
      from: 'md',
      cell: (i) => <Method i={i} />,
      below: (i) => <Method i={i} />,
    },
    cancelled
      ? {
          key: 'cancel',
          head: d.cancelled,
          from: 'lg',
          wrap: true,
          cell: cancelledRow,
          below: cancelledRow,
        }
      : {
          key: 'until',
          head: d.until,
          from: 'lg',
          cell: until,
          below: (i) => i.coversUntil && `${d.until}: ${until(i)}`,
        },
    {
      key: 'receipt',
      head: d.receipt,
      from: 'xl',
      cell: (i) => <span className="text-link tabular-nums">{i.receiptNumber ?? '—'}</span>,
      below: (i) => i.receiptNumber,
    },
    {
      key: 'amount',
      head: d.sum,
      sort: 'desc',
      align: 'right',
      cell: (i) => <b className="text-base tabular-nums">{plain(BigInt(i.amount))}</b>,
    },
  ];
}

function History(p: PaymentsViewProps) {
  const cancelled = p.tab === 'cancelled';
  return (
    <>
      <DataTable
        label={c.title}
        columns={historyColumns(cancelled)}
        rows={p.items}
        rowKey={(i) => i.id}
        sort={p.sort ?? null}
        onSort={(s) => p.onSort?.({ key: s.key as 'date' | 'name' | 'amount', dir: s.dir })}
        onOpen={(i) => p.onOpen(i.id)}
        selectedKey={p.openId}
        empty={<EmptyState title={cancelled ? c.emptyCancelled : c.empty} />}
      />
      {p.hasMore && (
        <InlineButton onClick={() => !p.loadingMore && p.onMore()}>{c.more}</InlineButton>
      )}
    </>
  );
}

/** MS-24 kompyuterda: sana, usul, muddat, chek va summa — alohida ustunlarda. */
export function PaymentsTable(p: PaymentsViewProps & UnpaidSort) {
  return (
    <DeskPage>
      <DeskHeader title={c.title}>
        <Month {...p} />
        {p.onNew && (
          <DeskButton icon={Plus} onClick={p.onNew}>
            {d.enter}
          </DeskButton>
        )}
      </DeskHeader>
      <Stats {...p} />
      <Filters {...p} />
      {p.tab === 'unpaid' ? <Unpaid {...p} /> : <History {...p} />}
    </DeskPage>
  );
}
