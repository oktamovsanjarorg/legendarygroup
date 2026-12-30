import type { PaymentHistory, PaymentHistoryItem, PaymentMethod, UnpaidItem } from '@lg/contracts';
import { capitalize, formatDateTime, miniappMessages as t, monthName, toYmd } from '@lg/i18n';
import {
  Avatar,
  HeroCard,
  InlineButton,
  ListItem,
  MonthSwitch,
  PillChoice,
  Section,
  type SortState,
} from '@lg/ui-tg';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import type { PaymentSort } from '../../data/staff-payments.js';
import { EmptyRow, Screen } from './form-kit.js';
import { Amount, sum } from './money-kit.js';
import { rangeText } from './pay-months.js';
import { PaymentsTable } from './payments-table.js';

const c = t.staffPayments;
const m = t.studentMoney;
const ALL = 'all';
export const METHODS = [
  'cash',
  'card',
  'bank',
  'other',
] as const satisfies readonly PaymentMethod[];

/** BR-40: «01.12.2026 — 31.12.2026»; eski to'lovlarda — yo'q. */
export const coverText = (x: { coversFrom: string | null; coversUntil: string | null }) =>
  x.coversFrom && x.coversUntil ? rangeText({ from: x.coversFrom, until: x.coversUntil }) : null;

/** «yanvar uchun», «dekabr–yanvar uchun». */
function monthsText(i: PaymentHistoryItem): string | null {
  if (!i.coversFrom || !i.coversUntil) return null;
  const [from, to] = [monthName(i.coversFrom), monthName(i.coversUntil)];
  return m.forPeriod.replace('{months}', from === to ? from : `${from}–${to}`);
}

export type PaymentTab = 'paid' | 'unpaid' | 'cancelled';

export interface PaymentsViewProps {
  period: string;
  current: string;
  method: PaymentMethod | null;
  tab: PaymentTab;
  /** Kompyuterda yonida ochiq turgan toʻlov. */
  openId?: string | undefined;
  counts: Record<PaymentTab, number>;
  total: bigint;
  items: readonly PaymentHistoryItem[];
  unpaid: readonly UnpaidItem[];
  unpaidTotal: bigint;
  hasMore: boolean;
  loadingMore: boolean;
  /** Bugun (`YYYY-MM-DD`) — kun sarlavhalari uchun. */
  today: string;
  onStep: (step: -1 | 1) => void;
  onMethod: (m: PaymentMethod | null) => void;
  onTab: (tab: PaymentTab) => void;
  onOpen: (id: string) => void;
  /** Toʻlov oynasi (ruxsat boʻlsa). */
  onPay?: ((who: { id: string; name: string }) => void) | undefined;
  onMore: () => void;
  /** Kompyuterda roʻyxat butun enda — jadval. */
  table?: boolean;
  sort?: PaymentSort | undefined;
  onSort?: ((s: PaymentSort) => void) | undefined;
  /** Usul boʻyicha jami (shu oy, usul tanlovidan qatʼi nazar). */
  byMethod?: PaymentHistory['byMethod'] | undefined;
  /** «Toʻlov kiritish» (ruxsat boʻlsa). */
  onNew?: (() => void) | undefined;
}

export const cancelledRow = (i: PaymentHistoryItem) =>
  [
    i.cancelledAt && c.cancelledOn.replace('{time}', formatDateTime(new Date(i.cancelledAt))),
    i.cancelReason,
  ]
    .filter(Boolean)
    .join(' · ');

function rowText(i: PaymentHistoryItem, cancelledTab: boolean): string {
  const kind = i.kind === 'payment' ? t.staffPay.methods[i.method] : c.kinds[i.kind];
  return [cancelledTab ? cancelledRow(i) : null, kind, monthsText(i)].filter(Boolean).join(' · ');
}

function UnpaidRows(p: Pick<PaymentsViewProps, 'unpaid' | 'onPay'>) {
  if (p.unpaid.length === 0) return <EmptyRow text={c.emptyUnpaid} />;
  return (
    <Section columns>
      {p.unpaid.map((i) => (
        <ListItem
          key={`${i.studentId}-${i.group}`}
          before={<Avatar name={i.student} />}
          title={i.student}
          subtitle={i.group}
          after={<Amount value={BigInt(i.remaining)} />}
          chevron={p.onPay !== undefined}
          onClick={p.onPay ? () => p.onPay?.({ id: i.studentId, name: i.student }) : undefined}
        />
      ))}
    </Section>
  );
}

/** Ketma-ket kelgan bir kunlik yozuvlar; boshqa tartibda (summa, ism) — bitta roʻyxat. */
function byDay(items: readonly PaymentHistoryItem[], grouped: boolean) {
  const days: { day: string; items: PaymentHistoryItem[] }[] = [];
  for (const i of items) {
    const day = grouped ? toYmd(new Date(i.paidAt)) : '';
    const last = days.at(-1);
    if (last?.day === day) last.items.push(i);
    else days.push({ day, items: [i] });
  }
  return days;
}

function dayTitle(day: string, today: string): string {
  if (day === today) return m.today;
  return capitalize(dayText(day, today));
}

function HistoryRows(p: PaymentsViewProps) {
  const cancelledTab = p.tab === 'cancelled';
  if (p.items.length === 0) return <EmptyRow text={cancelledTab ? c.emptyCancelled : c.empty} />;
  const grouped = (p.sort?.key ?? 'date') === 'date';
  return byDay(p.items, grouped).map(({ day, items }) => (
    <Section key={day || items[0]?.id} title={day ? dayTitle(day, p.today) : undefined} columns>
      {items.map((i) => (
        <ListItem
          key={i.id}
          selected={i.id === p.openId}
          before={<Avatar name={i.student} />}
          title={i.student}
          subtitle={rowText(i, cancelledTab)}
          after={<Amount value={BigInt(i.amount)} />}
          onClick={() => p.onOpen(i.id)}
        />
      ))}
    </Section>
  ));
}

/** Oy jami: tushgani (usul tanlansa — shu usulda) yoki toʻlamaganlarda qolgan qarz. */
function Totals(p: PaymentsViewProps) {
  if (p.tab === 'cancelled') return null;
  const unpaid = p.tab === 'unpaid';
  return (
    <HeroCard
      cells={[
        {
          key: 'sum',
          value: sum(unpaid ? p.unpaidTotal : p.total),
          label: unpaid ? m.remaining : m.income,
        },
        {
          key: 'count',
          value: String(unpaid ? p.counts.unpaid : p.counts.paid),
          label: unpaid ? m.students : m.payments,
        },
      ]}
    />
  );
}

type Filter = typeof ALL | PaymentMethod | 'unpaid' | 'cancelled';

function Filters(p: PaymentsViewProps) {
  const value: Filter = p.tab === 'paid' ? (p.method ?? ALL) : p.tab;
  const options: { value: Filter; label: string }[] = [
    { value: ALL, label: c.allMethods },
    // «Boshqa» — faqat shu oyda shunday toʻlov boʻlsa.
    ...METHODS.filter(
      (v) => v !== 'other' || value === v || (p.byMethod?.other ?? '0') !== '0',
    ).map((v) => ({ value: v, label: t.staffPay.methods[v] })),
    { value: 'unpaid', label: m.unpaidTab.replace('{n}', String(p.counts.unpaid)) },
    { value: 'cancelled', label: m.cancelledTab.replace('{n}', String(p.counts.cancelled)) },
  ];
  const pick = (v: Filter | null) => {
    // Tanlangani qayta bosilsa — «Hammasi».
    const next = v ?? ALL;
    if (next === 'unpaid' || next === 'cancelled') return p.onTab(next);
    p.onTab('paid');
    p.onMethod(next === ALL ? null : next);
  };
  return <PillChoice label={c.tabsLabel} value={value} options={options} onChange={pick} />;
}

/** MS-24 Toʻlovlar tarixi: oy, jami, filtr, kunlarga ajratilgan roʻyxat. */
export function PaymentsView(p: PaymentsViewProps) {
  // Jadvaldan yuqorida: toʻlov yonida ochilib yopilganda ham tartib qoladi.
  const [unpaidSort, setUnpaidSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  if (p.table) return <PaymentsTable {...p} unpaidSort={unpaidSort} onUnpaidSort={setUnpaidSort} />;
  const month = capitalize(monthName(p.period));
  return (
    <Screen
      title={c.title}
      action={
        <MonthSwitch
          label={
            p.period.slice(0, 4) === p.current.slice(0, 4)
              ? month
              : `${month} ${p.period.slice(0, 4)}`
          }
          prevLabel={t.staffKit.prevMonth}
          nextLabel={t.staffKit.nextMonth}
          nextDisabled={p.period >= p.current}
          onStep={p.onStep}
        />
      }
    >
      <Totals {...p} />
      <Filters {...p} />
      {p.tab === 'unpaid' ? <UnpaidRows {...p} /> : <HistoryRows {...p} />}
      {p.tab !== 'unpaid' && p.hasMore && (
        <InlineButton onClick={() => !p.loadingMore && p.onMore()}>{c.more}</InlineButton>
      )}
    </Screen>
  );
}
