import { PAYROLL_BASES, type PayrollStaffOption, TEACHER_CONTRACT_TYPES } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  InlineButton,
  PillChoice,
  readMoney,
  RowField,
  Section,
  SectionTitle,
  Segmented,
  useMainButton,
} from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { contractBody, type ContractForm } from '../../data/staff-payroll.js';
import { Pair, Screen } from './form-kit.js';
import { StartDateRow } from './start-date-row.js';

const c = t.staffContracts;

export interface ContractNewProps {
  form: ContractForm;
  staff: readonly PayrollStaffOption[];
  groups: readonly { id: string; name: string }[];
  today: string;
  saving: boolean;
  onForm: (f: ContractForm) => void;
  onSave: () => void;
}

type FormProps = Pick<ContractNewProps, 'form' | 'onForm'>;

const Ask = (p: { title: string; children: ReactNode }) => (
  <div className="flex flex-col gap-2">
    <SectionTitle>{p.title}</SectionTitle>
    {p.children}
  </div>
);

const money = (v: bigint | null) => (v === null ? '' : formatMoney(v, { withCurrency: false }));

/** Turga kerak boʻlgan kataklar: «Ikkalasi»da yonma-yon. */
function Amounts({ form, onForm }: FormProps) {
  return (
    <div className={form.type === 'mixed' ? 'grid grid-cols-2 gap-2.5' : ''}>
      {form.type !== 'percent' && (
        <Section>
          <RowField
            label={c.fixed}
            inputMode="numeric"
            autoComplete="off"
            value={money(form.fixed)}
            onChange={(e) => onForm({ ...form, fixed: readMoney(e.target.value) })}
          />
        </Section>
      )}
      {form.type !== 'fixed' && (
        <Section>
          <RowField
            label={c.percent}
            inputMode="decimal"
            maxLength={6}
            value={form.percent}
            onChange={(e) => onForm({ ...form, percent: e.target.value })}
          />
        </Section>
      )}
    </div>
  );
}

function Groups({ form, groups, onForm }: FormProps & Pick<ContractNewProps, 'groups'>) {
  const [choosing, setChoosing] = useState(form.groupId !== null);
  return (
    <Ask title={c.group}>
      <PillChoice
        label={c.group}
        value={choosing ? 'some' : 'all'}
        options={[
          { value: 'all', label: c.allGroups },
          { value: 'some', label: c.choose },
        ]}
        onChange={(v) => {
          if (!v) return;
          setChoosing(v === 'some');
          if (v === 'all') onForm({ ...form, groupId: null });
        }}
      />
      {choosing && (
        <PillChoice
          label={c.choose}
          value={form.groupId}
          options={groups.map((g) => ({ value: g.id, label: g.name }))}
          onChange={(groupId) => onForm({ ...form, groupId })}
        />
      )}
    </Ask>
  );
}

/** Qachondan, oʻrniga kirgan darsi puli; tugash sanasi soʻralganda ochiladi. */
function Dates({ form, today, onForm }: FormProps & Pick<ContractNewProps, 'today'>) {
  const [ending, setEnding] = useState(form.to !== '');
  return (
    <div className="flex flex-col gap-2">
      <Section footer={c.replaceHint}>
        <StartDateRow
          label={c.from}
          value={form.from}
          today={today}
          onPick={(from) => onForm({ ...form, from })}
        />
        {ending && (
          <StartDateRow
            label={c.to}
            value={form.to}
            today={today}
            min={form.from}
            empty={{ text: c.pick, action: c.pickAction }}
            onPick={(to) => onForm({ ...form, to })}
          />
        )}
        <RowField
          label={c.perLesson}
          inputMode="numeric"
          autoComplete="off"
          placeholder={c.optional}
          value={money(form.perLesson)}
          onChange={(e) => onForm({ ...form, perLesson: readMoney(e.target.value) })}
        />
      </Section>
      {!ending && <InlineButton onClick={() => setEnding(true)}>{c.addEnd}</InlineButton>}
    </div>
  );
}

/** Yangi shartnoma: kim bilan → qanday toʻlanadi → foiz va guruhlar → muddat. */
export function ContractNewView(p: ContractNewProps) {
  const { form, onForm } = p;
  useMainButton({
    text: c.save,
    disabled: contractBody(form) === null,
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={c.add}>
      <Pair
        left={
          <>
            <Ask title={c.who}>
              <PillChoice
                label={c.who}
                value={form.teacherId}
                options={p.staff.map((s) => ({ value: s.id, label: s.fullName }))}
                onChange={(teacherId) => onForm({ ...form, teacherId })}
              />
            </Ask>
            <Ask title={c.type}>
              <Segmented
                label={c.type}
                value={form.type}
                options={TEACHER_CONTRACT_TYPES.map((value) => ({ value, label: c.types[value] }))}
                onChange={(type) => onForm({ ...form, type })}
              />
              <Amounts form={form} onForm={onForm} />
            </Ask>
          </>
        }
        right={
          <>
            {form.type !== 'fixed' && (
              <Ask title={c.base}>
                <PillChoice
                  label={c.base}
                  value={form.base}
                  options={PAYROLL_BASES.map((value) => ({ value, label: c.bases[value] }))}
                  onChange={(base) => base && onForm({ ...form, base })}
                />
              </Ask>
            )}
            <Groups form={form} groups={p.groups} onForm={onForm} />
            <Dates form={form} today={p.today} onForm={onForm} />
          </>
        }
      />
    </Screen>
  );
}
