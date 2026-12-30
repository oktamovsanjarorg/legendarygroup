import type { PaymentView } from '@lg/contracts';
import {
  capitalize,
  formatDateTime,
  formatPeriod,
  formatTime,
  miniappMessages as t,
  monthName,
  toYmd,
} from '@lg/i18n';
import {
  ListItem,
  RowField,
  RowValue,
  Section,
  StatusChip,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CircleAlert, ReceiptText, Undo2, UserRound } from 'lucide-react';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import { Screen } from './form-kit.js';
import { BigAmount, sum } from './money-kit.js';
import { coverText } from './payments.js';

const c = t.staffPayments;
const m = t.studentMoney;

const som = (v: bigint) => `${sum(v)} soʻm`;
/** «dekabr, 2026» → «Dekabr 2026». */
const monthLabel = (period: string) => capitalize(formatPeriod(period).replace(',', ''));

function when(paidAt: string, today: string): string {
  const at = new Date(paidAt);
  const day = toYmd(at);
  return `${day === today ? m.today : dayText(day, today)}, ${formatTime(at)}`;
}

function Facts({ v }: { v: PaymentView }) {
  const months = v.allocations.map((a) =>
    v.allocations.length === 1
      ? monthLabel(a.period)
      : `${monthLabel(a.period)} — ${som(BigInt(a.amount))}`,
  );
  const by = [v.createdBy, v.viaSubmission && c.viaSubmission].filter(Boolean).join(' · ');
  const cover = coverText(v);
  return (
    <Section>
      {(months.length > 0 || cover) && (
        <li>
          <RowValue
            label={m.forMonth}
            value={months.length > 0 ? months.map((x) => <p key={x}>{x}</p>) : cover}
            hint={months.length > 0 ? cover : undefined}
          />
        </li>
      )}
      {by && (
        <li>
          <RowValue label={m.takenBy} value={by} />
        </li>
      )}
      {v.receiptNumber && (
        <li>
          <RowValue label={c.receipt} value={v.receiptNumber} />
        </li>
      )}
    </Section>
  );
}

export interface PaymentViewProps {
  v: PaymentView;
  today: string;
  sending?: boolean;
  onStudent: () => void;
  onReceipt: () => void;
  /** Musbat, bekor qilinmagan toʻlov va ruxsat bor. */
  onReverse?: (() => void) | undefined;
}

/** MS-24a Toʻlov tafsiloti (FR-PAY-6/8/9). */
export function PaymentDetailView(p: PaymentViewProps) {
  const { v } = p;
  useMainButton({
    text: m.openReceipt,
    visible: v.receiptNumber !== null,
    loading: p.sending === true,
    onClick: p.onReceipt,
  });
  const note = `${when(v.paidAt, p.today)} · ${t.staffPay.methods[v.method].toLocaleLowerCase('uz')}`;
  return (
    <Screen
      title={v.kind === 'payment' ? m.payment : c.kinds[v.kind]}
      subtitle={v.studentName}
      action={v.reversed && <StatusChip tone="danger">{c.cancelled}</StatusChip>}
      narrow
    >
      <BigAmount amount={BigInt(v.amount)} note={note} />
      {v.reversed && (
        <p className="rounded-xl bg-danger-bg p-4 text-sm break-words text-danger">
          {c.reversedAt.replace('{time}', formatDateTime(new Date(v.reversed.at)))}
          <br />
          {v.reversed.reason}
        </p>
      )}
      <Facts v={v} />
      <Section>
        <ListItem
          before={<ToneIcon icon={UserRound} tone="blue" />}
          title={v.studentName}
          subtitle={m.studentCard}
          chevron
          onClick={p.onStudent}
        />
        {p.onReverse && (
          <ListItem
            before={<ToneIcon icon={Undo2} tone="red" />}
            title={<span className="text-danger">{c.reverse}</span>}
            subtitle={m.mistake}
            chevron
            onClick={p.onReverse}
          />
        )}
      </Section>
    </Screen>
  );
}

/** Bekor qilingach nima boʻladi: ochiladigan oylar yoki yangi qarz. */
function Effects({ v, balance }: { v: PaymentView; balance: ReverseViewProps['balance'] }) {
  const next = balance && balance.debt - balance.advance + BigInt(v.amount);
  const months = balance?.advance === 0n ? v.allocations : [];
  return (
    <Section title={m.afterThis}>
      {v.receiptNumber && (
        <ListItem
          before={<ToneIcon icon={ReceiptText} tone="slate" />}
          title={m.receiptCancelled}
          subtitle={m.staysInHistory}
        />
      )}
      {months.map((a) => (
        <ListItem
          key={a.period}
          before={<ToneIcon icon={CircleAlert} tone="red" />}
          title={m.monthUnpaid.replace('{month}', capitalize(monthName(a.period)))}
          subtitle={som(BigInt(a.amount))}
        />
      ))}
      {months.length === 0 && next !== undefined && (
        <ListItem
          before={<ToneIcon icon={CircleAlert} tone="red" />}
          title={(next > 0n ? m.debtBecomes : m.advanceBecomes).replace(
            '{amount}',
            som(next > 0n ? next : -next),
          )}
        />
      )}
    </Section>
  );
}

export interface ReverseViewProps {
  v: PaymentView;
  /** Hozirgi qarz va avans; `undefined` — hali kelmagan. */
  balance?: { debt: bigint; advance: bigint } | undefined;
  saving: boolean;
  onSave: (reason: string) => void;
}

/** Storno: sabab majburiy; bugungi boʻlmasa — Directorga soʻrov. */
export function ReverseView(p: ReverseViewProps) {
  const [text, setText] = useState('');
  const reason = text.trim();
  useMainButton({
    text: p.v.canReverseNow ? m.cancelAction : c.sendRequest,
    danger: p.v.canReverseNow,
    disabled: reason.length < 3,
    loading: p.saving,
    onClick: () => p.onSave(reason),
  });
  return (
    <Screen
      title={c.reverseTitle}
      subtitle={`${p.v.studentName} · ${som(BigInt(p.v.amount))}`}
      narrow
    >
      <Section footer={p.v.canReverseNow ? undefined : c.reverseRequestHint}>
        <RowField
          label={c.reason}
          maxLength={500}
          autoComplete="off"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Section>
      <Effects v={p.v} balance={p.balance} />
    </Screen>
  );
}
