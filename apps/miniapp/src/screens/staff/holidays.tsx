import type { HolidayDto } from '@lg/contracts';
import { formatDate, formatYmd, miniappMessages as t } from '@lg/i18n';
import { ListItem, RowField, Section, SectionTitle, useMainButton, useWide } from '@lg/ui-tg';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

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

const noon = (ymd: string) => new Date(`${ymd}T12:00:00+05:00`);
const dayMonth = (ymd: string) => formatDate(noon(ymd), { withYear: false });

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
  const label = date ? c.addDay.replace('{date}', dayMonth(date)) : c.addHoliday;
  // Kompyuterda tugma maydonlarning ostida, telefonda — pastda.
  useMainButton({
    text: label,
    visible: !wide,
    disabled: !ready,
    loading: p.saving,
    onClick: add,
  });
  return (
    <div className="flex flex-col gap-2">
      <SectionTitle>{c.addMore}</SectionTitle>
      <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2">
        <Section>
          <RowField
            label={c.date}
            type="date"
            min={p.today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </Section>
        <Section>
          <RowField
            label={c.holidayName}
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </Section>
      </div>
      <p className="px-1 text-sm text-text-muted">{c.holidayHint}</p>
      {wide && (
        <button
          type="button"
          disabled={!ready || p.saving}
          onClick={add}
          className="h-11 self-start rounded-[14px] bg-primary px-4 text-[15px] font-semibold text-primary-text disabled:opacity-50"
        >
          {label}
        </button>
      )}
    </div>
  );
}

const STEP =
  'flex size-11 items-center justify-center text-link active:opacity-60 disabled:opacity-40';

function YearPick({ year, onYear }: Pick<HolidaysViewProps, 'year' | 'onYear'>) {
  return (
    <div className="flex items-center rounded-2xl bg-bg desk:border desk:border-border">
      <button type="button" aria-label={c.prevYear} className={STEP} onClick={() => onYear(-1)}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <span className="text-base font-bold text-text tabular-nums">{year}</span>
      <button type="button" aria-label={c.nextYear} className={STEP} onClick={() => onYear(1)}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

/** Sana belgisi: kun va oy. */
const Day = ({ date }: { date: string }) => (
  <span
    aria-hidden
    className="flex size-12 flex-col items-center justify-center rounded-2xl bg-danger/10 leading-none font-bold text-danger"
  >
    <span className="text-lg">{Number(date.slice(8))}</span>
    <span className="text-xs font-semibold">{dayMonth(date).split('-')[1]?.slice(0, 3)}</span>
  </span>
);

const weekday = (ymd: string) => c.weekdaysLong[(noon(ymd).getUTCDay() + 6) % 7];

/** MS-22 Bayramlar: shu kuni dars yoʻq (BR-3/BR-5); oʻtgani oʻzgarmaydi. */
export function HolidaysView(p: HolidaysViewProps) {
  const [removing, setRemoving] = useState<HolidayDto | null>(null);
  return (
    <Screen title={c.holidays} action={<YearPick year={p.year} onYear={p.onYear} />} narrow>
      {p.items.length === 0 ? (
        <p className="px-1 text-[15px] text-text-muted">{c.noHolidays}</p>
      ) : (
        <Section>
          {p.items.map((h) => {
            const open = h.date >= p.today;
            return (
              <ListItem
                key={h.date}
                before={<Day date={h.date} />}
                title={h.name}
                subtitle={weekday(h.date)}
                chevron={open}
                onClick={open ? () => setRemoving(h) : undefined}
              />
            );
          })}
        </Section>
      )}
      <AddHoliday today={p.today} saving={p.saving} onAdd={p.onAdd} />
      <ConfirmSheet
        open={removing !== null}
        title={c.deleteHoliday}
        action={c.deleteHoliday}
        danger
        onClose={() => setRemoving(null)}
        onConfirm={() => removing && p.onDelete(removing.date)}
      >
        {c.deleteHolidayAsk.replace(
          '{name}',
          removing ? `${removing.name}, ${formatYmd(removing.date)}` : '',
        )}
      </ConfirmSheet>
    </Screen>
  );
}
