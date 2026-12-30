import type { PaymentMethod } from '@lg/contracts';
import { formatMoney, formatMonthList, miniappMessages as t } from '@lg/i18n';
import { BigMoneyInput, InlineButton, Section, Segmented } from '@lg/ui-tg';
import { CalendarDays, CheckCircle2, CircleCheck, UserPlus } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { dayText, untilText } from '../../data/day-text.js';
import type { PayPreview } from '../../data/staff-pay.js';
import { PanelButton } from '../common/panel-button.js';
import { PayMonths, reachedPeriods } from './pay-months.js';
import { PersonHead, ValueRow } from './pay-parts.js';

const p = t.staffPay;
const c = t.payPanel;

/** Tasdiqlangan rasmda uchta usul; «Boshqa» eski toʻlovlarda koʻrinaveradi. */
export const PAY_METHODS = ['cash', 'card', 'bank'] as const satisfies readonly PaymentMethod[];
export type PayMethod = (typeof PAY_METHODS)[number];

/** Guruhga kelgan kun qatori. */
export interface StartRow {
  id: string;
  group: string;
  startDate: string;
  /** Hozirgina shu oynada tuzatildi. */
  fixed: boolean;
}

export interface PayViewProps {
  student: { name: string; group: string };
  today: string;
  /** Hisob: qarz va oylar; `null` — yuklanmoqda. */
  preview: PayPreview | null;
  amount: bigint | null;
  /** Summa qoʻlda yozilgan: oy bosilganda jimgina almashtirilmaydi. */
  typed: boolean;
  method: PayMethod;
  /** Toʻlagan kun `YYYY-MM-DD`. */
  day: string;
  starts: readonly StartRow[];
  saving: boolean;
  /** Hisob eng yangisi emas (soʻrov ketmoqda) — tugma band. */
  stale: boolean;
  /** Birinchi hisobi hali yozilyapti (T-527): «qarzi yoʻq» deyilmaydi. */
  billingPending?: boolean;
  /** Yangi summa muddati hisoblanmoqda. */
  checking: boolean;
  /** Xato — tugma ustida. */
  notice?: ReactNode;
  onAmount: (v: bigint | null, typed: boolean) => void;
  onMethod: (m: PayMethod) => void;
  onDay: () => void;
  /** Sanani tuzatish — faqat `student.manage`. */
  onStart?: ((id: string) => void) | undefined;
  onSave: () => void;
}

/** «31-dekabrgacha» — pul haqiqatda yopadigan muddat (server, BR-40). */
function coverRow(v: PayViewProps) {
  const until = v.preview?.until;
  if (v.checking) return { title: t.payMonths.coverWait, subtitle: c.closes };
  if (until) return { title: untilText(until, v.today), subtitle: c.closes };
  return { title: t.payMonths.coverNoneTitle, subtitle: t.payMonths.coverNone };
}

/** Kelgan kun qatorlari: ikki guruhda oʻqisa — guruh nomi bilan. */
export function StartRows(v: {
  rows: readonly StartRow[];
  today: string;
  onStart?: ((id: string) => void) | undefined;
}) {
  return v.rows.map((s) => (
    <ValueRow
      key={s.id}
      icon={UserPlus}
      tone="violet"
      title={dayText(s.startDate, v.today)}
      subtitle={[s.fixed ? c.startedFixed : c.started, v.rows.length > 1 && s.group]
        .filter(Boolean)
        .join(' · ')}
      badge={s.fixed ? c.updated : undefined}
      onChange={v.onStart && (() => v.onStart?.(s.id))}
    />
  ));
}

function amountHint(v: PayViewProps): string {
  if (v.amount !== null || v.preview?.debt !== 0n) return c.amountHint;
  return v.billingPending ? t.staffProfile.billing : p.noDebt;
}

/** «10-B matematika · noyabr va dekabr uchun». */
function headLine(v: PayViewProps): string {
  const periods = reachedPeriods(v.preview?.months ?? [], v.amount);
  const months =
    periods.length > 3
      ? c.monthCount.replace('{n}', String(periods.length))
      : periods.length > 0 && c.months.replace('{months}', formatMonthList(periods, v.today));
  return [v.student.group, months].filter(Boolean).join(' · ');
}

/** Muddat, toʻlagan kun va kelgan kun qatorlari. */
function Facts(v: PayViewProps) {
  const { today } = v;
  const day = dayText(v.day, today);
  return (
    <Section>
      {v.amount !== null && v.preview && (
        <ValueRow icon={CircleCheck} tone="green" {...coverRow(v)} />
      )}
      <ValueRow
        icon={CalendarDays}
        tone="blue"
        title={v.day === today ? c.today.replace('{date}', day) : day}
        subtitle={c.paidDay}
        onChange={v.onDay}
      />
      <StartRows rows={v.starts} today={today} onStart={v.onStart} />
    </Section>
  );
}

/**
 * «Toʻladi» oynasi (T-560; T-131, T-529): summa → usul → oy → kunlar → «Toʻlov olish». Summa,
 * muddat va oylar — serverdan (BR-12, BR-40); tugmada summa yozilgani uchun alohida tasdiq yoʻq.
 */
export function PayView(v: PayViewProps) {
  const { preview, amount } = v;
  const [target, setTarget] = useState<string | null>(null);
  return (
    <>
      <PersonHead name={v.student.name} subtitle={headLine(v)} />
      <BigMoneyInput
        label={c.amount}
        value={amount}
        hint={amountHint(v)}
        onChange={(x) => {
          setTarget(null);
          v.onAmount(x, x !== null);
        }}
      />
      <Segmented
        label={c.method}
        value={v.method}
        options={PAY_METHODS.map((x) => ({ value: x, label: p.methods[x] }))}
        onChange={v.onMethod}
      />
      <PayMonths
        months={preview?.months ?? []}
        amount={amount}
        typed={v.typed}
        target={target}
        onTarget={setTarget}
        onFill={(x) => v.onAmount(x, false)}
      />
      <Facts {...v} />
      <div className="empty:hidden [&>p]:mx-0 [&>p]:mt-0">{v.notice}</div>
      <PanelButton
        text={amount === null ? c.takeEmpty : c.take.replace('{amount}', formatMoney(amount))}
        onClick={v.onSave}
        disabled={amount === null || v.stale}
        loading={v.saving}
      />
    </>
  );
}

const receiptText = (notified: number | undefined, toStudent: boolean | undefined): string => {
  if (notified === undefined) return p.receiptSaved;
  if (notified > 0) return p.receipt;
  return toStudent ? p.receiptStudent : p.receiptNoParent;
};

/** Saqlangandan keyin: chek raqami, muddat, PDF, «Tayyor». */
export function PayDoneView(v: {
  title: string;
  receipt: string;
  /** Chekdagi muddat. */
  cover?: string | null;
  /** Chek botda yetgan ota-onalar soni (`0` — hech kimga; yoʻq — xabar yuborilmagan, T-568). */
  notified?: number | undefined;
  /** Ota-ona ulanmagan — chek oʻquvchining oʻziga ketdi. */
  toStudent?: boolean | undefined;
  onReceipt: () => void;
  onFinish: () => void;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-2 pt-3 text-center">
      <CheckCircle2 className="size-12 text-success" aria-hidden />
      <h2 className="text-lg font-semibold text-text">{p.done}</h2>
      <p className="text-base text-text">{v.title}</p>
      <p className="text-[15px] text-text-muted">
        {[
          v.cover && t.payMonths.covered.replace('{range}', v.cover),
          receiptText(v.notified, v.toStudent).replace('{no}', v.receipt),
        ]
          .filter(Boolean)
          .join('. ')}
      </p>
      <InlineButton onClick={v.onReceipt}>{p.openReceipt}</InlineButton>
      <PanelButton text={p.finish} onClick={v.onFinish} />
    </div>
  );
}
