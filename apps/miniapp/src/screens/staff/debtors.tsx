import { DEBTOR_BUCKETS, type DebtorBucket, type DebtorItem } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  EmptyState,
  FilterToggle,
  InlineButton,
  ListItem,
  MoneyText,
  SearchField,
  Section,
  Segmented,
  type SheetAction,
  StatusChip,
} from '@lg/ui-tg';
import { BellOff, Phone } from 'lucide-react';
import { useState } from 'react';
import type { DebtorFilter } from '../../data/staff-debtors.js';

const c = t.debtors;

const overdueText = (d: DebtorItem) =>
  d.overdueDays > 0 ? c.overdue.replace('{n}', String(d.overdueDays)) : c.notDue;

function DebtorRow({ d, onOpen }: { d: DebtorItem; onOpen: () => void }) {
  return (
    <ListItem
      title={<span className="text-lg font-semibold leading-snug">{d.name}</span>}
      subtitle={`${d.group} · ${overdueText(d)}`}
      meta={
        !d.canRemind && (
          <StatusChip tone="warning" size="sm" icon={<BellOff className="size-3" aria-hidden />}>
            {c.unreachable}
          </StatusChip>
        )
      }
      after={
        <span className="flex flex-col items-end gap-1">
          <MoneyText amount={BigInt(d.debt)} owed />
          {d.critical && <StatusChip tone="danger">{c.critical}</StatusChip>}
          {d.archived && <StatusChip tone="muted">{c.archived}</StatusChip>}
          {d.remindedToday && <StatusChip tone="muted">{c.reminded}</StatusChip>}
        </span>
      }
      chevron
      onClick={onOpen}
    />
  );
}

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

/** «Xabar bormaydi: 25» — bosilsa, faqat qo'ng'iroq qilinadiganlar qoladi (T-530). */
function UnreachableFilter({ p }: { p: DebtorsViewProps }) {
  const on = p.filter.unreachable === true;
  if (!on && p.unreachable === 0) return null;
  return (
    <div className="px-1">
      <FilterToggle
        label={c.unreachableCount.replace('{n}', String(p.unreachable))}
        on={on}
        onChange={(unreachable) => p.onFilter({ ...p.filter, unreachable })}
      />
    </div>
  );
}

/** Jami qarz va necha kishi (barcha sahifalar). */
function Total(p: { total: bigint; count: number }) {
  return (
    <p className="flex justify-between px-4 text-text-muted">
      <span>
        {c.total} · {c.people.replace('{n}', String(p.count))}
      </span>
      <MoneyText amount={p.total} owed className="font-semibold" />
    </p>
  );
}

export interface DebtorsViewProps {
  items: readonly DebtorItem[];
  total: bigint;
  /** Filtrdagi qarzdorlar soni (barcha sahifalar). */
  count: number;
  /** Shu filtrda eslatma yetib bormaydiganlar (T-530) — ularga qo'ng'iroq qilinadi. */
  unreachable: number;
  filter: DebtorFilter;
  canPay: boolean;
  onFilter: (f: DebtorFilter) => void;
  onCard: (d: DebtorItem) => void;
  onPay: (d: DebtorItem) => void;
  onRemind: (d: DebtorItem) => void;
  /** Yana bor bo'lsa. */
  onMore?: () => void;
}

/** MS-08 Qarzdorlar (T-132): filtr, qo'ng'iroq, eslatma, to'lov. */
export function DebtorsView(p: DebtorsViewProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = p.items.find((d) => d.id === openId);
  const close = () => setOpenId(null);
  const act = (label: string, run: (d: DebtorItem) => void): SheetAction => ({
    label,
    onSelect: () => {
      close();
      if (open) run(open);
    },
  });
  const actions = [
    ...(p.canPay ? [act(c.pay, p.onPay)] : []),
    ...(open?.canRemind && !open.remindedToday ? [act(c.remind, p.onRemind)] : []),
    act(c.card, p.onCard),
  ];
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{c.title}</h1>
      <Segmented<DebtorBucket>
        label={c.bucketLabel}
        value={p.filter.bucket}
        options={DEBTOR_BUCKETS.map((b) => ({ value: b, label: c.buckets[b] }))}
        onChange={(bucket) => p.onFilter({ ...p.filter, bucket })}
      />
      <SearchField
        value={p.filter.search}
        placeholder={c.search}
        clearLabel={c.clear}
        onChange={(search) => p.onFilter({ ...p.filter, search })}
      />
      <UnreachableFilter p={p} />
      {p.items.length === 0 ? (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      ) : (
        <>
          <Total total={p.total} count={p.count} />
          <Section>
            {p.items.map((d) => (
              <DebtorRow key={d.id} d={d} onOpen={() => setOpenId(d.id)} />
            ))}
          </Section>
          {p.onMore && <InlineButton onClick={p.onMore}>{c.more}</InlineButton>}
        </>
      )}
      <ActionSheet
        open={open !== undefined}
        title={open?.name}
        actions={actions}
        cancelLabel={c.cancel}
        onClose={close}
      >
        {open && <SheetInfo d={open} />}
      </ActionSheet>
    </main>
  );
}
