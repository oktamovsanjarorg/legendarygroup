import type { DebtorItem } from '@lg/contracts';
import { formatMoney, formatPhone, miniappMessages as t, tidyLabel } from '@lg/i18n';
import { Avatar, ToneIcon, useWide } from '@lg/ui-tg';
import { Bell, Phone } from 'lucide-react';
import type { ReactNode } from 'react';

const c = t.debtors;
export const plain = (v: bigint) => formatMoney(v, { withCurrency: false });

/** Bitta eslatma: botga yetib boradi, bugun hali yuborilmagan, arxivda emas. */
export const mayRemind = (d: DebtorItem) => d.canRemind && !d.remindedToday && !d.archived;

export const overdueText = (d: DebtorItem) =>
  d.overdueDays > 0 ? c.overdue.replace('{n}', String(d.overdueDays)) : c.notDue;

const lineOf = (d: DebtorItem) =>
  [
    d.receiptPending && c.receiptPending,
    d.group && tidyLabel(d.group),
    d.overdueDays > 0 ? c.days.replace('{n}', String(d.overdueDays)) : c.notDue,
    d.archived && c.archived,
    d.remindedToday && c.reminded,
  ]
    .filter(Boolean)
    .join(' · ');

const PILL = 'rounded-[10px] bg-primary/10 px-3 py-1.5 text-sm font-semibold leading-5';

/**
 * Qarzdor qatori — Moliya va Qarzdorlarda bir xil: 1-qatorda ism va summa, 2-qatorda izoh va amal.
 * Qatorning oʻzi bitta tugma; amallar uning ustida (tugma ichida tugma boʻlmaydi), ularning joyini
 * 2-qatordagi koʻrinmas nusxa (`space`) egallab turadi — yozuv kattalashsa ham ustma-ust tushmaydi.
 */
function Row(p: {
  d: DebtorItem;
  line: ReactNode;
  onOpen: () => void;
  selected?: boolean | undefined;
  actions?: ReactNode;
  space?: ReactNode;
}) {
  return (
    <li
      className={`relative transition-colors ${p.selected ? 'bg-primary/10' : 'hover:bg-surface'}`}
    >
      <button
        type="button"
        aria-current={p.selected || undefined}
        onClick={p.onOpen}
        className="flex min-h-16 w-full items-center gap-3 px-3.5 py-2 text-left active:opacity-70"
      >
        <Avatar name={p.d.name} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          {/* Familiya sigʻmasa summa pastga tushadi — soʻz oʻrtasidan uzilmaydi */}
          <span className="flex flex-wrap items-start gap-x-2">
            {/* `line-clamp` ichkarida: tashqaridagining eng kichik eni — eng uzun soʻz */}
            <span className="max-w-full grow basis-0">
              <span className="line-clamp-2 text-base leading-snug font-semibold break-words text-text">
                {p.d.name}
              </span>
            </span>
            <span className="ml-auto shrink-0 text-base leading-snug font-bold text-danger tabular-nums">
              {plain(BigInt(p.d.debt))}
            </span>
          </span>
          <span className="flex min-h-8 flex-wrap items-center gap-x-2">
            <span className="min-w-0 grow basis-[8em] text-sm break-words text-warning">
              {p.line}
            </span>
            {p.space && (
              <span
                aria-hidden
                className="invisible ml-auto flex min-h-8 shrink-0 items-center gap-1.5"
              >
                {p.space}
              </span>
            )}
          </span>
        </span>
      </button>
      {p.actions && <span className="absolute right-3.5 bottom-0.5 flex gap-1.5">{p.actions}</span>}
    </li>
  );
}

export const DebtorRow = (p: {
  d: DebtorItem;
  onOpen: () => void;
  /** Toʻlov olish ruxsati yoʻq boʻlsa — berilmaydi. */
  onPay?: (() => void) | undefined;
  /** Bitta eslatma: kompyuterda qatorning oʻzida (telefonda — qator bosilganda). */
  onRemind?: (() => void) | undefined;
  selected?: boolean;
  /** Kompyuterda summa va tugma bir qatorda (direktor Moliyasi); administratornikiga tegilmaydi. */
  inline?: boolean;
}) => {
  const wide = useWide();
  return p.inline && wide ? <InlineRow {...p} /> : <StackedRow {...p} />;
};

function InlineRow(p: {
  d: DebtorItem;
  onOpen: () => void;
  onPay?: (() => void) | undefined;
  selected?: boolean;
}) {
  return (
    <li
      className={`flex items-center gap-3 pr-3.5 transition-colors ${p.selected ? 'bg-primary/10' : 'hover:bg-surface'}`}
    >
      <button
        type="button"
        aria-current={p.selected || undefined}
        onClick={p.onOpen}
        className="flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pl-3.5 text-left"
      >
        <Avatar name={p.d.name} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base leading-snug font-semibold break-words text-text">
            {p.d.name}
          </span>
          <span className="text-sm break-words text-warning">{lineOf(p.d)}</span>
        </span>
        <span className="shrink-0 text-base font-bold text-danger tabular-nums">
          {plain(BigInt(p.d.debt))}
        </span>
      </button>
      {p.onPay && (
        <button
          type="button"
          aria-label={`${c.pay}: ${p.d.name}`}
          onClick={p.onPay}
          className={`${PILL} min-h-11 shrink-0 text-link hover:bg-primary/20`}
        >
          {c.pay}
        </button>
      )}
    </li>
  );
}

const StackedRow = (p: {
  d: DebtorItem;
  onOpen: () => void;
  onPay?: (() => void) | undefined;
  onRemind?: (() => void) | undefined;
  selected?: boolean;
}) => (
  <Row
    d={p.d}
    line={lineOf(p.d)}
    selected={p.selected}
    onOpen={p.onOpen}
    space={
      (p.onRemind || p.onPay) && (
        <>
          {p.onRemind && <span className="w-11" />}
          {p.onPay && <span className={PILL}>{c.pay}</span>}
        </>
      )
    }
    actions={
      (p.onRemind || p.onPay) && (
        <>
          {p.onRemind && (
            <button
              type="button"
              title={c.remind}
              aria-label={`${c.remind}: ${p.d.name}`}
              onClick={p.onRemind}
              className="grid size-11 place-items-center rounded-xl text-link transition-colors hover:bg-primary/10 active:opacity-70"
            >
              <Bell className="size-5" aria-hidden />
            </button>
          )}
          {p.onPay && (
            // Koʻrinishi ixcham, bosiladigan joy — 44 px
            <button
              type="button"
              aria-label={`${c.pay}: ${p.d.name}`}
              onClick={p.onPay}
              className="flex min-h-11 items-center text-link active:opacity-70"
            >
              <span className={`${PILL} transition-colors hover:bg-primary/20`}>{c.pay}</span>
            </button>
          )}
        </>
      )
    }
  />
);

/** Eslatma yetib bormaydi — amal oʻrnida qoʻngʻiroq tugmasi (`tel:`). */
export const CallRow = ({
  d,
  onOpen,
  selected,
}: {
  d: DebtorItem;
  onOpen: () => void;
  selected?: boolean;
}) => (
  <Row
    d={d}
    selected={selected}
    onOpen={onOpen}
    line={
      <>
        {lineOf(d)}
        {/* Kompyuterdan qoʻngʻiroq qilinmaydi — raqam koʻrinib tursin */}
        {d.guardian && (
          <span className="hidden whitespace-nowrap desk:inline">
            {' · '}
            {formatPhone(d.guardian.phone)}
          </span>
        )}
      </>
    }
    space={d.guardian && <span className="w-11" />}
    actions={
      d.guardian && (
        <a
          href={`tel:${d.guardian.phone}`}
          aria-label={`${c.call}: ${d.name}`}
          className="grid size-11 place-items-center active:opacity-70"
        >
          <ToneIcon icon={Phone} tone="green" />
        </a>
      )
    }
  />
);
