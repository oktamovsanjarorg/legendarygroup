import type {
  PayrollItem,
  PayrollPayout,
  PayrollRunDetail,
  TeacherPayrollSummary,
} from '@lg/contracts';
import { formatMoney, formatPeriod, formatYmd, miniappMessages as t } from '@lg/i18n';
import { KpiTile, ListItem, MoneyInput, MoneyText, Section, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { isManual, itemHint } from '../../data/staff-payroll.js';
import { Fields, Pair, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffPayroll;

/** BR-50: hisoblandi / berildi / qoldi. */
export function BalanceTiles({ balance: b }: { balance: PayrollRunDetail['balance'] }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="col-span-2 grid">
        <KpiTile label={c.left} value={<MoneyText amount={BigInt(b.left)} />} />
      </div>
      <KpiTile label={c.accrued} value={<MoneyText amount={BigInt(b.accrued)} />} />
      <KpiTile label={c.given} value={<MoneyText amount={BigInt(b.given)} />} />
    </div>
  );
}

export interface PayrollTeacherProps {
  period: string;
  summary: TeacherPayrollSummary;
  status: PayrollRunDetail['status'];
  busy: boolean;
  onAdjust: () => void;
  onRemove: (item: PayrollItem) => void;
  onGive: (amount: bigint) => void;
  onRemoveGiven: (payout: PayrollPayout) => void;
}

function GivenList({ p }: { p: PayrollTeacherProps }) {
  const [remove, setRemove] = useState<PayrollPayout | null>(null);
  if (p.summary.payouts.length === 0) return null;
  return (
    <Section title={c.givenList}>
      {p.summary.payouts.map((x) => (
        <ListItem
          key={x.id}
          title={formatYmd(x.paidOn)}
          after={<MoneyText amount={BigInt(x.amount)} />}
          onClick={() => setRemove(x)}
        />
      ))}
      <ConfirmSheet
        open={remove !== null}
        title={c.removeGiven}
        action={c.removeItem}
        danger
        onClose={() => setRemove(null)}
        onConfirm={() => remove && p.onRemoveGiven(remove)}
      />
    </Section>
  );
}

/** Tasdiqlangan hisob: summa tayyor (qoldiq), xohlasa kamroq yoziladi; tasdiq so'raladi. */
function GiveForm({ p, left }: { p: PayrollTeacherProps; left: bigint }) {
  const [amount, setAmount] = useState<bigint | null>(left);
  const [ask, setAsk] = useState(false);
  useMainButton({
    text: c.give,
    disabled: amount === null || amount <= 0n || amount > left,
    loading: p.busy,
    onClick: () => setAsk(true),
  });
  return (
    <>
      <Fields title={c.giveTitle} footer={c.giveHint}>
        <MoneyInput label={c.amount} value={amount} onChange={setAmount} />
      </Fields>
      <ConfirmSheet
        open={ask}
        title={c.giveAsk
          .replace('{name}', p.summary.teacherName)
          .replace('{sum}', formatMoney(amount ?? 0n))}
        action={c.give}
        onClose={() => setAsk(false)}
        onConfirm={() => amount !== null && p.onGive(amount)}
      />
    </>
  );
}

function AdjustButton({ p }: { p: PayrollTeacherProps }) {
  useMainButton({ text: c.adjustTitle, loading: p.busy, onClick: p.onAdjust });
  return null;
}

/** MS-28a Bitta xodim: qoldiq, oylik berish, qatorlar va qanday hisoblangani. */
export function PayrollTeacherView(p: PayrollTeacherProps) {
  const [remove, setRemove] = useState<PayrollItem | null>(null);
  const { summary: s } = p;
  const draft = p.status === 'draft';
  const left = BigInt(s.balance.left);
  return (
    <Screen title={s.teacherName} subtitle={formatPeriod(p.period)}>
      {draft && <AdjustButton p={p} />}
      <Pair
        left={
          <>
            <BalanceTiles balance={s.balance} />
            {p.status === 'approved' && left > 0n && (
              <GiveForm key={s.balance.left} p={p} left={left} />
            )}
            <GivenList p={p} />
          </>
        }
        right={
          <Section title={c.accrued}>
            {s.items.map((i) => (
              <ListItem
                key={i.id}
                title={c.kinds[i.kind]}
                subtitle={itemHint(i)}
                after={<MoneyText amount={BigInt(i.amount)} />}
                onClick={draft && isManual(i) ? () => setRemove(i) : undefined}
              />
            ))}
          </Section>
        }
      />
      <ConfirmSheet
        open={remove !== null}
        title={c.removeTitle}
        action={c.removeItem}
        danger
        onClose={() => setRemove(null)}
        onConfirm={() => remove && p.onRemove(remove)}
      />
    </Screen>
  );
}
