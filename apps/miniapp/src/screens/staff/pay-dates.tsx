import type { EnrollmentDatesResult } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { DatePicker, Section } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { dayText } from '../../data/day-text.js';
import { type DatesRow, datesRows } from '../../data/staff-dates.js';
import { PanelButton } from '../common/panel-button.js';
import { EmptyRow } from './form-kit.js';
import { PersonHead } from './pay-parts.js';

const c = t.payPanel;

/** «Toʻlagan kuni»: bugun yoki oʻtgan kun; hisobga darrov taʼsir qilmaydi. */
export function PaidDayView(p: {
  name: string;
  value: string;
  min: string;
  today: string;
  onPick: (ymd: string) => void;
}) {
  const [day, setDay] = useState(p.value);
  return (
    <>
      <PersonHead name={p.name} title={c.whenPaid} subtitle={p.name} />
      <DatePicker value={day} mark={p.value} min={p.min} max={p.today} onChange={setDay} />
      <PanelButton text={c.pickDay} onClick={() => p.onPick(day)} />
    </>
  );
}

/** Eski summa ustidan chizilgan, yonida yangisi. */
function ChangeRow({ r, note }: { r: DatesRow; note?: string | undefined }) {
  return (
    <li className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 px-3.5 py-2">
      <span className="flex min-w-0 flex-col">
        <span className={`text-base text-text ${r.main ? 'font-semibold' : ''}`}>{r.label}</span>
        {note && <span className="text-sm text-text-muted">{note}</span>}
      </span>
      <span className="ml-auto flex items-baseline gap-3 whitespace-nowrap tabular-nums">
        <s className="text-[15px] text-text-muted">
          {formatMoney(r.before, { withCurrency: false })}
        </s>
        <span
          className={`text-lg font-bold ${r.after > r.before ? 'text-danger' : 'text-success'}`}
        >
          {formatMoney(r.after, { withCurrency: false })}
        </span>
      </span>
    </li>
  );
}

export interface StartDayViewProps {
  name: string;
  /** Ikki guruhda oʻqisa — qaysi guruh. */
  group?: string | undefined;
  today: string;
  min: string;
  /** Oxirgi mumkin boʻlgan kun: bugun yoki ketgan kuni. */
  max: string;
  /** Hozir yozilgan kun. */
  written: string;
  value: string;
  /** Yangi hisob; `null` — kun hali oʻzgarmagan, hisoblanmoqda yoki xato. */
  result: EnrollmentDatesResult | null;
  counting: boolean;
  saving: boolean;
  /** «14-dekabrdan 8 ta dars» — shu oy uchun nechta dars. */
  lessons: number | null;
  /** Guruh almashgan: ikkinchi guruhdagi sana ham siljiydi. */
  transferred: boolean;
  /** Xato yoki «oy yopilgan» — tugma ustida. */
  notice: ReactNode;
  onChange: (ymd: string) => void;
  onSave: () => void;
}

function saveText(r: EnrollmentDatesResult | null): string {
  if (!r) return c.save;
  const debt = BigInt(r.debt.after);
  return debt > 0n ? c.saveDebt.replace('{amount}', formatMoney(debt)) : c.saveNoDebt;
}

function Result(p: StartDayViewProps) {
  if (!p.result) return <EmptyRow text={p.counting ? t.staffDates.counting : c.pickRight} />;
  const rows = datesRows(p.result, p.today);
  if (rows.length === 0) return <EmptyRow text={c.same} />;
  const month = p.value.slice(0, 7);
  const note =
    p.lessons !== null
      ? c.lessonsFrom.replace('{date}', dayText(p.value, p.today)).replace('{n}', String(p.lessons))
      : undefined;
  return rows.map((r) => (
    <ChangeRow key={r.key} r={r} note={r.period === month ? note : undefined} />
  ));
}

/**
 * «Qachon kelgan?» (T-560, BR-51): toʻlov oynasidan chiqmasdan kun tanlanadi, eski va yangi qarz
 * yonma-yon; «Saqlash» tugmasida yangi qarz yozilgani uchun yana bir tasdiq soʻralmaydi.
 */
export function StartDayView(p: StartDayViewProps) {
  const hints = [
    p.transferred && t.staffDates.transferHint,
    t.staffDates.billHint,
    p.result?.repriced && t.staffDates.repriced,
  ];
  return (
    <>
      <PersonHead
        name={p.name}
        title={c.whenCame}
        subtitle={[p.name, p.group, c.nowWritten.replace('{date}', dayText(p.written, p.today))]
          .filter(Boolean)
          .join(' · ')}
      />
      <DatePicker value={p.value} mark={p.written} min={p.min} max={p.max} onChange={p.onChange} />
      <Section footer={hints.filter(Boolean).join(' ')}>
        <Result {...p} />
      </Section>
      <div className="empty:hidden [&>p]:mx-0 [&>p]:mt-0">{p.notice}</div>
      <PanelButton
        text={saveText(p.result)}
        onClick={p.onSave}
        disabled={p.result === null}
        loading={p.saving}
      />
    </>
  );
}
