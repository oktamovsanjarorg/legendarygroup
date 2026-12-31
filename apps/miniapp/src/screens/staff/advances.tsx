import type { PayrollStaffOption, TeacherAdvance } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  MoneyAmount,
  PillChoice,
  RowArea,
  Section,
  SectionTitle,
  useMainButton,
  DeskButton,
  useWide,
} from '@lg/ui-tg';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { advanceBody, type AdvanceForm } from '../../data/staff-payroll.js';
import { EmptyRow, Pair, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { PersonRow } from './person-row.js';
import { StartDateRow, startDateText } from './start-date-row.js';

const a = t.staffAdvances;
const plain = (v: bigint) => formatMoney(v, { withCurrency: false });

/** MS-28c Avanslar (BR-28): qoldigʻi yoki ushlab boʻlingani. */
export function AdvancesView(p: {
  items: readonly TeacherAdvance[];
  today: string;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  const [remove, setRemove] = useState<string | null>(null);
  const wide = useWide();
  useMainButton({ text: a.add, visible: !wide, onClick: p.onAdd });
  const action = wide && (
    <DeskButton icon={Plus} onClick={p.onAdd}>
      {a.add}
    </DeskButton>
  );
  return (
    <Screen action={action} narrow title={a.title}>
      <Section footer={a.hint}>
        {p.items.length === 0 && <EmptyRow text={a.empty} />}
        {p.items.map((x) => {
          const left = BigInt(x.amount) - BigInt(x.withheld);
          const state = left === 0n ? a.settled : a.left.replace('{sum}', formatMoney(left));
          return (
            <PersonRow
              key={x.id}
              name={x.teacherName}
              subtitle={[startDateText(x.givenAt.slice(0, 10), p.today), state, x.note]
                .filter(Boolean)
                .join(' · ')}
              onOpen={() => setRemove(x.id)}
              end={
                <span className="text-base font-bold text-text tabular-nums">
                  {plain(BigInt(x.amount))}
                </span>
              }
            />
          );
        })}
      </Section>
      <ConfirmSheet
        open={remove !== null}
        title={a.removeTitle}
        action={a.remove}
        danger
        onClose={() => setRemove(null)}
        onConfirm={() => remove && p.onRemove(remove)}
      />
    </Screen>
  );
}

export function AdvanceNewView(p: {
  form: AdvanceForm;
  staff: readonly PayrollStaffOption[];
  today: string;
  saving: boolean;
  onForm: (f: AdvanceForm) => void;
  onSave: () => void;
}) {
  const { form, onForm } = p;
  useMainButton({
    text: form.amount === null ? a.save : `${a.save} · ${plain(form.amount)}`,
    disabled: advanceBody(form, p.today) === null,
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={a.add}>
      <Pair
        left={
          <>
            <MoneyAmount
              label={a.amount}
              hint={a.amountHint}
              value={form.amount}
              onChange={(amount) => onForm({ ...form, amount })}
            />
            <div className="flex flex-col gap-2">
              <SectionTitle>{a.who}</SectionTitle>
              <PillChoice
                label={a.who}
                value={form.teacherId}
                options={p.staff.map((s) => ({ value: s.id, label: s.fullName }))}
                onChange={(teacherId) => onForm({ ...form, teacherId })}
              />
            </div>
          </>
        }
        right={
          <Section footer={a.hint}>
            <StartDateRow
              label={a.date}
              value={form.date}
              today={p.today}
              max={p.today}
              onPick={(date) => onForm({ ...form, date })}
            />
            <RowArea
              label={a.note}
              placeholder={a.optional}
              maxLength={255}
              value={form.note}
              onChange={(e) => onForm({ ...form, note: e.target.value })}
            />
          </Section>
        }
      />
    </Screen>
  );
}
