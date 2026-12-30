import type {
  PaymentHistory,
  PaymentHistoryItem,
  PaymentMethod,
  PaymentView,
  UnpaidItem,
} from '@lg/contracts';
import { formatDateTime, formatMoney, formatPeriod, miniappMessages as t, toYmd } from '@lg/i18n';
import {
  InlineButton,
  ListItem,
  MoneyText,
  Section,
  Segmented,
  type SortState,
  StatusChip,
  TextArea,
  useMainButton,
} from '@lg/ui-tg';
import { FileText, Undo2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { untilText } from '../../data/day-text.js';
import type { PaymentSort } from '../../data/staff-payments.js';
import { EmptyRow, Fields, InfoSection, Pair, Screen } from './form-kit.js';
import { PeriodBar } from './kit.js';
import { rangeText } from './pay-months.js';
import { PaymentsTable } from './payments-table.js';

const c = t.staffPayments;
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

/** Qisqa: toʻliq davr va chek raqami — toʻlov ichida (telefonda kesilib qolardi). */
function RowText({ i, prefix }: { i: PaymentHistoryItem; prefix: string }) {
  const paidAt = new Date(i.paidAt);
  const kind = i.kind === 'payment' ? t.staffPay.methods[i.method] : c.kinds[i.kind];
  return (
    <>
      {`${prefix}${formatDateTime(paidAt)} · ${kind}`}
      {i.coversUntil && (
        <>
          {' · '}
          <span className="whitespace-nowrap">{untilText(i.coversUntil, toYmd(paidAt))}</span>
        </>
      )}
    </>
  );
}

export type PaymentTab = 'paid' | 'unpaid' | 'cancelled';
const TABS = ['paid', 'unpaid', 'cancelled'] as const satisfies readonly PaymentTab[];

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

const SumCard = (p: { label: string; amount: bigint }) => (
  <div className="flex items-center justify-between rounded-xl bg-bg p-4 desk:border desk:border-border">
    <span className="text-sm text-text-muted">{p.label}</span>
    <MoneyText amount={p.amount} className="text-xl font-bold" />
  </div>
);

function UnpaidRows(p: Pick<PaymentsViewProps, 'unpaid' | 'onPay'>) {
  if (p.unpaid.length === 0) return <EmptyRow text={c.emptyUnpaid} />;
  return (
    <Section columns>
      {p.unpaid.map((i) => (
        <ListItem
          key={`${i.studentId}-${i.group}`}
          title={<span className="text-lg font-semibold leading-snug">{i.student}</span>}
          subtitle={i.group}
          after={<MoneyText amount={BigInt(i.remaining)} className="font-semibold" />}
          chevron={p.onPay !== undefined}
          onClick={p.onPay ? () => p.onPay?.({ id: i.studentId, name: i.student }) : undefined}
        />
      ))}
    </Section>
  );
}

function HistoryRows(p: PaymentsViewProps) {
  const cancelledTab = p.tab === 'cancelled';
  if (p.items.length === 0) return <EmptyRow text={cancelledTab ? c.emptyCancelled : c.empty} />;
  return (
    <Section columns>
      {p.items.map((i) => (
        <ListItem
          key={i.id}
          selected={i.id === p.openId}
          title={i.student}
          subtitle={<RowText i={i} prefix={cancelledTab ? `${cancelledRow(i)} · ` : ''} />}
          after={<MoneyText amount={BigInt(i.amount)} />}
          onClick={() => p.onOpen(i.id)}
        />
      ))}
    </Section>
  );
}

/** MS-24 Toʻlovlar tarixi: toʻlaganlar · toʻlamaganlar · bekor qilinganlar (oy boʻyicha). */
export function PaymentsView(p: PaymentsViewProps) {
  // Jadvaldan yuqorida: toʻlov yonida ochilib yopilganda ham tartib qoladi.
  const [unpaidSort, setUnpaidSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  if (p.table) return <PaymentsTable {...p} unpaidSort={unpaidSort} onUnpaidSort={setUnpaidSort} />;
  return (
    <Screen title={c.title}>
      <Pair
        left={
          <>
            <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
            <Segmented<PaymentTab>
              label={c.tabsLabel}
              value={p.tab}
              options={TABS.map((v) => ({ value: v, label: `${c.tabs[v]} ${p.counts[v]}` }))}
              onChange={p.onTab}
            />
          </>
        }
        right={<Totals {...p} />}
      />
      {p.tab === 'unpaid' ? <UnpaidRows {...p} /> : <HistoryRows {...p} />}
      {p.tab !== 'unpaid' && p.hasMore && (
        <InlineButton onClick={() => !p.loadingMore && p.onMore()}>{c.more}</InlineButton>
      )}
    </Screen>
  );
}

/** Usul va jami tushum; «Toʻlamaganlar»da — qolgan qarz; bekor qilinganlarda yoʻq. */
function Totals(p: PaymentsViewProps) {
  if (p.tab === 'unpaid')
    return p.unpaid.length > 0 && <SumCard label={c.remaining} amount={p.unpaidTotal} />;
  if (p.tab === 'cancelled') return null;
  return (
    <>
      <Segmented
        label={c.method}
        value={p.method ?? ALL}
        options={[
          { value: ALL, label: c.allMethods },
          ...METHODS.map((m) => ({ value: m, label: t.staffPay.methods[m] })),
        ]}
        onChange={(v) => p.onMethod(v === ALL ? null : (v as PaymentMethod))}
      />
      <SumCard label={c.net} amount={p.total} />
    </>
  );
}

function Actions(p: Pick<PaymentViewProps, 'v' | 'onReceipt' | 'onReverse' | 'onStudent'>) {
  return (
    <Section>
      <ListItem
        before={<UserRound className="size-5" aria-hidden />}
        title={p.v.studentName}
        subtitle={c.student}
        chevron
        onClick={p.onStudent}
      />
      {p.v.receiptNumber && (
        <ListItem
          before={<FileText className="size-5" aria-hidden />}
          title={c.openReceipt}
          onClick={p.onReceipt}
        />
      )}
      {p.onReverse && (
        <ListItem
          before={<Undo2 className="size-5 text-danger" aria-hidden />}
          title={<span className="text-danger">{c.reverse}</span>}
          chevron
          onClick={p.onReverse}
        />
      )}
    </Section>
  );
}

export interface PaymentViewProps {
  v: PaymentView;
  onStudent: () => void;
  onReceipt: () => void;
  /** Musbat, bekor qilinmagan toʻlov va ruxsat bor. */
  onReverse?: () => void;
}

/** MS-24a Toʻlov tafsiloti (FR-PAY-6/8/9). */
export function PaymentDetailView(p: PaymentViewProps) {
  const { v } = p;
  return (
    <Screen title={c.kinds[v.kind]} subtitle={formatDateTime(new Date(v.paidAt))}>
      <div className="flex items-center justify-between rounded-xl bg-bg p-4">
        <MoneyText amount={BigInt(v.amount)} className="text-2xl font-bold" />
        {v.reversed && <StatusChip tone="danger">{c.cancelled}</StatusChip>}
      </div>
      {v.reversed && (
        <p className="rounded-xl bg-danger-bg p-4 text-sm text-danger">
          {c.reversedAt.replace('{time}', formatDateTime(new Date(v.reversed.at)))}
          <br />
          {v.reversed.reason}
        </p>
      )}
      <InfoSection
        items={[
          { label: c.coverage, value: coverText(v) },
          { label: c.method, value: t.staffPay.methods[v.method] },
          { label: c.receipt, value: v.receiptNumber },
          {
            label: c.by,
            value: [v.createdBy, v.viaSubmission && c.viaSubmission].filter(Boolean).join(' · '),
          },
        ]}
      />
      {v.allocations.length > 0 && (
        <Section title={c.allocation}>
          {v.allocations.map((a) => (
            <ListItem
              key={a.period}
              title={formatPeriod(a.period)}
              after={<MoneyText amount={BigInt(a.amount)} />}
            />
          ))}
        </Section>
      )}
      <Actions {...p} />
    </Screen>
  );
}

/** Storno: sabab majburiy; bugungi boʻlmasa — Directorga soʻrov. */
export function ReverseView(p: {
  v: Pick<PaymentView, 'amount' | 'studentName' | 'canReverseNow'>;
  saving: boolean;
  onSave: (reason: string) => void;
}) {
  const [text, setText] = useState('');
  const reason = text.trim();
  useMainButton({
    text: p.v.canReverseNow ? c.doReverse : c.sendRequest,
    disabled: reason.length < 3,
    loading: p.saving,
    onClick: () => p.onSave(reason),
  });
  return (
    <Screen
      title={c.reverseTitle}
      subtitle={`${p.v.studentName} · ${formatMoney(BigInt(p.v.amount))}`}
    >
      <Fields footer={p.v.canReverseNow ? c.reverseHint : c.reverseRequestHint}>
        <TextArea
          label={c.reason}
          rows={3}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Fields>
    </Screen>
  );
}
