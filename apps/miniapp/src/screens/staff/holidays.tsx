import type { HolidayDto } from '@lg/contracts';
import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { EmptyState, ListItem, Section, TextField, useMainButton, useWide } from '@lg/ui-tg';
import { useState } from 'react';
import { Fields, Screen } from './form-kit.js';
import { ConfirmSheet, StepBar } from './kit.js';

const c = t.staffCalendar;

export interface HolidaysViewProps {
  year: number;
  today: string;
  items: readonly HolidayDto[];
  saving: boolean;
  onYear: (step: -1 | 1) => void;
  onAdd: (h: HolidayDto) => void;
  onDelete: (date: string) => void;
}

function AddHoliday(p: Pick<HolidaysViewProps, 'today' | 'saving' | 'onAdd'>) {
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const wide = useWide();
  const ready = date >= p.today && name.trim().length >= 2;
  const add = () => {
    p.onAdd({ date, name: name.trim() });
    setDate('');
    setName('');
  };
  // Kompyuterda tugma maydonlarning ostida, telefonda — pastda.
  useMainButton({ text: c.addHoliday, visible: ready && !wide, loading: p.saving, onClick: add });
  return (
    <Fields title={c.addHoliday} footer={c.holidayHint}>
      <TextField
        label={c.date}
        type="date"
        min={p.today}
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
      <TextField
        label={c.holidayName}
        maxLength={100}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {wide && (
        <button
          type="button"
          disabled={!ready || p.saving}
          onClick={add}
          className="h-11 self-start rounded-[14px] bg-primary px-4 text-[15px] font-semibold text-primary-text disabled:opacity-50"
        >
          {c.addHoliday}
        </button>
      )}
    </Fields>
  );
}

/** MS-22 Bayramlar: shu kuni dars yo'q (BR-3/BR-5); o'tgani o'zgarmaydi. */
export function HolidaysView(p: HolidaysViewProps) {
  const [removing, setRemoving] = useState<HolidayDto | null>(null);
  const wide = useWide();
  return (
    <Screen title={c.holidays} narrow>
      <StepBar
        label={c.year.replace('{y}', String(p.year))}
        prevLabel={c.prevYear}
        nextLabel={c.nextYear}
        onStep={p.onYear}
      />
      {wide && <AddHoliday today={p.today} saving={p.saving} onAdd={p.onAdd} />}
      {p.items.length === 0 ? (
        wide ? (
          <p className="px-1 text-[15px] text-text-muted">{c.noHolidays}</p>
        ) : (
          <EmptyState title={c.noHolidays} />
        )
      ) : (
        <Section>
          {p.items.map((h) => {
            const open = h.date >= p.today;
            return (
              <ListItem
                key={h.date}
                title={h.name}
                subtitle={formatYmd(h.date)}
                after={
                  open ? <span className="text-danger">{t.staffGroups.remove}</span> : undefined
                }
                onClick={open ? () => setRemoving(h) : undefined}
              />
            );
          })}
        </Section>
      )}
      {!wide && <AddHoliday today={p.today} saving={p.saving} onAdd={p.onAdd} />}
      <ConfirmSheet
        open={removing !== null}
        title={c.deleteHoliday}
        action={c.deleteHoliday}
        danger
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && p.onDelete(removing.date)}
      >
        {c.deleteHolidayAsk.replace('{name}', removing?.name ?? '')}
      </ConfirmSheet>
    </Screen>
  );
}
