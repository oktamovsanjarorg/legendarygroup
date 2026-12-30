import { capitalize, formatMoney, miniappMessages as t, monthName } from '@lg/i18n';
import {
  ListItem,
  MoneyAmount,
  PillChoice,
  RowArea,
  Section,
  SectionTitle,
  Segmented,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { Screen } from './form-kit.js';

const c = t.staffPayroll;
const plain = (v: bigint) => formatMoney(v, { withCurrency: false });

export interface AdjustBody {
  teacherId: string;
  kind: 'bonus' | 'penalty';
  amount: string;
  note: string;
}

/** Saqlangach qancha berish kerak: hozirgi qoldiq ± summa (server ham shunday qoʻshadi). */
function After(p: { left: bigint; amount: bigint; kind: AdjustBody['kind'] }) {
  const next = p.kind === 'bonus' ? p.left + p.amount : p.left - p.amount;
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={Wallet} tone="green" />}
        title={c.willGive}
        subtitle={p.kind === 'bonus' ? c.withBonus : c.withPenalty}
        after={
          <span className="flex flex-col items-end tabular-nums">
            <s className="text-[15px] text-text-muted">{plain(p.left)}</s>
            <span className={`text-lg font-bold ${next < p.left ? 'text-danger' : 'text-success'}`}>
              {plain(next)}
            </span>
          </span>
        }
      />
    </Section>
  );
}

const Who = (p: {
  staff: readonly { id: string; fullName: string }[];
  value: string | null;
  onChange: (id: string | null) => void;
}) => (
  <div className="flex flex-col gap-2">
    <SectionTitle>{c.who}</SectionTitle>
    <PillChoice
      label={c.who}
      value={p.value}
      options={p.staff.map((s) => ({ value: s.id, label: s.fullName }))}
      onChange={p.onChange}
    />
  </div>
);

/** BR-26 Bonus/jarima — sabab bilan; xodim sahifasidan kelinganda ismi tayyor turadi. */
export function PayrollAdjustView(p: {
  period: string;
  staff: readonly { id: string; fullName: string }[];
  /** Xodim kartochkasidan kelinganda — tanlangan. */
  teacherId: string | null;
  /** Shu oy qoldigʻi (xodim boʻyicha); hisobda yoʻq xodimga — koʻrsatilmaydi. */
  balances?: Record<string, bigint> | undefined;
  saving: boolean;
  onSave: (b: AdjustBody) => void;
}) {
  const [teacherId, setTeacher] = useState(p.teacherId);
  const [kind, setKind] = useState<AdjustBody['kind']>('bonus');
  const [amount, setAmount] = useState<bigint | null>(null);
  const [text, setText] = useState('');
  const note = text.trim();
  const label = kind === 'bonus' ? c.saveBonus : c.savePenalty;
  useMainButton({
    text: amount === null ? label : `${label} · ${plain(amount)}`,
    disabled: !teacherId || amount === null || note.length < 3,
    loading: p.saving,
    onClick: () =>
      teacherId &&
      amount !== null &&
      p.onSave({ teacherId, kind, amount: amount.toString(), note }),
  });
  const name = p.teacherId && p.staff.find((x) => x.id === p.teacherId)?.fullName;
  const month = capitalize(monthName(p.period));
  const left = teacherId ? p.balances?.[teacherId] : undefined;
  return (
    <Screen narrow title={c.adjustTitle} subtitle={[name, month].filter(Boolean).join(' · ')}>
      <Segmented
        label={c.kind}
        value={kind}
        options={[
          { value: 'bonus', label: c.kinds.bonus },
          { value: 'penalty', label: c.kinds.penalty },
        ]}
        onChange={setKind}
      />
      <MoneyAmount label={c.amount} hint={c.amountHint} value={amount} onChange={setAmount} />
      {p.teacherId === null && <Who staff={p.staff} value={teacherId} onChange={setTeacher} />}
      <Section>
        <RowArea
          label={c.note}
          maxLength={255}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </Section>
      {left !== undefined && amount !== null && <After left={left} amount={amount} kind={kind} />}
    </Screen>
  );
}
