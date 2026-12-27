import type { EnrollmentDatesInput, EnrollmentDatesResult } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section, TextField, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { datesLines } from '../../data/staff-dates.js';
import { Fields, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffDates;

export interface DatesViewProps {
  student: string;
  group: string;
  today: string;
  value: EnrollmentDatesInput;
  /** Guruh almashgan — chegara ikkala guruhda siljiydi. */
  transferred: boolean;
  /** `null` — sana hali o'zgarmagan yoki xato. */
  result: EnrollmentDatesResult | null;
  counting: boolean;
  saving: boolean;
  onChange: (v: EnrollmentDatesInput) => void;
  onSave: () => void;
}

const Lines = ({ items }: { items: readonly string[] }) =>
  items.map((text, i) => (
    <li
      key={text}
      className={`border-b border-border px-4 py-3 text-base text-text last:border-0 ${i === 0 ? 'font-semibold' : ''}`}
    >
      {text}
    </li>
  ));

/** MS-23b Kelgan/ketgan sana (T-537): yangi hisob saqlashdan oldin ko'rinadi, keyin tasdiq. */
export function DatesView(p: DatesViewProps) {
  const { value, result } = p;
  const [confirm, setConfirm] = useState(false);
  const lines = result ? datesLines(result, p.today) : [];
  useMainButton({
    text: c.save,
    disabled: result === null,
    loading: p.saving,
    onClick: () => setConfirm(true),
  });
  const footer = result?.repriced ? `${c.billHint} ${c.repriced}` : c.billHint;
  return (
    <Screen title={c.title} subtitle={`${p.student} · ${p.group}`}>
      <Fields footer={p.transferred ? c.transferHint : undefined}>
        <TextField
          label={c.start}
          type="date"
          value={value.startDate}
          onChange={(e) => p.onChange({ ...value, startDate: e.target.value })}
        />
        {value.endDate !== null && (
          <TextField
            label={c.end}
            type="date"
            value={value.endDate}
            onChange={(e) => p.onChange({ ...value, endDate: e.target.value })}
          />
        )}
      </Fields>
      <Section title={c.bill} footer={footer}>
        {result ? (
          <Lines items={lines} />
        ) : (
          <li className="px-4 py-3 text-sm text-text-muted" aria-live="polite">
            {p.counting ? c.counting : c.pick}
          </li>
        )}
      </Section>
      <ConfirmSheet
        open={confirm && result !== null}
        title={c.confirmTitle}
        action={c.confirm}
        onClose={() => setConfirm(false)}
        onConfirm={p.onSave}
      >
        <div className="flex flex-col gap-1 px-4 pb-2 text-base text-text">
          {lines.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      </ConfirmSheet>
    </Screen>
  );
}
