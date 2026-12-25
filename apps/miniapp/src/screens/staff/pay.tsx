import type { PaymentMethod } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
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
import { type CoverFit, type CoverRange, fitText, PayCoverage, rangeText } from './pay-coverage.js';

const p = t.staffPay;
const fitT = t.payCover;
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
  /** BR-40 taklifi. */
  coverage?: {
    from: string;
    until: string | null;
    paidUntil: string | null;
    fit?: CoverFit | null;
  };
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
  /** T-196 (BR-40): xodim tuzatgan muddat. */
  cover?: CoverRange | null;
  onCover?: (v: CoverRange | null) => void;
  /** Yangi summa yoki muddat hali tekshirilmagan (server javobi kutilmoqda). */
  checking?: boolean;
}

function Allocation({ preview }: { preview: PayPreview }) {
  if (preview.parts.length === 0 && preview.advance === 0n) return null;
  return (
    <Section title={p.allocation}>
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

/** Qarz va «Qarzni to'liq» tugmasi. */
function DebtBox(props: { debt: bigint; amount: bigint | null; onAmount: (v: bigint) => void }) {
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
      {debt > 0n && props.amount !== debt && (
        <div className="px-2">
          <InlineButton onClick={() => props.onAmount(debt)}>
            {p.payDebt.replace('{amount}', formatMoney(debt))}
          </InlineButton>
        </div>
      )}
    </>
  );
}

/** Qo'lda yozilgan muddat holati; `unchecked` — server javobi kelmagan (tarmoq xatosi). */
function coverCheck({ cover, preview, checking }: PayViewProps) {
  if (!cover) return { fit: null, unchecked: false, waiting: false };
  const fit = preview?.coverage?.fit;
  return { fit, unchecked: !fit, waiting: checking === true };
}

/**
 * T-527: muddat summaga mos bo'lmasa. Aniq xato — saqlanmaydi (sababi muddat ostida); pulidan
 * uzun — avval so'raladi; qolgani — odatdagidek.
 */
function useSaveGuard(props: PayViewProps) {
  const [ask, setAsk] = useState(false);
  const { fit, unchecked, waiting } = coverCheck(props);
  const { amount } = props;
  const has = amount !== null && amount > 0n;
  useMainButton({
    text: p.save.replace('{amount}', has ? formatMoney(amount) : ''),
    onClick: () => (fit?.verdict === 'long' || unchecked ? setAsk(true) : props.onSave()),
    disabled: fit?.verdict === 'impossible',
    loading: props.saving || waiting,
    visible: has,
  });
  const sheet = (
    <ActionSheet
      open={ask}
      title={unchecked ? fitT.confirmUnchecked : fitT.confirm}
      cancelLabel={t.staffKit.cancel}
      onClose={() => setAsk(false)}
      actions={[
        {
          label: fitT.saveAnyway,
          onSelect: () => {
            setAsk(false);
            props.onSave();
          },
        },
      ]}
    >
      <p className="px-4 pb-3 text-center text-sm text-text">
        {props.cover && rangeText(props.cover)}
        <br />
        {unchecked ? fitT.unchecked : fitText(fit)}
      </p>
    </ActionSheet>
  );
  return { fit, has, sheet };
}

/** MS-07 To'lov kiritish (T-131): summa → usul → MainButton; taqsimot — serverdan. */
export function PayView(props: PayViewProps) {
  const { student, preview, amount, method } = props;
  const { fit, has, sheet } = useSaveGuard(props);
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-6">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{student.name}</h1>
        <p className="text-sm text-text-muted">{student.code}</p>
      </header>
      <DebtBox debt={preview?.debt ?? 0n} amount={amount} onAmount={props.onAmount} />
      <MoneyInput label={p.amount} value={amount} onChange={props.onAmount} />
      <Segmented
        label={p.method}
        value={method}
        options={PAY_METHODS.map((m) => ({ value: m, label: p.methods[m] }))}
        onChange={props.onMethod}
      />
      {props.onCover && (
        <PayCoverage
          suggested={(has && preview?.coverage) || null}
          override={props.cover ?? null}
          fit={fit}
          hasAmount={has}
          onOverride={props.onCover}
        />
      )}
      {amount !== null && preview && <Allocation preview={preview} />}
      {sheet}
    </main>
  );
}

/** Saqlangandan keyin: chek raqami, PDF, MainButton «Tayyor» (kartochkaga qaytadi). */
export function PayDoneView({
  receipt,
  notified,
  onReceipt,
  onFinish,
}: {
  receipt: string;
  /** Chek botda yetgan ota-onalar soni (`0` — hech kimga). */
  notified?: number;
  onReceipt: () => void;
  onFinish: () => void;
}) {
  useMainButton({ text: p.finish, onClick: onFinish });
  return (
    <StateShell
      icon={<CheckCircle2 className="size-10 text-success" aria-hidden />}
      title={p.done}
      hint={(notified === 0 ? p.receiptNoParent : p.receipt).replace('{no}', receipt)}
    >
      <InlineButton onClick={onReceipt}>{p.openReceipt}</InlineButton>
    </StateShell>
  );
}
