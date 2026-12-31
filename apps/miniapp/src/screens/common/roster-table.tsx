import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  type DeskColumn,
  EmptyState,
  markLabel,
  MarkDot,
  StatusChip,
  useClientSort,
} from '@lg/ui-tg';
import { Check } from 'lucide-react';
import type { MonthDay, StudentMonth } from '../../data/group-month.js';
import { attendanceTone } from '../../data/results-format.js';
import { dayLabel } from '../staff/calendar-week.js';

const g = t.deskPages.group;

export interface RosterTableRow {
  id: string;
  name: string;
  /** «Muzlatilgan», «Hali boshlamagan». */
  note?: string | undefined;
  month: StudentMonth | undefined;
  /** Oʻzi yoki ota-onasi botda; `undefined` — hali nomaʼlum. */
  bot: boolean | undefined;
  /** Faqat xodimda (ustozga qarz koʻrinmaydi). */
  debt?: bigint | undefined;
  lastGrade?: string | undefined;
}

/**
 * Tor jadvalda faqat oxirgi darslar koʻrinadi, kengaygan sari oldingilari ham (yonga surilmaydi).
 * `back` — oxiridan nechanchi.
 */
const tier = (back: number): string =>
  back < 3
    ? 'flex'
    : back < 6
      ? 'hidden @min-[660px]:flex'
      : back < 10
        ? 'hidden @min-[780px]:flex'
        : back < 14
          ? 'hidden @min-[920px]:flex'
          : back < 20
            ? 'hidden @min-[1100px]:flex'
            : 'hidden @min-[1340px]:flex';

const cellBox = (i: number, n: number) => `w-6 shrink-0 justify-center ${tier(n - 1 - i)}`;

export function DayHead({ days, today }: { days: readonly MonthDay[]; today: string }) {
  return (
    <span className="flex">
      {days.map((d, i) => (
        <span
          key={d.id}
          className={`tabular-nums ${cellBox(i, days.length)} ${d.date === today ? 'font-bold text-link' : ''}`}
        >
          {Number(d.date.slice(8))}
        </span>
      ))}
    </span>
  );
}

export function Marks({ days, month }: { days: readonly MonthDay[]; month: StudentMonth }) {
  return (
    <span className="flex">
      {days.map((d, i) => {
        const kind = month.marks[i] ?? 'none';
        return (
          <span key={d.id} className={cellBox(i, days.length)}>
            <MarkDot kind={kind} size="xs" label={`${dayLabel(d.date)}: ${markLabel(kind)}`} />
          </span>
        );
      })}
    </span>
  );
}

const Who = ({ x }: { x: RosterTableRow }) => (
  <span className="flex min-w-0 items-center gap-3">
    <Avatar name={x.name} size="sm" />
    <span className="flex min-w-32 flex-col items-start">
      {/* Ism faqat boʻsh joydan boʻlinadi. */}
      <span className="text-base leading-snug font-semibold [overflow-wrap:anywhere]">
        {x.name}
      </span>
      {x.note && (
        <StatusChip tone="muted" size="sm">
          {x.note}
        </StatusChip>
      )}
    </span>
  </span>
);

const RATE = {
  success: 'text-text',
  default: 'text-text',
  warning: 'text-warning',
  danger: 'text-danger',
};
const Rate = ({ v }: { v: number | null | undefined }) =>
  v === null || v === undefined ? (
    <span className="text-text-muted">—</span>
  ) : (
    <b className={`tabular-nums ${RATE[attendanceTone(v)]}`}>{v}%</b>
  );

function Bot({ on }: { on: boolean | undefined }) {
  if (on === undefined) return <span className="text-text-muted">—</span>;
  return on ? (
    <span title={g.botOn} className="inline-flex text-success">
      <Check className="size-5" aria-hidden />
      <span className="sr-only">{g.botOn}</span>
    </span>
  ) : (
    <span className="text-warning">{g.botOff}</span>
  );
}

const Debt = ({ v }: { v: bigint | undefined }) =>
  v !== undefined && v > 0n ? (
    <b className="text-base text-danger tabular-nums">{formatMoney(v, { withCurrency: false })}</b>
  ) : (
    <span className="text-text-muted">—</span>
  );

interface Options {
  days: readonly MonthDay[];
  today: string;
  debt: boolean;
  grade: boolean;
}

function columns(p: Options): DeskColumn<RosterTableRow>[] {
  const all: (DeskColumn<RosterTableRow> | false)[] = [
    {
      key: 'name',
      head: t.deskTables.student,
      sort: 'asc',
      cell: (x) => <Who x={x} />,
    },
    p.days.length > 0 && {
      key: 'days',
      head: '',
      headNode: <DayHead days={p.days} today={p.today} />,
      cell: (x) => (x.month ? <Marks days={p.days} month={x.month} /> : null),
    },
    {
      key: 'rate',
      head: g.attendance,
      sort: 'asc',
      align: 'right',
      cell: (x) => <Rate v={x.month?.rate} />,
    },
    {
      key: 'bot',
      head: g.bot,
      align: 'center',
      from: 'md',
      cell: (x) => <Bot on={x.bot} />,
      below: (x) => (x.bot === false ? <span className="text-warning">{g.botNone}</span> : null),
    },
    p.grade && {
      key: 'grade',
      head: g.lastGrade,
      align: 'center',
      from: 'md',
      cell: (x) => x.lastGrade ?? <span className="text-text-muted">—</span>,
    },
    p.debt && {
      key: 'debt',
      head: t.deskTables.debtSum,
      sort: 'desc',
      align: 'right',
      cell: (x) => <Debt v={x.debt} />,
    },
  ];
  return all.filter((c): c is DeskColumn<RosterTableRow> => c !== false);
}

const valueOf = (x: RosterTableRow, key: string) =>
  key === 'rate' ? x.month?.rate : key === 'debt' ? (x.debt ?? 0n) : x.name;

/** Guruh oʻquvchilari bitta jadvalda: shu oy davomati kunma-kun. */
export function RosterTable(
  p: Options & {
    rows: readonly RosterTableRow[];
    onStudent: (id: string) => void;
    emptyText: string;
  },
) {
  const table = useClientSort(p.rows, valueOf, { key: 'name', dir: 'asc' });
  return (
    <DataTable
      label={g.roster}
      columns={columns(p)}
      rows={table.rows}
      rowKey={(x) => x.id}
      sort={table.sort}
      onSort={table.onSort}
      onOpen={(x) => p.onStudent(x.id)}
      empty={<EmptyState title={p.emptyText} />}
    />
  );
}
