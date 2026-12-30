import type { PaymentDetail } from '@lg/contracts';
import { formatMoney, formatMonthList, miniappMessages as t, toYmd } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { Wallet } from 'lucide-react';
import { dayText, untilText } from '../../data/day-text.js';
import type { PayPreview } from '../../data/staff-pay.js';
import { PanelButton } from '../common/panel-button.js';
import { EmptyRow } from './form-kit.js';
import { type StartRow, StartRows } from './pay.js';
import { PersonHead } from './pay-parts.js';

const c = t.payPanel;
/** Oynada — oxirgi bir nechtasi; hammasi — «Hisob va toʻlovlar»da. */
const SHOWN = 5;

/** Toʻlov qaysi oylarni qamragan (chekdagi muddat boʻyicha): `2026-11`, `2026-12`. */
function coveredMonths(p: PaymentDetail): string[] {
  if (!p.coversFrom || !p.coversUntil) return [];
  const index = (ymd: string) => Number(ymd.slice(0, 4)) * 12 + Number(ymd.slice(5, 7)) - 1;
  const from = index(p.coversFrom);
  return Array.from({ length: Math.max(0, index(p.coversUntil) - from) + 1 }, (_, i) => {
    const n = from + i;
    return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
  });
}

const payLine = (p: PaymentDetail, today: string): string => {
  const months = coveredMonths(p);
  return [
    dayText(toYmd(new Date(p.paidAt)), today),
    t.staffPay.methods[p.method].toLocaleLowerCase('uz'),
    months.length > 0 && c.months.replace('{months}', formatMonthList(months, today)),
  ]
    .filter(Boolean)
    .join(' · ');
};

/** Toʻlagan oʻquvchi bosilganda (T-560): qaysi kungacha, kelgan kuni, toʻlovlari. */
export function PaidStudentView(p: {
  student: { name: string; group: string };
  today: string;
  preview: PayPreview;
  starts: readonly StartRow[];
  /** `null` — yuklanmoqda. */
  payments: readonly PaymentDetail[] | null;
  onStart?: ((id: string) => void) | undefined;
  onOpen: (paymentId: string) => void;
  onPrepay: () => void;
}) {
  const { preview, today } = p;
  const price =
    preview.monthlyPrice > 0n &&
    c.monthly.replace('{amount}', formatMoney(preview.monthlyPrice, { withCurrency: false }));
  return (
    <>
      <PersonHead
        name={p.student.name}
        subtitle={[p.student.group, price].filter(Boolean).join(' · ')}
      />
      <p className="flex flex-col items-center text-center">
        <span className="text-[28px] leading-tight font-bold text-text">
          {preview.paidUntil ? untilText(preview.paidUntil, today) : c.notPaidYet}
        </span>
        {preview.paidUntil && <span className="text-[15px] text-text-muted">{c.paid}</span>}
      </p>
      {p.starts.length > 0 && (
        <Section>
          <StartRows rows={p.starts} today={today} onStart={p.onStart} />
        </Section>
      )}
      <Section title={c.history}>
        {p.payments === null && <EmptyRow text={t.staffDates.counting} />}
        {p.payments?.length === 0 && <EmptyRow text={c.notPaidYet} />}
        {p.payments?.slice(0, SHOWN).map((x) => (
          <ListItem
            key={x.id}
            before={<ToneIcon icon={Wallet} tone="green" />}
            title={formatMoney(BigInt(x.amount), { withCurrency: false })}
            subtitle={payLine(x, today)}
            chevron
            onClick={() => p.onOpen(x.id)}
          />
        ))}
      </Section>
      <PanelButton text={c.prepay} onClick={p.onPrepay} />
    </>
  );
}
