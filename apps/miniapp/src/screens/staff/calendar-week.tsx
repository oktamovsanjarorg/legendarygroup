import type { LessonDto } from '@lg/contracts';
import { formatPeriod, miniappMessages as t, monthShort } from '@lg/i18n';
import { type IconTone, LessonRow, MonthSwitch, NowTag } from '@lg/ui-tg';
import { ChevronRight } from 'lucide-react';
import { Fragment } from 'react';

const c = t.staffCalendar;

const dayNo = (ymd: string) => Number(ymd.slice(8));

/** Hafta oraligʻi: `21–27-dek`, `28-dek – 3-yan`. */
export function weekRange(first: string, last: string): string {
  const end = `${dayNo(last)}-${monthShort(last)}`;
  return first.slice(0, 7) === last.slice(0, 7)
    ? `${dayNo(first)}–${end}`
    : `${dayNo(first)}-${monthShort(first)} – ${end}`;
}

export const dayName = (ymd: string) => {
  const weekday = new Date(`${ymd}T12:00:00Z`).getUTCDay(); // 0 — yakshanba
  return c.weekdaysLong[(weekday + 6) % 7];
};
/** `15-dekabr`. */
export const dayLabel = (ymd: string) =>
  `${dayNo(ymd)}-${formatPeriod(ymd.slice(0, 7)).split(',')[0]}`;

/** `Bugun` yoki `Seshanba, 15-dekabr`. */
export const dayText = (ymd: string, today: string) =>
  ymd === today ? c.today : `${dayName(ymd)}, ${dayLabel(ymd)}`;

/** `Bugun, 26-dekabr · 3 ta dars`. */
export function dayTitle(date: string, today: string, count: number): string {
  const day = `${date === today ? c.today : dayName(date)}, ${dayLabel(date)}`;
  if (count === 0) return day;
  // Tor ekranda «3 ta dars» yaxlit koʻchadi.
  return `${day} · ${c.count.replace('{n}', String(count)).replaceAll(' ', '\u00A0')}`;
}

/** Sarlavha oʻngida: «Bugun» (boshqa kun tanlangan boʻlsa) va hafta almashtirgich. */
export function WeekSwitch(p: {
  label: string;
  showToday: boolean;
  onToday: () => void;
  onWeek: (step: -1 | 1) => void;
}) {
  return (
    <div className="ml-auto flex items-center gap-1">
      {p.showToday && (
        <button
          type="button"
          onClick={p.onToday}
          className="min-h-11 rounded-xl px-2.5 text-[15px] font-semibold text-link active:bg-bg desk:hover:bg-bg"
        >
          {c.today}
        </button>
      )}
      <MonthSwitch
        label={p.label}
        prevLabel={c.prevWeek}
        nextLabel={c.nextWeek}
        onStep={p.onWeek}
      />
    </div>
  );
}

/** Ustozi, xonasi va turi: «Karimova Nodira», «1-xona», «Qoʻshimcha». */
export const lessonWhere = (l: LessonDto): readonly string[] =>
  [
    l.teacher?.name ?? t.staffGroups.noTeacher,
    l.room?.name,
    c.kinds[l.kind],
    l.isSubstitute && c.substitute,
  ].filter((x): x is string => Boolean(x));

/** «Karimova Nodira · 1-xona»: har boʻlagi yaxlit — «2-» va «xona» ikki qatorga boʻlinmaydi. */
export const Parts = ({ items }: { items: readonly string[] }) =>
  items.map((x, i) => (
    <Fragment key={x}>
      {i > 0 && ' · '}
      <span className="inline-block max-w-full truncate align-bottom">{x}</span>
    </Fragment>
  ));

function After({ status, now }: { status: LessonDto['status']; now: boolean }) {
  if (status === 'cancelled')
    return <span className="text-danger">{t.staffAttendance.cancelled}</span>;
  if (now) return <NowTag>{c.now}</NowTag>;
  return <ChevronRight className="-mr-1 size-5 text-text-muted/70 desk:hidden" aria-hidden />;
}

/** Jadval qatori: chiziq — guruh rangida; bekor qilingani ustidan chizilgan. */
export function CalendarRow(p: {
  lesson: LessonDto;
  color: IconTone | undefined;
  now: boolean;
  selected: boolean;
  onOpen: () => void;
}) {
  const l = p.lesson;
  const off = l.status === 'cancelled';
  return (
    <LessonRow
      start={l.startTime}
      end={l.endTime}
      title={l.group.name}
      subtitle={<Parts items={lessonWhere(l)} />}
      tone="idle"
      color={off ? undefined : p.color}
      off={off}
      after={<After status={l.status} now={p.now} />}
      selected={p.selected}
      onClick={p.onOpen}
    />
  );
}
