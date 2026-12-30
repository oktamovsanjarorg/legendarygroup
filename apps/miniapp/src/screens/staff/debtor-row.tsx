import type { DebtorItem } from '@lg/contracts';
import { formatMoney, formatPhone, miniappMessages as t, tidyLabel } from '@lg/i18n';
import { ToneIcon } from '@lg/ui-tg';
import { Bell, Phone } from 'lucide-react';
import { PersonRow, SoftButton } from './person-row.js';

const c = t.debtors;
export const plain = (v: bigint) => formatMoney(v, { withCurrency: false });

export const overdueText = (d: DebtorItem) =>
  d.overdueDays > 0 ? c.overdue.replace('{n}', String(d.overdueDays)) : c.notDue;

const lineOf = (d: DebtorItem) =>
  [
    d.group && tidyLabel(d.group),
    overdueText(d),
    d.archived && c.archived,
    d.remindedToday && c.reminded,
  ]
    .filter(Boolean)
    .join(' · ');

/** «Gʻaniyeva Shahzoda · 46 kun oʻtdi — 1 600 000 [Toʻladi]». Moliya va Qarzdorlarda bir xil. */
export const DebtorRow = (p: {
  d: DebtorItem;
  onOpen: () => void;
  /** Toʻlov olish ruxsati yoʻq boʻlsa — berilmaydi. */
  onPay?: (() => void) | undefined;
  /** Bitta eslatma: kompyuterda qatorning oʻzida (telefonda — qator bosilganda). */
  onRemind?: (() => void) | undefined;
  selected?: boolean;
}) => (
  <PersonRow
    name={p.d.name}
    selected={p.selected}
    subtitle={lineOf(p.d)}
    tone="warning"
    onOpen={p.onOpen}
    end={
      <>
        <span className="text-base font-bold text-danger tabular-nums">
          {plain(BigInt(p.d.debt))}
        </span>
        <span className="flex gap-1.5 empty:hidden">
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
          {p.onPay && <SoftButton label={c.pay} aria={`${c.pay}: ${p.d.name}`} onClick={p.onPay} />}
        </span>
      </>
    }
  />
);

/** Eslatma yetib bormaydi — yonida qoʻngʻiroq tugmasi (`tel:`). */
export const CallRow = ({
  d,
  onOpen,
  selected,
}: {
  d: DebtorItem;
  onOpen: () => void;
  selected?: boolean;
}) => (
  <PersonRow
    name={d.name}
    selected={selected}
    subtitle={
      <>
        {[d.group && tidyLabel(d.group), d.archived && c.archived].filter(Boolean).join(' · ')}
        {' · '}
        <span className="font-bold whitespace-nowrap text-danger tabular-nums">
          {plain(BigInt(d.debt))}
        </span>
        {/* Kompyuterdan qoʻngʻiroq qilinmaydi — raqam koʻrinib tursin */}
        {d.guardian && (
          <span className="hidden whitespace-nowrap desk:inline">
            {' · '}
            {formatPhone(d.guardian.phone)}
          </span>
        )}
      </>
    }
    onOpen={onOpen}
    end={
      d.guardian && (
        <a
          href={`tel:${d.guardian.phone}`}
          aria-label={`${c.call}: ${d.name}`}
          className="active:opacity-70"
        >
          <ToneIcon icon={Phone} tone="green" />
        </a>
      )
    }
  />
);
