import { DEBTOR_BUCKETS, type DebtorBucket, type DebtorItem } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  EmptyState,
  FilterBar,
  HeroCard,
  InlineButton,
  Pills,
  SearchField,
  Section,
  type SheetAction,
} from '@lg/ui-tg';
import { Phone } from 'lucide-react';
import { useState } from 'react';
import type { DebtorFilter, DebtorsData } from '../../data/staff-debtors.js';
import { CallRow, DebtorRow, mayRemind, overdueText, plain } from './debtor-row.js';
import { DebtorsTable } from './debtors-table.js';
import { Pair } from './form-kit.js';
import { SoftButton } from './person-row.js';

const c = t.debtors;
const count = (text: string, n: number) => text.replace('{n}', String(n));
/** Shundan koʻp boʻlsa qidiruv chiqadi: 8 kishilik roʻyxatda u faqat joy oladi. */
const SEARCH_FROM = 10;

/** Qo'ng'iroq — havola (`tel:`), shuning uchun ActionSheet tugmasi emas. */
function SheetInfo({ d }: { d: DebtorItem }) {
  return (
    <div className="flex flex-col">
      <p className="px-4 py-3 text-center text-text">
        {overdueText(d)} · {formatMoney(BigInt(d.debt))}
      </p>
      {d.receiptPending && (
        <p className="px-4 pb-3 text-center text-sm text-warning">{c.receiptPending}</p>
      )}
      {!d.canRemind && <p className="px-4 pb-3 text-center text-sm text-warning">{c.noTelegram}</p>}
      {d.guardian && (
        <a
          href={`tel:${d.guardian.phone}`}
          className="flex min-h-12 items-center justify-center gap-2 border-t border-border text-base text-link"
        >
          <Phone className="size-5" aria-hidden />
          {c.call}: {d.guardian.name}
        </a>
      )}
    </div>
  );
}

export interface DebtorsViewProps {
  data: DebtorsData;
  filter: DebtorFilter;
  /** Toʻlov kiritish va eslatma yuborish (`payment.create`). */
  canPay: boolean;
  /** Eslatma ketadiganlar va bugun olganlar soni; `null` — hali hisoblanmoqda. */
  remind: { count: number; already: number } | null;
  onFilter: (f: DebtorFilter) => void;
  onCard: (d: DebtorItem) => void;
  onPay: (d: DebtorItem) => void;
  onRemind: (d: DebtorItem) => void;
  onRemindAll: () => void;
  /** Kompyuterda: qator kartani yonida ochadi, eslatma — qatorning oʻzida (tor panelda ismga joy qoladi). */
  desk?: { openId: string | undefined } | undefined;
  /** Yana bor bo'lsa. */
  onMore?: (() => void) | undefined;
  /** Kompyuterda roʻyxat butun enda — jadval (tafsilot ochilsa — ixcham qatorlar). */
  table?: boolean;
}

/** Muddatlar soni bilan; boʻshi chiqmaydi (tanlangani qoladi). */
function BucketPills({ p }: { p: DebtorsViewProps }) {
  const { buckets } = p.data;
  const shown = DEBTOR_BUCKETS.filter(
    (b) => b === 'all' || buckets[b] > 0 || b === p.filter.bucket,
  );
  if (shown.length <= 2 && p.filter.bucket === 'all') return null;
  return (
    <FilterBar label={c.bucketLabel}>
      <Pills<DebtorBucket>
        label={c.bucketLabel}
        value={p.filter.bucket}
        options={shown.map((b) => ({ value: b, label: `${c.buckets[b]} ${buckets[b]}` }))}
        onChange={(bucket) => p.onFilter({ ...p.filter, bucket })}
      />
    </FilterBar>
  );
}

function RemindAll({ p }: { p: DebtorsViewProps }) {
  if (!p.canPay || !p.remind) return null;
  const { count: n, already } = p.remind;
  return (
    <>
      {n > 0 && <SoftButton wide label={count(c.remindAll, n)} onClick={p.onRemindAll} />}
      {already > 0 && (
        <p className="px-1 text-sm text-text-muted">{count(c.bulk.already, already)}</p>
      )}
    </>
  );
}

interface ListProps {
  p: DebtorsViewProps;
  items: readonly DebtorItem[];
  onOpen: (d: DebtorItem) => void;
}

const InBot = ({ p, items, onOpen }: ListProps) =>
  items.length > 0 && (
    <Section title={count(c.inBot, p.data.count - p.data.unreachable)}>
      {items.map((d) => (
        <DebtorRow
          key={d.id}
          d={d}
          selected={d.id === p.desk?.openId}
          onOpen={() => onOpen(d)}
          onPay={p.canPay ? () => p.onPay(d) : undefined}
          onRemind={
            p.canPay && p.desk && !p.desk.openId && mayRemind(d) ? () => p.onRemind(d) : undefined
          }
        />
      ))}
    </Section>
  );

const ToCall = ({ p, items, onOpen }: ListProps) =>
  items.length > 0 && (
    <Section title={count(c.notInBot, p.data.unreachable)}>
      {items.map((d) => (
        <CallRow key={d.id} d={d} selected={d.id === p.desk?.openId} onOpen={() => onOpen(d)} />
      ))}
    </Section>
  );

/** Qator bosilganda: qoʻngʻiroq, toʻlov, bitta eslatma, kartochka. */
function DebtorSheet(v: { d: DebtorItem | undefined; p: DebtorsViewProps; onClose: () => void }) {
  const { d, p } = v;
  const act = (label: string, run: (x: DebtorItem) => void): SheetAction => ({
    label,
    onSelect: () => {
      v.onClose();
      if (d) run(d);
    },
  });
  const actions = [
    ...(p.canPay ? [act(c.pay, p.onPay)] : []),
    ...(p.canPay && d && mayRemind(d) ? [act(c.remind, p.onRemind)] : []),
    act(c.card, p.onCard),
  ];
  return (
    <ActionSheet
      open={d !== undefined}
      title={d?.name}
      actions={actions}
      cancelLabel={c.cancel}
      onClose={v.onClose}
    >
      {d && <SheetInfo d={d} />}
    </ActionSheet>
  );
}

/** Jami, qidiruv va muddat. */
function Head({ p }: { p: DebtorsViewProps }) {
  const { data, filter } = p;
  return (
    <>
      <HeroCard
        cells={[
          { key: 'sum', value: plain(data.total), label: c.owed },
          { key: 'n', value: String(data.count), label: c.people },
        ]}
      />
      {(filter.search !== '' || data.buckets.all > SEARCH_FROM) && (
        <SearchField
          value={filter.search}
          placeholder={c.search}
          clearLabel={c.clear}
          onChange={(search) => p.onFilter({ ...filter, search })}
        />
      )}
      <BucketPills p={p} />
    </>
  );
}

/**
 * MS-08 Qarzdorlar (T-132, T-561): jami, muddat, «N kishiga eslatish», botda borlar va yoʻqlar.
 * Kompyuterda botda yoʻqlar — oʻng ustunda; qator bosilsa oʻquvchi kartasi yonida ochiladi.
 */
export function DebtorsView(p: DebtorsViewProps) {
  return p.table ? <DebtorsTable {...p} /> : <DebtorsList {...p} />;
}

function DebtorsList(p: DebtorsViewProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { items } = p.data;
  const inBot = items.filter((d) => d.canRemind);
  const toCall = items.filter((d) => !d.canRemind);
  const onOpen = p.desk ? p.onCard : (d: DebtorItem) => setOpenId(d.id);
  const rows = { p, onOpen };
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{c.title}</h1>
      {items.length === 0 ? (
        <>
          <Head p={p} />
          <EmptyState title={c.empty} hint={c.emptyHint} />
        </>
      ) : (
        <Pair
          tight
          left={
            <>
              <Head p={p} />
              <RemindAll p={p} />
              <InBot {...rows} items={inBot} />
            </>
          }
          right={<ToCall {...rows} items={toCall} />}
        />
      )}
      {p.onMore && <InlineButton onClick={p.onMore}>{c.more}</InlineButton>}
      <DebtorSheet d={items.find((d) => d.id === openId)} p={p} onClose={() => setOpenId(null)} />
    </main>
  );
}
