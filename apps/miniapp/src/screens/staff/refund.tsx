import type { PaymentMethod } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  ListItem,
  MoneyAmount,
  PillChoice,
  RowField,
  Section,
  SectionTitle,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { Screen } from './form-kit.js';
import { Amount, sum } from './money-kit.js';

const c = t.studentMoney;
const f = t.staffFinance;
const METHODS = ['cash', 'card', 'bank', 'other'] as const satisfies readonly PaymentMethod[];

export interface RefundViewProps {
  student: string;
  advance: bigint;
  /** Director — darhol; aks holda soʻrov. */
  direct: boolean;
  saving: boolean;
  onSave: (v: { amount: bigint; method: PaymentMethod; reason: string }) => void;
}

/** Avansni qaytarish (BR-17, FR-PAY-6). Summa oldindan — hammasi. */
export function RefundView(p: RefundViewProps) {
  const [amount, setAmount] = useState<bigint | null>(p.advance > 0n ? p.advance : null);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [reason, setReason] = useState('');
  const over = amount !== null && amount > p.advance;
  const valid = amount !== null && !over && reason.trim().length >= 3;
  const direct = amount
    ? f.refundSave.replace('{amount}', `${sum(amount)} soʻm`)
    : f.refundSave.replace(' · {amount}', '');
  useMainButton({
    text: p.direct ? direct : t.staffPayments.sendRequest,
    disabled: !valid,
    loading: p.saving,
    onClick: () => amount && p.onSave({ amount, method, reason: reason.trim() }),
  });
  return (
    <Screen title={c.refundTitle} subtitle={p.student} narrow>
      <MoneyAmount
        label={f.refundAmount}
        value={amount}
        onChange={setAmount}
        hint={over ? c.overMax.replace('{amount}', `${sum(p.advance)} soʻm`) : c.tapAmount}
      />
      <Section>
        <ListItem
          before={<ToneIcon icon={Wallet} tone="green" />}
          title={c.prepaid}
          subtitle={c.prepaidMax}
          after={<Amount value={p.advance} />}
        />
      </Section>
      <div className="flex flex-col gap-2">
        <SectionTitle>{f.refundMethod}</SectionTitle>
        <PillChoice
          label={f.refundMethod}
          value={method}
          options={METHODS.map((m) => ({ value: m, label: t.staffPay.methods[m] }))}
          onChange={(m) => m && setMethod(m)}
        />
      </div>
      <Section footer={p.direct ? undefined : f.refundRequestHint}>
        <RowField
          label={t.staffPayments.reason}
          maxLength={500}
          autoComplete="off"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Section>
    </Screen>
  );
}
