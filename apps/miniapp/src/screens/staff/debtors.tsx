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
import { CallRow, DebtorRow, overdueText, plain } from './debtor-row.js';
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
  canPay: boolean;
  /** Eslatma ketadiganlar va bugun olganlar soni; `null` — hali hisoblanmoqda. */
  remind: { count: number; already: number } | null;
  onFilter: (f: DebtorFilter) => void;
  onCard: (d: DebtorItem) => void;
  onPay: (d: DebtorItem) => void;
  onRemind: (d: DebtorItem) => void;
  onRemindAll: () => void;
  /** Yana bor bo'lsa. */
  onMore?: (() => void) | undefined;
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
  if (!p.remind) return null;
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

function Lists({ p, onOpen }: { p: DebtorsViewProps; onOpen: (id: string) => void }) {
  const { items, unreachable, count: all } = p.data;
  const inBot = items.filter((d) => d.canRemind);
  const toCall = items.filter((d) => !d.canRemind);
  return (
    <>
      {inBot.length > 0 && (
        <Section title={count(c.inBot, all - unreachable)}>
          {inBot.map((d) => (
            <DebtorRow
              key={d.id}
              d={d}
              onOpen={() => onOpen(d.id)}
              onPay={p.canPay ? () => p.onPay(d) : undefined}
            />
          ))}
        </Section>
      )}
      {toCall.length > 0 && (
        <Section title={count(c.notInBot, unreachable)}>
          {toCall.map((d) => (
            <CallRow key={d.id} d={d} onOpen={() => onOpen(d.id)} />
          ))}
        </Section>
      )}
      {p.onMore && <InlineButton onClick={p.onMore}>{c.more}</InlineButton>}
    </>
  );
}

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
  const canRemind = d?.canRemind && !d.remindedToday && !d.archived;
  const actions = [
    ...(p.canPay ? [act(c.pay, p.onPay)] : []),
    ...(canRemind ? [act(c.remind, p.onRemind)] : []),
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

/** MS-08 Qarzdorlar (T-132, T-561): jami, muddat, «N kishiga eslatish», botda borlar va yoʻqlar. */
export function DebtorsView(p: DebtorsViewProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, filter } = p;
  const searching = filter.search !== '';
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{c.title}</h1>
      <HeroCard
        cells={[
          { key: 'sum', value: plain(data.total), label: c.owed },
          { key: 'n', value: String(data.count), label: c.people },
        ]}
      />
      {(searching || data.buckets.all > SEARCH_FROM) && (
        <SearchField
          value={filter.search}
          placeholder={c.search}
          clearLabel={c.clear}
          onChange={(search) => p.onFilter({ ...filter, search })}
        />
      )}
      <BucketPills p={p} />
      {data.items.length === 0 ? (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      ) : (
        <>
          <RemindAll p={p} />
          <Lists p={p} onOpen={setOpenId} />
        </>
      )}
      <DebtorSheet
        d={data.items.find((d) => d.id === openId)}
        p={p}
        onClose={() => setOpenId(null)}
      />
    </main>
  );
}
