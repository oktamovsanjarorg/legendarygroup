import type { CashClosing, CashDay } from '@lg/contracts';
import { formatDateTime, formatMoney, formatTime, formatYmd, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  InlineButton,
  ListItem,
  MoneyText,
  readMoney,
  RowArea,
  RowField,
  Section,
  StatusChip,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Banknote, Check, ChevronDown, CircleAlert } from 'lucide-react';
import { useState } from 'react';
import { type CashForm, cashReady } from '../../data/staff-cash.js';
import { NARROW } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { startDateText } from './start-date-row.js';

const c = t.cash;

const sum = (v: bigint) => formatMoney(v, { withCurrency: false });

const DiffChip = ({ diff }: { diff: bigint }) =>
  diff === 0n ? (
    <StatusChip tone="success">{c.noDiff}</StatusChip>
  ) : (
    <StatusChip tone="danger">{`${diff > 0n ? '+' : ''}${formatMoney(diff)}`}</StatusChip>
  );

const Amount = ({ value }: { value: bigint }) => (
  <span className="text-base font-bold text-text tabular-nums">{sum(value)}</span>
);

/** «Bugun, 26-dekabr» — bosilsa tizim taqvimi: boshqa kunning kassasi. */
function DayPick(p: { date: string; today: string; onDate: (d: string) => void }) {
  return (
    <span className="relative inline-flex min-h-8 items-center gap-1 self-start text-sm text-text-muted">
      {startDateText(p.date, p.today)}
      <ChevronDown className="size-4" aria-hidden />
      <input
        type="date"
        aria-label={c.date}
        value={p.date}
        max={p.today}
        onChange={(e) => e.target.value && p.onDate(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </span>
  );
}

function ClosedDay({ day, closed }: { day: CashDay; closed: NonNullable<CashDay['closed']> }) {
  const late = BigInt(day.expectedCash) - BigInt(closed.expectedCash);
  return (
    <Section
      title={c.closed}
      footer={
        late !== 0n ? (
          <span className="text-warning">
            {c.lateChange.replace('{amount}', formatMoney(late))}
          </span>
        ) : undefined
      }
    >
      <ListItem title={c.counted} after={<MoneyText amount={BigInt(closed.countedCash)} />} />
      <ListItem
        title={c.diff}
        after={<DiffChip diff={BigInt(closed.countedCash) - BigInt(closed.expectedCash)} />}
      />
      <ListItem
        title={c.closedBy
          .replace('{name}', closed.by ?? '—')
          .replace('{time}', formatDateTime(new Date(closed.at)))}
        subtitle={closed.note ?? undefined}
      />
    </Section>
  );
}

/** Farq oʻzi hisoblanadi: kam yoki koʻp boʻlsa sababi soʻraladi. */
function Difference({ diff }: { diff: bigint }) {
  const text =
    diff === 0n
      ? c.noDiff
      : (diff > 0n ? c.over : c.short).replace('{sum}', formatMoney(diff > 0n ? diff : -diff));
  return (
    <Section>
      <ListItem
        before={
          <ToneIcon icon={diff === 0n ? Check : CircleAlert} tone={diff === 0n ? 'green' : 'red'} />
        }
        title={text}
        subtitle={diff === 0n ? undefined : <span className="text-danger">{c.why}</span>}
      />
    </Section>
  );
}

function CountForm({
  expected,
  form,
  onForm,
}: {
  expected: bigint;
  form: CashForm;
  onForm: (f: CashForm) => void;
}) {
  const diff = form.counted === null ? null : form.counted - expected;
  return (
    <>
      <Section title={c.countTitle}>
        <RowField
          label={c.counted}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={form.counted === null ? '' : sum(form.counted)}
          onChange={(e) => onForm({ ...form, counted: readMoney(e.target.value, true) })}
        />
      </Section>
      {diff !== null && <Difference diff={diff} />}
      {diff !== null && diff !== 0n && (
        <Section>
          <RowArea
            label={c.reason}
            maxLength={500}
            value={form.note}
            onChange={(e) => onForm({ ...form, note: e.target.value })}
          />
        </Section>
      )}
    </>
  );
}

function Payments({ day, today }: { day: CashDay; today: string }) {
  return (
    <Section title={day.date === today ? c.paymentsToday : c.payments}>
      {day.payments.length === 0 && <ListItem title={c.noPayments} />}
      {day.payments.map((p) => (
        <ListItem
          key={p.id}
          before={<Avatar name={p.student} />}
          title={p.student}
          subtitle={[formatTime(new Date(p.paidAt)), p.receiptNumber].filter(Boolean).join(' · ')}
          after={<Amount value={BigInt(p.amount)} />}
        />
      ))}
    </Section>
  );
}

export interface CashViewProps {
  day: CashDay;
  today: string;
  form: CashForm;
  saving: boolean;
  history: readonly CashClosing[];
  onDate: (d: string) => void;
  onForm: (f: CashForm) => void;
  onClose: () => void;
  onMore?: () => void;
}

/** MS-16 Kassa (T-140, FR-PAY-10): sanash → farq → yopish (tasdiq bilan, qaytarilmaydi). */
export function CashView(p: CashViewProps) {
  const { day, form } = p;
  const [confirm, setConfirm] = useState(false);
  const expected = BigInt(day.expectedCash);
  useMainButton({
    text: c.close,
    visible: day.closed === null && form.counted !== null,
    disabled: !cashReady(form, expected),
    loading: p.saving,
    onClick: () => setConfirm(true),
  });
  return (
    <main className={`flex flex-col gap-4 px-3.5 pt-3 pb-6 ${NARROW}`}>
      <header className="flex flex-col px-1">
        <h1 className="text-2xl font-bold text-text">{c.title}</h1>
        <DayPick date={day.date} today={p.today} onDate={p.onDate} />
      </header>
      <Section>
        <ListItem
          before={<ToneIcon icon={Banknote} tone="green" />}
          title={c.expected}
          subtitle={c.count.replace('{n}', String(day.payments.length))}
          after={<Amount value={expected} />}
        />
      </Section>
      {day.closed ? (
        <ClosedDay day={day} closed={day.closed} />
      ) : (
        <CountForm expected={expected} form={form} onForm={p.onForm} />
      )}
      <Payments day={day} today={p.today} />
      {p.history.length > 0 && (
        <Section title={c.history}>
          {p.history.map((h) => (
            <ListItem
              key={h.id}
              title={formatYmd(h.date)}
              subtitle={h.closedByName}
              after={<DiffChip diff={BigInt(h.diff)} />}
              chevron
              onClick={() => p.onDate(h.date)}
            />
          ))}
        </Section>
      )}
      {p.onMore && <InlineButton onClick={p.onMore}>{t.staffKit.more}</InlineButton>}
      <ConfirmSheet
        open={confirm}
        title={c.confirmTitle.replace('{date}', formatYmd(day.date))}
        action={c.close}
        onClose={() => setConfirm(false)}
        onConfirm={p.onClose}
      />
    </main>
  );
}
