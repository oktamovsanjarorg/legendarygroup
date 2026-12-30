import type { PaymentMethod } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import {
  InlineButton,
  ListItem,
  MoneyInput,
  MoneyText,
  Section,
  Segmented,
  StateShell,
  useMainButton,
} from '@lg/ui-tg';
import { CheckCircle2 } from 'lucide-react';
import { useState } from 'react';
import { type PayMonth, PayMonths, rangeText } from './pay-months.js';

const p = t.staffPay;
const m = t.payMonths;
export const PAY_METHODS = [
  'cash',
  'card',
  'bank',
  'other',
] as const satisfies readonly PaymentMethod[];

export interface PayPreview {
  debt: bigint;
  parts: readonly { period: string; amount: bigint; closes: boolean }[];
  advance: bigint;
  /** BR-40: shu summa yopadigan muddat va oy tugmalari. */
  coverage?: { from: string; until: string | null; months: readonly PayMonth[] };
}

export interface PayViewProps {
  student: { name: string; code: string };
  /** Server taqsimoti (BR-12); summa kiritilmagan bo'lsa ham qarz ko'rinadi. */
  preview: PayPreview | null;
  amount: bigint | null;
  method: PaymentMethod;
  saving: boolean;
  onAmount: (v: bigint | null) => void;
  onMethod: (m: PaymentMethod) => void;
  onSave: () => void;
  /** Yangi summa bo'yicha server javobi kutilmoqda. */
  checking?: boolean;
}

/** Chekka yoziladigan muddat — pul haqiqatda yopadigan oylar (server, BR-40). */
function coverLine(preview: PayPreview, checking: boolean): string | null {
  const c = preview.coverage;
  if (!c) return null;
  if (checking) return m.coverWait;
  return c.until
    ? m.cover.replace('{range}', rangeText({ from: c.from, until: c.until }))
    : m.coverNone;
}

function Allocation({ preview, checking }: { preview: PayPreview; checking: boolean }) {
  if (preview.parts.length === 0 && preview.advance === 0n) return null;
  return (
    <Section title={p.allocation} footer={coverLine(preview, checking)}>
      {preview.parts.map((x) => (
        <ListItem
          key={x.period}
          title={formatPeriod(x.period)}
          subtitle={x.closes ? p.closes : undefined}
          after={<MoneyText amount={x.amount} />}
        />
      ))}
      {preview.advance > 0n && (
        <ListItem title={p.advance.replace('{amount}', formatMoney(preview.advance))} />
      )}
    </Section>
  );
}

/** Qarz; «Qarzni to'liq» — bir necha oylik qarzda (bitta oy — oy tugmasining o'zi). */
function DebtBox(props: { debt: bigint; showAll: boolean; onAll: () => void }) {
  const { debt } = props;
  return (
    <>
      <div className={`flex flex-col gap-1 rounded-xl p-4 ${debt > 0n ? 'bg-danger-bg' : 'bg-bg'}`}>
        <span className="text-sm text-text-muted">{p.debt}</span>
        {debt > 0n ? (
          <MoneyText amount={debt} owed className="text-2xl font-bold" />
        ) : (
          <span className="text-sm text-text">{p.noDebt}</span>
        )}
      </div>
      {debt > 0n && props.showAll && (
        <div className="px-1">
          <InlineButton onClick={props.onAll}>
            {p.payDebt.replace('{amount}', formatMoney(debt))}
          </InlineButton>
        </div>
      )}
    </>
  );
}

/** Summa qo'lda yozilganmi va qaysi oy bosilgani: yozilgan summa jimgina almashtirilmaydi. */
function useAmountSource({ amount, onAmount }: PayViewProps) {
  const [typed, setTyped] = useState(amount !== null);
  const [target, setTarget] = useState<string | null>(null);
  return {
    typed,
    target,
    setTarget,
    type: (v: bigint | null) => {
      setTyped(v !== null);
      setTarget(null);
      onAmount(v);
    },
    fill: (v: bigint) => {
      setTyped(false);
      onAmount(v);
    },
    fillDebt: (v: bigint) => {
      setTyped(false);
      setTarget(null);
      onAmount(v);
    },
  };
}

/** MS-07 To'lov kiritish (T-131): oy yoki summa → usul → MainButton; taqsimot — serverdan. */
export function PayView(props: PayViewProps) {
  const { student, preview, amount, method } = props;
  const src = useAmountSource(props);
  const has = amount !== null && amount > 0n;
  const debt = preview?.debt ?? 0n;
  const months = preview?.coverage?.months ?? [];
  useMainButton({
    text: p.save.replace('{amount}', has ? formatMoney(amount) : ''),
    onClick: props.onSave,
    loading: props.saving,
    visible: has,
  });
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <header className="px-1">
        <h1 className="text-2xl font-bold text-text">{student.name}</h1>
        <p className="text-sm text-text-muted">{student.code}</p>
      </header>
      <DebtBox
        debt={debt}
        showAll={amount !== debt && months.filter((x) => x.billed).length !== 1}
        onAll={() => src.fillDebt(debt)}
      />
      <PayMonths
        months={months}
        amount={amount}
        typed={src.typed}
        target={src.target}
        onTarget={src.setTarget}
        onFill={src.fill}
      />
      <MoneyInput label={p.amount} value={amount} onChange={src.type} />
      <Segmented
        label={p.method}
        value={method}
        options={PAY_METHODS.map((x) => ({ value: x, label: p.methods[x] }))}
        onChange={props.onMethod}
      />
      {amount !== null && preview && (
        <Allocation preview={preview} checking={props.checking === true} />
      )}
    </main>
  );
}

const receiptText = (notified: number | undefined): string =>
  notified === undefined ? p.receiptSaved : notified === 0 ? p.receiptNoParent : p.receipt;

/** Saqlangandan keyin: chek raqami, PDF, MainButton «Tayyor» (kartochkaga qaytadi). */
export function PayDoneView({
  receipt,
  cover,
  notified,
  onReceipt,
  onFinish,
}: {
  receipt: string;
  /** Chekdagi muddat. */
  cover?: string | null;
  /** Chek botda yetgan ota-onalar soni (`0` — hech kimga; yoʻq — xabar yuborilmagan, T-568). */
  notified?: number;
  onReceipt: () => void;
  onFinish: () => void;
}) {
  useMainButton({ text: p.finish, onClick: onFinish });
  return (
    <StateShell
      icon={<CheckCircle2 className="size-10 text-success" aria-hidden />}
      title={p.done}
      hint={[
        cover && m.covered.replace('{range}', cover),
        receiptText(notified).replace('{no}', receipt),
      ]
        .filter(Boolean)
        .join('. ')}
    >
      <InlineButton onClick={onReceipt}>{p.openReceipt}</InlineButton>
    </StateShell>
  );
}
