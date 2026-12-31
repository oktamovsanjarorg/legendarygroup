import type { DebtWriteOffPreview, DebtWriteOffResult } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  Avatar,
  EmptyState,
  ListItem,
  RowArea,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Check } from 'lucide-react';
import { useState } from 'react';
import { shiftPeriod } from '../../data/staff-finance.js';
import { Screen } from './form-kit.js';
import { PeriodBar } from './kit.js';

const c = t.debtReset;

export interface DebtResetViewProps {
  period: string;
  current: string;
  onStep: (step: -1 | 1) => void;
  preview: DebtWriteOffPreview;
  busy: boolean;
  done: DebtWriteOffResult | null;
  onSubmit: (reason: string) => void;
}

const fill = (s: string, n: number, amount: string) =>
  s.replace('{n}', String(n)).replace('{amount}', formatMoney(BigInt(amount)));

/** Kimlarning qancha qarzi kechiriladi va nima oʻzgarmaydi. */
function Breakdown({ p }: { p: DebtWriteOffPreview }) {
  return (
    <Section
      title={c.waived.replace('{n}', String(p.studentCount))}
      note={formatMoney(BigInt(p.total))}
    >
      {p.students.map((x) => (
        <ListItem
          key={x.studentId}
          before={<Avatar name={x.fullName} />}
          title={x.fullName}
          after={
            <span className="text-base font-bold text-text">
              {formatMoney(BigInt(x.amount), { withCurrency: false })}
            </span>
          }
        />
      ))}
    </Section>
  );
}

/** Joriy oydan kechiriladigan summa (T-527) — bo'lmasa `null` (oddiy ogohlantirish yetadi). */
function currentDebt(p: Pick<DebtResetViewProps, 'period' | 'current' | 'preview'>) {
  if (p.period !== p.current) return null;
  const row = p.preview.periods.find((x) => x.period === p.current);
  return row && row.amount !== '0' ? row.amount : null;
}

/** T-527: hali tugamagan oy ham tanlangan — alohida qizil ogohlantirish va orqaga yo'l. */
function CurrentWarning(p: { current: string; amount: string | null; onBack: () => void }) {
  if (p.amount === null) return null;
  const month = formatPeriod(p.current);
  return (
    <div role="alert" className="flex flex-col gap-1 rounded-xl bg-danger-bg p-3 text-danger">
      <p className="font-semibold">{c.currentTitle.replace('{month}', month)}</p>
      <p className="text-sm">
        {c.currentText.replace('{month}', month).replace('{amount}', formatMoney(BigInt(p.amount)))}
      </p>
      <button
        type="button"
        className="min-h-11 self-start text-left text-base font-semibold text-link active:opacity-60"
        onClick={p.onBack}
      >
        {c.usePrevious.replace('{month}', formatPeriod(shiftPeriod(p.current, -1)))}
      </button>
    </div>
  );
}

/** Qaytarib bo'lmaydigan amal — oxirgi ogohlantirish (nechta o'quvchi, qancha summa). */
function ConfirmSheet(p: {
  open: boolean;
  preview: DebtWriteOffPreview;
  /** Joriy oy ham kechirilsa — uning nomi: savol va tugmada oy aytiladi. */
  currentMonth: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const m = p.currentMonth;
  return (
    <ActionSheet
      open={p.open}
      title={m ? c.confirmCurrentTitle.replace('{month}', m) : c.confirmTitle}
      cancelLabel={c.cancel}
      onClose={p.onClose}
      actions={[
        {
          label: m ? c.confirmCurrent.replace('{month}', m) : c.confirm,
          tone: 'danger',
          onSelect: p.onConfirm,
        },
      ]}
    >
      <p className="px-4 pb-2 text-sm text-text-muted">
        {fill(c.confirmText, p.preview.studentCount, p.preview.total)}
      </p>
    </ActionSheet>
  );
}

/** Sabab (majburiy) va nima oʻzgarmasligi. */
function Reason(p: { value: string; onChange: (v: string) => void }) {
  return (
    <>
      <Section footer={c.reasonHint}>
        <RowArea
          label={c.reason}
          placeholder={c.reasonPlaceholder}
          maxLength={500}
          value={p.value}
          onChange={(e) => p.onChange(e.target.value)}
        />
      </Section>
      <Section>
        <ListItem
          before={<ToneIcon icon={Check} tone="green" />}
          title={c.unchanged}
          subtitle={c.unchangedHint}
        />
      </Section>
    </>
  );
}

/** MS-36 Hisobni noldan boshlash (BR-39, `debt.write_off`): ko'rib chiqish → sabab → tasdiq. */
export function DebtResetView(p: DebtResetViewProps) {
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);
  const has = p.preview.total !== '0';
  const amount = currentDebt(p);
  const month = formatPeriod(p.current);
  useMainButton({
    text: has ? c.submit.replace('{amount}', formatMoney(BigInt(p.preview.total))) : '',
    visible: has && reason.trim().length >= 3,
    loading: p.busy,
    danger: true,
    onClick: () => setConfirm(true),
  });
  return (
    <Screen title={c.title} subtitle={c.subtitle} narrow>
      <div className="flex flex-col gap-1">
        <p className="px-1 text-sm text-text-muted">{c.through}</p>
        <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
      </div>
      {p.done && (
        <p role="status" className="rounded-xl bg-success-bg p-3 text-sm text-success">
          {fill(c.done, p.done.studentCount, p.done.total)}
        </p>
      )}
      {has ? (
        <>
          <CurrentWarning current={p.current} amount={amount} onBack={() => p.onStep(-1)} />
          <Breakdown p={p.preview} />
          <Reason value={reason} onChange={setReason} />
        </>
      ) : (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      )}
      <ConfirmSheet
        open={confirm}
        preview={p.preview}
        currentMonth={amount && month}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          p.onSubmit(reason.trim());
        }}
      />
    </Screen>
  );
}
