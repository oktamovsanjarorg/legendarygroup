import type { LessonDto } from '@lg/contracts';
import { formatPeriod, miniappMessages as t } from '@lg/i18n';
import { StatusChip } from '@lg/ui-tg';
import { ChevronLeft, ChevronRight, DoorOpen, UserRound } from 'lucide-react';

const c = t.staffCalendar;

/** Hafta sarlavhasi: `dekabr, 2026` yoki `noyabr – dekabr, 2026`. */
export function weekTitle(first: string, last: string): string {
  const a = first.slice(0, 7);
  const b = last.slice(0, 7);
  if (a === b) return formatPeriod(a);
  if (a.slice(0, 4) === b.slice(0, 4)) {
    return `${formatPeriod(a).split(',')[0]} – ${formatPeriod(b)}`;
  }
  return `${formatPeriod(a)} – ${formatPeriod(b)}`;
}

const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
};

/** Davomiylik: `1 soat 30 daq`, `45 daq`. */
export function lessonDuration(start: string, end: string): string {
  const total = minutesOf(end) - minutesOf(start);
  if (!(total > 0)) return '';
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? c.hours.replace('{n}', String(h)) : '', m ? c.minutes.replace('{n}', String(m)) : '']
    .filter(Boolean)
    .join(' ');
}

const NAV =
  // Koʻrinishi 36, bosiladigan joyi 44 px.
  'relative flex size-9 items-center justify-center rounded-full bg-bg text-link transition-colors active:bg-surface-alt after:absolute after:-inset-1';

/** Oy nomi, «Bugun» va hafta strelkalari — bitta ixcham qatorda. */
export function WeekHeader(p: {
  title: string;
  showToday: boolean;
  onToday: () => void;
  onWeek: (step: -1 | 1) => void;
}) {
  return (
    <div className="flex items-center gap-2 px-1">
      <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-text first-letter:uppercase">
        {p.title}
      </h2>
      {p.showToday && (
        <button
          type="button"
          onClick={p.onToday}
          className="relative h-9 rounded-full bg-primary/10 px-3 text-sm font-medium text-link active:bg-primary/20 after:absolute after:-inset-y-1 after:inset-x-0"
        >
          {c.today}
        </button>
      )}
      <button type="button" aria-label={c.prevWeek} className={NAV} onClick={() => p.onWeek(-1)}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" aria-label={c.nextWeek} className={NAV} onClick={() => p.onWeek(1)}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}

export const dayName = (ymd: string) => {
  const weekday = new Date(`${ymd}T12:00:00Z`).getUTCDay(); // 0 — yakshanba
  return c.weekdaysLong[(weekday + 6) % 7];
};
/** `15-dekabr`. */
export const dayLabel = (ymd: string) =>
  `${Number(ymd.slice(8))}-${formatPeriod(ymd.slice(0, 7)).split(',')[0]}`;

/** Tanlangan kun: `Seshanba, 15-dekabr` · `2 ta dars`. */
export function DayHeading(p: { date: string; today: string; count: number }) {
  return (
    <div className="flex items-baseline justify-between gap-2 px-1 pt-1">
      <h3 className="text-base font-semibold text-text">
        {p.date === p.today ? `${c.today}, ` : `${dayName(p.date)}, `}
        <span className="font-normal text-text-muted">{dayLabel(p.date)}</span>
      </h3>
      {p.count > 0 && (
        <span className="shrink-0 text-sm text-text-muted">
          {c.count.replace('{n}', String(p.count))}
        </span>
      )}
    </div>
  );
}

const ACCENT = { scheduled: 'bg-primary', done: 'bg-success', cancelled: 'bg-danger' } as const;
const TONE = { scheduled: 'muted', done: 'success', cancelled: 'danger' } as const;

const Meta = ({ icon, text }: { icon: typeof UserRound; text: string }) => {
  const Icon = icon;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="truncate">{text}</span>
    </span>
  );
};

const LessonTags = ({ lesson: l }: { lesson: LessonDto }) => {
  const kind = c.kinds[l.kind];
  if (!kind && !l.isSubstitute && l.status === 'scheduled') return null;
  return (
    <span className="mt-0.5 flex flex-wrap gap-1">
      {l.status !== 'scheduled' && (
        <StatusChip tone={TONE[l.status]}>{c.statuses[l.status]}</StatusChip>
      )}
      {kind && <StatusChip tone="info">{kind}</StatusChip>}
      {l.isSubstitute && <StatusChip tone="warning">{c.substitute}</StatusChip>}
    </span>
  );
};

/** Dars kartochkasi: holat rangi chap chiziqda, vaqt + davomiylik, ustoz va xona. */
export function LessonCard({ lesson: l, onOpen }: { lesson: LessonDto; onOpen: () => void }) {
  const off = l.status === 'cancelled';
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-stretch overflow-hidden rounded-2xl bg-bg text-left transition-colors active:bg-surface-alt"
      >
        <span aria-hidden className={`w-1 shrink-0 ${ACCENT[l.status]}`} />
        <span className="flex w-24 shrink-0 flex-col justify-center gap-0.5 py-3 pl-3 whitespace-nowrap tabular-nums">
          <span className="text-base font-semibold text-text">{l.startTime}</span>
          <span className="text-sm text-text-muted">{l.endTime}</span>
          <span className="text-xs text-text-muted">{lessonDuration(l.startTime, l.endTime)}</span>
        </span>
        <span className={`flex min-w-0 flex-1 flex-col gap-1 py-3 pr-2 ${off ? 'opacity-60' : ''}`}>
          <span
            className={`truncate text-base font-semibold text-text ${off ? 'line-through' : ''}`}
          >
            {l.group.name}
          </span>
          <span className="flex flex-col gap-0.5 text-sm text-text-muted">
            <Meta icon={UserRound} text={l.teacher?.name ?? t.staffGroups.noTeacher} />
            <Meta icon={DoorOpen} text={l.room?.name ?? c.noRoom} />
          </span>
          <LessonTags lesson={l} />
        </span>
        <ChevronRight className="mr-3 size-5 shrink-0 self-center text-text-muted" aria-hidden />
      </button>
    </li>
  );
}
