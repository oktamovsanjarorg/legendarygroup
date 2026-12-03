import type { DebtWriteOffPreview, DebtWriteOffResult } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import {
  ActionSheet,
  EmptyState,
  ListItem,
  MoneyText,
  Section,
  TextArea,
  useMainButton,
} from '@lg/ui-tg';
import { useState } from 'react';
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

/** Jami, oylar va o'quvchilar bo'yicha — Director nima kechirilishini ko'radi. */
function Breakdown({ p }: { p: DebtWriteOffPreview }) {
  return (
    <>
      <Section>
        <ListItem title={<MoneyText amount={BigInt(p.total)} />} subtitle={c.total} />
        <ListItem
          title={c.studentCount.replace('{n}', String(p.studentCount))}
          subtitle={c.students}
        />
      </Section>
      <Section title={c.byPeriod}>
        {p.periods.map((x) => (
          <ListItem
            key={x.period}
            title={formatPeriod(x.period)}
            subtitle={c.studentCount.replace('{n}', String(x.studentCount))}
            after={<MoneyText amount={BigInt(x.amount)} />}
          />
        ))}
      </Section>
      <Section title={c.byStudent}>
        {p.students.map((x) => (
          <ListItem
            key={x.studentId}
            title={x.fullName}
            after={<MoneyText amount={BigInt(x.amount)} />}
          />
        ))}
      </Section>
    </>
  );
}

/** Qaytarib bo'lmaydigan amal — oxirgi ogohlantirish (nechta o'quvchi, qancha summa). */
function ConfirmSheet(p: {
  open: boolean;
  preview: DebtWriteOffPreview;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <ActionSheet
      open={p.open}
      title={c.confirmTitle}
      cancelLabel={c.cancel}
      onClose={p.onClose}
      actions={[{ label: c.confirm, tone: 'danger', onSelect: p.onConfirm }]}
    >
      <p className="px-4 pb-2 text-sm text-text-muted">
        {fill(c.confirmText, p.preview.studentCount, p.preview.total)}
      </p>
    </ActionSheet>
  );
}

/** MS-36 Hisobni noldan boshlash (BR-38, `debt.write_off`): ko'rib chiqish → sabab → tasdiq. */
export function DebtResetView(p: DebtResetViewProps) {
  const [reason, setReason] = useState('');
  const [confirm, setConfirm] = useState(false);
  const has = p.preview.total !== '0';
  useMainButton({
    text: c.submit,
    visible: has && reason.trim().length >= 3,
    loading: p.busy,
    onClick: () => setConfirm(true),
  });
  return (
    <Screen title={c.title} subtitle={c.subtitle}>
      <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
      <p className="px-4 text-sm text-text-muted">{c.through}</p>
      {p.done && (
        <p role="status" className="mx-2 rounded-xl bg-success-bg p-3 text-sm text-success">
          {fill(c.done, p.done.studentCount, p.done.total)}
        </p>
      )}
      {has ? (
        <>
          <p className="mx-2 rounded-xl bg-warning-bg p-3 text-sm text-warning">{c.explain}</p>
          <Breakdown p={p.preview} />
          <div className="flex flex-col gap-1.5 px-2">
            <TextArea
              label={c.reason}
              placeholder={c.reasonPlaceholder}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <p className="px-4 text-xs text-text-muted">{c.reasonHint}</p>
          </div>
        </>
      ) : (
        <EmptyState title={c.empty} hint={c.emptyHint} />
      )}
      <ConfirmSheet
        open={confirm}
        preview={p.preview}
        onClose={() => setConfirm(false)}
        onConfirm={() => {
          setConfirm(false);
          p.onSubmit(reason.trim());
        }}
      />
    </Screen>
  );
}
