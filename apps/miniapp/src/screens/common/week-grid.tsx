import { miniappMessages as t } from '@lg/i18n';
import { type IconTone, TONE_COLORS } from '@lg/ui-tg';
import { dayName } from '../staff/calendar-week.js';

const w = t.deskPages.week;

export interface GridLesson {
  id: string;
  date: string;
  start: string;
  end: string;
  title: string;
  /** Ustoz, xona, tur. */
  lines: readonly string[];
  tone: IconTone | undefined;
  /** Bekor qilingan. */
  off: boolean;
  now: boolean;
}

export interface WeekGridProps {
  /** Dushanbadan yakshanbagacha, `YYYY-MM-DD`. */
  days: readonly string[];
  today: string;
  lessons: readonly GridLesson[];
  /** Yoʻq boʻlsa — dars kartasi bosilmaydi (oʻquvchi, ota-ona). */
  onOpen?: ((id: string) => void) | undefined;
}

const slot = (l: GridLesson) => `${l.start}–${l.end}`;

const openProps = (l: GridLesson, onOpen: (id: string) => void) => ({
  type: 'button' as const,
  onClick: () => onOpen(l.id),
  'aria-label': `${l.start} · ${l.title}${l.off ? `, ${t.staffAttendance.cancelled}` : ''}`,
});

function Card({ l, onOpen }: { l: GridLesson; onOpen: WeekGridProps['onOpen'] }) {
  const color = l.off || !l.tone ? undefined : TONE_COLORS[l.tone];
  const Box = onOpen ? 'button' : 'div';
  return (
    <Box
      {...(onOpen && openProps(l, onOpen))}
      style={color ? { borderLeftColor: color, backgroundColor: `${color}1c` } : undefined}
      className={`flex w-full min-w-0 flex-col items-start gap-0.5 rounded-xl border-l-[3px] px-1 py-1.5 text-left ${onOpen ? 'hover:brightness-95' : ''} @min-[860px]:border-l-4 @min-[860px]:px-2.5 ${color ? '' : 'border-l-border bg-surface'} ${l.now ? 'ring-2 ring-primary' : ''}`}
    >
      <span
        className={`text-xs leading-snug font-semibold break-words @min-[860px]:text-[15px] ${l.off ? 'text-text-muted line-through' : 'text-text'}`}
      >
        {l.title}
      </span>
      {l.lines.map((x) => (
        <span
          key={x}
          className="max-w-full text-xs leading-snug break-words text-text-muted @min-[860px]:text-sm"
        >
          {x}
        </span>
      ))}
      {l.off && <span className="text-xs text-danger">{t.staffAttendance.cancelled}</span>}
      {l.now && <span className="text-xs font-semibold text-link">{t.staffCalendar.now}</span>}
    </Box>
  );
}

/** Tor joyda darssiz kun ingichka ustun boʻladi — qolganlarida soʻzlar sigʻadi. */
const THIN = 'w-10 @min-[860px]:w-auto';

function Head({
  days,
  today,
  busy,
}: Pick<WeekGridProps, 'days' | 'today'> & { busy: Set<string> }) {
  return (
    <thead>
      <tr className="border-b border-border bg-surface/60">
        <th scope="col" className="w-[46px] @min-[860px]:w-20">
          <span className="sr-only">{w.time}</span>
        </th>
        {days.map((d, i) => (
          <th
            key={d}
            scope="col"
            aria-current={d === today ? 'date' : undefined}
            className={`border-l border-border/70 py-2 font-medium ${busy.has(d) ? '' : THIN} ${d === today ? 'bg-primary/10 text-link' : 'text-text-muted'}`}
          >
            <span className="block text-sm">
              <span className="@min-[860px]:hidden">{t.schedule.weekdays[i]}</span>
              <span className="hidden @min-[860px]:inline">{dayName(d)}</span>
            </span>
            <span
              className={`mx-auto mt-0.5 grid size-8 place-items-center rounded-full text-base font-bold tabular-nums ${d === today ? 'bg-primary text-primary-text' : 'text-text'}`}
            >
              {Number(d.slice(8))}
            </span>
          </th>
        ))}
      </tr>
    </thead>
  );
}

/**
 * Kompyuterdagi haftalik jadval: qatorlar — dars vaqtlari, ustunlar — kunlar. Bir vaqtda bir necha
 * dars boʻlsa, katakda ustma-ust turadi.
 */
export function WeekGrid(p: WeekGridProps) {
  const slots = [...new Set(p.lessons.map(slot))].sort();
  return (
    <div className="@container overflow-hidden rounded-[18px] border border-border bg-bg">
      <table aria-label={t.staffCalendar.title} className="w-full table-fixed border-collapse">
        <Head days={p.days} today={p.today} busy={new Set(p.lessons.map((l) => l.date))} />
        <tbody>
          {slots.map((s) => (
            <tr key={s} className="border-border/70 not-last:border-b">
              <th scope="row" className="py-2 align-top font-medium tabular-nums">
                <span className="block text-[15px] font-semibold text-text">{s.split('–')[0]}</span>
                <span className="block text-[13px] text-text-muted">{s.split('–')[1]}</span>
              </th>
              {p.days.map((d) => (
                <td
                  key={d}
                  className={`border-l border-border/70 p-0.5 align-top @min-[860px]:p-1.5 ${d === p.today ? 'bg-primary/5' : ''}`}
                >
                  <div className="flex flex-col gap-1">
                    {p.lessons
                      .filter((l) => l.date === d && slot(l) === s)
                      .map((l) => (
                        <Card key={l.id} l={l} onOpen={p.onOpen} />
                      ))}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {slots.length === 0 && <p className="px-4 py-8 text-center text-text-muted">{w.none}</p>}
    </div>
  );
}
