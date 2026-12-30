import type { InvoiceLine, InvoiceWithLines } from '@lg/contracts';
import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import {
  Avatar,
  ListItem,
  RowField,
  Section,
  StatusChip,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CalendarX2, ReceiptText, X } from 'lucide-react';
import { useState } from 'react';
import { untilText } from '../../data/day-text.js';
import { invoiceDue, lineText } from '../../data/invoice-lines.js';
import { groupMark } from '../../data/student-card.js';
import { Screen } from './form-kit.js';
import { Amount, BigAmount, Change, sum } from './money-kit.js';

const c = t.studentMoney;
const f = t.staffFinance;
const CHIPS = {
  open: 'warning',
  partially_paid: 'warning',
  paid: 'success',
  void: 'muted',
} as const;

function LineRow({ l, month }: { l: InvoiceLine; month: string }) {
  const text = lineText(l);
  const after = <Amount value={BigInt(l.amount)} />;
  if (text.kind === 'tuition')
    return (
      <ListItem
        before={<Avatar name={text.group} text={groupMark(text.group)} />}
        title={text.group}
        subtitle={text.note || c.monthLine.replace('{month}', month)}
        after={after}
      />
    );
  if (text.kind === 'penalty')
    return (
      <ListItem
        before={<ToneIcon icon={CalendarX2} tone="rose" />}
        title={text.missed ? c.missedPenalty : c.penalty}
        subtitle={text.note}
        after={after}
      />
    );
  return (
    <ListItem
      before={<ToneIcon icon={ReceiptText} tone="slate" />}
      title={text.text}
      after={after}
    />
  );
}

/** Kechsa boʻladigan jarima: hali toʻlanmagan (server ham shuni talab qiladi). */
const waivable = (l: InvoiceLine) =>
  l.kind === 'penalty' && BigInt(l.amount) > 0n && BigInt(l.paid ?? '0') === 0n;

export interface InvoiceViewProps {
  student: string;
  today: string;
  invoice: InvoiceWithLines;
  /** `penalty.waive`. */
  onWaive?: ((lineId: string) => void) | undefined;
  /** `payment.create`. */
  onPay?: (() => void) | undefined;
}

/** Bir oylik hisob: qancha qolgani, nimadan iborat, jarimani kechish. */
export function InvoiceView(p: InvoiceViewProps) {
  const { invoice: i } = p;
  const month = capitalize(monthName(i.period));
  const due = invoiceDue(i);
  const live = i.status !== 'void' && due > 0n;
  useMainButton({
    text: c.takePayment.replace('{amount}', sum(due)),
    visible: live && p.onPay !== undefined,
    onClick: () => p.onPay?.(),
  });
  const note = live
    ? (i.dueDate < p.today ? c.duePast : c.dueFuture).replace(
        '{until}',
        untilText(i.dueDate, p.today),
      )
    : i.status === 'paid'
      ? c.paidNote
      : undefined;
  return (
    <Screen
      title={c.invoiceTitle.replace('{month}', month)}
      subtitle={p.student}
      action={<StatusChip tone={CHIPS[i.status]}>{f.statuses[i.status]}</StatusChip>}
      narrow
    >
      <BigAmount amount={live ? due : BigInt(i.total)} note={note} />
      <Section>
        {/* Kechilgan jarima 0 boʻlib qoladi (BR-8) — koʻrsatilmaydi. */}
        {i.lines
          .filter((l) => l.amount !== '0')
          .map((l) => (
            <LineRow key={l.id} l={l} month={month} />
          ))}
      </Section>
      {p.onWaive &&
        i.lines.filter(waivable).map((l) => (
          <Section key={l.id}>
            <ListItem
              before={<ToneIcon icon={X} tone="slate" />}
              title={c.waiveTitle}
              subtitle={c.waiveNote.replace('{amount}', `${sum(BigInt(l.amount))} soʻm`)}
              chevron
              onClick={() => p.onWaive?.(l.id)}
            />
          </Section>
        ))}
    </Screen>
  );
}

/** Jarimani kechish: qarz qancha boʻlishi oldindan koʻrinadi. */
export function WaiveView(p: {
  student: string;
  invoice: InvoiceWithLines;
  lineId: string;
  saving: boolean;
  onSave: (reason: string) => void;
}) {
  const [text, setText] = useState('');
  const line = p.invoice.lines.find((l) => l.id === p.lineId && waivable(l));
  const amount = line ? BigInt(line.amount) : 0n;
  const due = invoiceDue(p.invoice);
  const month = monthName(p.invoice.period);
  useMainButton({
    text: c.waiveAction.replace('{amount}', `${sum(amount)} soʻm`),
    visible: line !== undefined,
    disabled: text.trim().length < 3,
    loading: p.saving,
    onClick: () => p.onSave(text.trim()),
  });
  const info = line && lineText(line);
  return (
    <Screen title={c.waiveTitle} subtitle={`${p.student} · ${month}`} narrow>
      {line && info?.kind === 'penalty' && (
        <>
          <Section>
            <ListItem
              before={<ToneIcon icon={CalendarX2} tone="rose" />}
              title={info.missed ? c.missedPenalty : c.penalty}
              subtitle={info.note}
              after={<Change from={amount} to={0n} />}
            />
          </Section>
          <Section>
            <RowField
              label={t.staffPayments.reason}
              maxLength={500}
              autoComplete="off"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </Section>
          <Section>
            <ListItem
              before={<ToneIcon icon={ReceiptText} tone="violet" />}
              title={c.monthDebt.replace('{month}', capitalize(month))}
              subtitle={c.afterThis}
              after={<Change from={due} to={due > amount ? due - amount : 0n} />}
            />
          </Section>
        </>
      )}
    </Screen>
  );
}
