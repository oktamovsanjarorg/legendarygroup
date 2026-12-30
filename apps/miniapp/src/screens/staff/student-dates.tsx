import { DATES_MIN, type EnrollmentDatesInput, type EnrollmentDatesResult } from '@lg/contracts';
import { capitalize, formatPeriod, miniappMessages as t, monthName } from '@lg/i18n';
import { DatePicker, ListItem, Section, Segmented, ToneIcon, useMainButton } from '@lg/ui-tg';
import { CalendarDays, ReceiptText, Wallet } from 'lucide-react';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import { addDays } from '../../data/time.js';
import { Screen } from './form-kit.js';
import { Change, sum } from './money-kit.js';

const c = t.staffDates;
const s = t.studentForms;

export interface DatesViewProps {
  student: string;
  group: string;
  today: string;
  value: EnrollmentDatesInput;
  /** Hozir yozilgan sanalar. */
  now: EnrollmentDatesInput;
  /** Guruh almashgan — chegara ikkala guruhda siljiydi. */
  transferred: boolean;
  /** `null` — sana hali oʻzgarmagan yoki xato. */
  result: EnrollmentDatesResult | null;
  counting: boolean;
  saving: boolean;
  onChange: (v: EnrollmentDatesInput) => void;
  onSave: () => void;
}

type Sum = { before: string; after: string };

const ChangeRow = (p: { title: string; subtitle?: string | undefined; v: Sum }) => (
  <ListItem
    before={<ToneIcon icon={ReceiptText} tone="violet" />}
    title={p.title}
    subtitle={p.subtitle}
    after={<Change from={BigInt(p.v.before)} to={BigInt(p.v.after)} />}
  />
);

function useNames(today: string) {
  return (period: string) =>
    capitalize(period.slice(0, 4) === today.slice(0, 4) ? monthName(period) : formatPeriod(period));
}

/** Qarz va ortiqcha pul — faqat oʻzgarsa; qilingan toʻlovlar joyida qoladi. */
function Totals({ r }: { r: EnrollmentDatesResult }) {
  const moved = (v: Sum) => v.before !== v.after;
  return (
    <>
      {moved(r.debt) && <ChangeRow title={t.payPanel.totalDebt} v={r.debt} />}
      {moved(r.advance) && <ChangeRow title={t.payPanel.extra} v={r.advance} />}
      <ListItem
        before={<ToneIcon icon={Wallet} tone="green" />}
        title={s.paymentsKept}
        subtitle={s.unchanged}
      />
    </>
  );
}

function Bill(p: DatesViewProps) {
  const name = useNames(p.today);
  const r = p.result;
  const day = (period: string) =>
    p.value.startDate.startsWith(period) && !p.value.startDate.endsWith('-01')
      ? s.fromDay.replace('{day}', String(Number(p.value.startDate.slice(8))))
      : undefined;
  return (
    <Section title={s.howBill} footer={r?.repriced ? c.repriced : undefined}>
      {!r && (
        <li className="px-3.5 py-3 text-sm text-text-muted" aria-live="polite">
          {p.counting ? c.counting : c.pick}
        </li>
      )}
      {r && r.months.length === 0 && <li className="px-3.5 py-3 text-base text-text">{c.same}</li>}
      {r?.months.map((m) => (
        <ChangeRow key={m.period} title={name(m.period)} subtitle={day(m.period)} v={m} />
      ))}
      {r && <Totals r={r} />}
    </Section>
  );
}

/** Tugmada natija: bitta oy boʻlsa — «Saqlash · oktabr 457 000». */
function saveText(r: EnrollmentDatesResult | null): string {
  const [only, ...rest] = r?.months ?? [];
  if (!only || rest.length > 0) return c.save;
  return s.saveWith.replace('{what}', `${monthName(only.period)} ${sum(BigInt(only.after))}`);
}

type Edge = 'startDate' | 'endDate';

/** MS-23b Kelgan/ketgan sana (T-537): yangi hisob saqlashdan oldin koʻrinadi. */
export function DatesView(p: DatesViewProps) {
  const [edge, setEdge] = useState<Edge>('startDate');
  const value = p.value[edge] ?? p.value.startDate;
  const was = p.now[edge];
  useMainButton({
    text: saveText(p.result),
    disabled: p.result === null,
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={c.title} subtitle={`${p.student} · ${p.group}`} narrow>
      {p.value.endDate !== null && (
        <Segmented<Edge>
          label={c.title}
          value={edge}
          options={[
            { value: 'startDate', label: c.start },
            { value: 'endDate', label: c.end },
          ]}
          onChange={setEdge}
        />
      )}
      <DatePicker
        key={edge}
        value={value}
        mark={was ?? undefined}
        min={DATES_MIN}
        max={addDays(p.today, 365)}
        onChange={(ymd) => p.onChange({ ...p.value, [edge]: ymd })}
      />
      {was !== null && value !== was && (
        <Section footer={p.transferred ? c.transferHint : undefined}>
          <ListItem
            before={<ToneIcon icon={CalendarDays} tone="blue" />}
            title={dayText(value, p.today)}
            subtitle={s.was.replace('{date}', dayText(was, p.today))}
          />
        </Section>
      )}
      <Bill {...p} />
    </Screen>
  );
}
