import { DATES_MIN } from '@lg/contracts';
import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import {
  DatePicker,
  ListItem,
  MarkDot,
  MoneyInput,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CalendarCheck, CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import {
  amountMissing,
  monthsBefore,
  type SetupGroup,
  type SetupRow,
} from '../../data/staff-setup.js';
import { Screen } from './form-kit.js';

const c = t.staffSetup;
const s = t.studentForms;

export interface SetupViewProps {
  student: string;
  today: string;
  groups: readonly SetupGroup[];
  rows: Readonly<Record<string, SetupRow>>;
  saving: boolean;
  onRow: (enrollmentId: string, row: SetupRow) => void;
  onSave: () => void;
}

function MonthRow(p: {
  period: string;
  price: bigint;
  row: SetupRow;
  onRow: (r: SetupRow) => void;
}) {
  const { period, row } = p;
  const unpaid = period in row.unpaid;
  const set = (v: bigint | null | undefined) => {
    const rest = Object.entries(row.unpaid).filter(([k]) => k !== period);
    p.onRow({
      ...row,
      unpaid: Object.fromEntries(v === undefined ? rest : [...rest, [period, v]]),
    });
  };
  const name = capitalize(monthName(period));
  const state = unpaid ? c.unpaid : c.paid;
  return (
    <>
      <ListItem
        before={<ToneIcon icon={CalendarDays} tone="blue" />}
        title={name}
        subtitle={<span className={unpaid ? 'text-danger' : undefined}>{state}</span>}
        after={
          <button
            type="button"
            aria-label={`${name}: ${state}`}
            aria-pressed={!unpaid}
            onClick={() => set(unpaid ? undefined : p.price)}
            className="flex size-12 items-center justify-center rounded-full active:opacity-70"
          >
            <MarkDot kind={unpaid ? 'absent' : 'present'} />
          </button>
        }
      />
      {unpaid && (
        <li className="px-3.5 pb-3">
          <MoneyInput
            label={`${name} — ${c.unpaid}`}
            value={row.unpaid[period] ?? null}
            error={row.unpaid[period] ? null : c.needAmount}
            onChange={(v) => set(v)}
          />
        </li>
      )}
    </>
  );
}

/** «Kelgan sanasi 5-oktabr · Oʻzgartirish» — bosilsa oʻzimizning kalendar ochiladi. */
function StartDate(p: {
  title: string | undefined;
  value: string;
  today: string;
  onChange: (ymd: string) => void;
}) {
  const [open, setOpen] = useState(p.value === '');
  return (
    <>
      <Section title={p.title}>
        <ListItem
          before={<ToneIcon icon={CalendarCheck} tone="green" />}
          title={s.cameOn}
          subtitle={p.value ? dayText(p.value, p.today) : undefined}
          after={<span className="text-sm font-semibold text-link">{s.change}</span>}
          onClick={() => setOpen((v) => !v)}
        />
      </Section>
      {open && (
        <DatePicker
          value={p.value || p.today}
          min={DATES_MIN}
          max={p.today}
          onChange={(ymd) => {
            p.onChange(ymd);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

function GroupSetup(p: {
  g: SetupGroup;
  row: SetupRow;
  today: string;
  /** Bitta guruh — nomi sahifa tepasida. */
  named: boolean;
  onRow: (row: SetupRow) => void;
}) {
  const { g, row } = p;
  const months = row.startDate ? monthsBefore(row.startDate, p.today) : [];
  return (
    <>
      <StartDate
        title={p.named ? g.name : undefined}
        value={row.startDate}
        today={p.today}
        onChange={(startDate) => p.onRow({ ...row, startDate })}
      />
      <Section
        title={s.whichPaid}
        note={months.length > 0 ? s.tapToSwitch : undefined}
        footer={s.setupFooter}
      >
        {months.length === 0 && (
          <li className="px-3.5 py-3 text-sm text-text-muted">{c.noMonths}</li>
        )}
        {months.map((m) => (
          <MonthRow key={m} period={m} price={g.price} row={row} onRow={p.onRow} />
        ))}
      </Section>
    </>
  );
}

/** MS-05b Boshlangʻich holat (T-145): har guruh — kelgan sana va oldingi oylar. */
export function SetupView({ student, today, groups, rows, saving, onRow, onSave }: SetupViewProps) {
  const valid = groups.every((g) => {
    const r = rows[g.enrollmentId];
    return r && r.startDate !== '' && r.startDate <= today;
  });
  const missing = valid && groups.some((g) => amountMissing(rows[g.enrollmentId], today));
  useMainButton({
    text: c.save,
    onClick: onSave,
    loading: saving,
    visible: valid,
    disabled: missing,
  });
  const single = groups.length === 1 ? groups[0] : undefined;
  return (
    <Screen title={c.title} subtitle={[student, single?.name].filter(Boolean).join(' · ')} narrow>
      {groups.map((g) => {
        const row = rows[g.enrollmentId];
        return (
          row && (
            <GroupSetup
              key={g.enrollmentId}
              g={g}
              row={row}
              today={today}
              named={!single}
              onRow={(r) => onRow(g.enrollmentId, r)}
            />
          )
        );
      })}
    </Screen>
  );
}
