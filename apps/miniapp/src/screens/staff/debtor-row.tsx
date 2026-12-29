import type { DebtorItem } from '@lg/contracts';
import { formatMoney, miniappMessages as t, tidyLabel } from '@lg/i18n';
import { ToneIcon } from '@lg/ui-tg';
import { Phone } from 'lucide-react';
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
}) => (
  <PersonRow
    name={p.d.name}
    subtitle={lineOf(p.d)}
    tone="warning"
    onOpen={p.onOpen}
    end={
      <>
        <span className="text-base font-bold text-danger tabular-nums">
          {plain(BigInt(p.d.debt))}
        </span>
        {p.onPay && <SoftButton label={c.pay} aria={`${c.pay}: ${p.d.name}`} onClick={p.onPay} />}
      </>
    }
  />
);

/** Eslatma yetib bormaydi — yonida qoʻngʻiroq tugmasi (`tel:`). */
export const CallRow = ({ d, onOpen }: { d: DebtorItem; onOpen: () => void }) => (
  <PersonRow
    name={d.name}
    subtitle={
      <>
        {[d.group && tidyLabel(d.group), d.archived && c.archived].filter(Boolean).join(' · ')}
        {' · '}
        <span className="font-bold whitespace-nowrap text-danger tabular-nums">
          {plain(BigInt(d.debt))}
        </span>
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
