import type { TeacherPayrollSummary } from '@lg/contracts';
import { capitalize, formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  DeskAction,
  DeskButton,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskStats,
  EmptyState,
  HeroCard,
  MonthSwitch,
  StatTile,
  useClientSort,
} from '@lg/ui-tg';
import { CalendarClock, Check, FileText, HandCoins, RefreshCw, Star } from 'lucide-react';
import { dayText } from '../../data/day-text.js';
import { shiftPeriod } from '../../data/staff-finance.js';
import { monthLabel } from './month-head.js';
import { generatedText, mainAction, type PayrollViewProps, type RunAction } from './payroll.js';

const c = t.staffPayroll;
const d = t.deskPages.payroll;
const money = (v: string | bigint) => formatMoney(BigInt(v), { withCurrency: false });

const Sum = ({ v, tone = '' }: { v: string; tone?: string }) =>
  v === '0' ? (
    <span className="text-text-muted">—</span>
  ) : (
    <span className={`tabular-nums ${tone}`}>{money(v)}</span>
  );

const COLUMNS: DeskColumn<TeacherPayrollSummary>[] = [
  {
    key: 'name',
    head: d.teacher,
    sort: 'asc',
    cell: (s) => (
      <span className="flex min-w-0 items-center gap-3">
        <Avatar name={s.teacherName} size="sm" />
        <span className="text-base leading-snug font-semibold">{s.teacherName}</span>
      </span>
    ),
  },
  {
    key: 'earned',
    head: d.earned,
    sort: 'desc',
    align: 'right',
    from: 'sm',
    cell: (s) => <Sum v={s.earned} />,
    below: (s) => `${d.earned}: ${money(s.earned)}`,
  },
  {
    key: 'extras',
    head: d.extras,
    sort: 'desc',
    align: 'right',
    from: 'md',
    cell: (s) => (
      <Sum v={s.extras} tone={s.extras.startsWith('-') ? 'text-danger' : 'text-success'} />
    ),
    below: (s) => (s.extras === '0' ? null : `${d.extras}: ${money(s.extras)}`),
  },
  {
    key: 'given',
    head: d.given,
    sort: 'desc',
    align: 'right',
    from: 'md',
    cell: (s) => <Sum v={s.balance.given} />,
    below: (s) => (s.balance.given === '0' ? null : `${d.given}: ${money(s.balance.given)}`),
  },
  {
    key: 'left',
    head: d.left,
    sort: 'desc',
    align: 'right',
    cell: (s) => <b className="text-base tabular-nums">{money(s.balance.left)}</b>,
  },
];

const valueOf = (s: TeacherPayrollSummary, key: string) =>
  key === 'earned'
    ? BigInt(s.earned)
    : key === 'extras'
      ? BigInt(s.extras)
      : key === 'given'
        ? BigInt(s.balance.given)
        : key === 'left'
          ? BigInt(s.balance.left)
          : s.teacherName;

function totals(list: readonly TeacherPayrollSummary[]) {
  const sum = (of: (s: TeacherPayrollSummary) => string) =>
    money(list.reduce((n, s) => n + BigInt(of(s)), 0n));
  return {
    name: t.deskPages.total,
    earned: sum((s) => s.earned),
    extras: list.every((s) => s.extras === '0') ? '—' : sum((s) => s.extras),
    given: sum((s) => s.balance.given),
    left: sum((s) => s.balance.left),
  };
}

const ACTIONS: Record<RunAction, string> = {
  generate: c.generate,
  approve: c.approve,
  pay: c.pay,
};

function Header({ p, onAsk }: { p: PayrollViewProps; onAsk: (a: 'approve' | 'pay') => void }) {
  const { run, phase } = p;
  const action = mainAction(phase, p.canApprove);
  const sub = [
    phase !== 'none' && capitalize(c.phases[phase]),
    run?.generatedAt && generatedText(run.generatedAt, p.today),
    phase === 'stale' && c.stale,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <DeskHeader title={c.title} sub={sub || undefined}>
      <MonthSwitch
        label={monthLabel(p.period, p.today.slice(0, 7))}
        prevLabel={t.staffKit.prevMonth}
        nextLabel={t.staffKit.nextMonth}
        nextDisabled={p.period >= p.today.slice(0, 7)}
        onStep={p.onStep}
      />
      {run?.status === 'draft' && (
        <DeskButton soft icon={RefreshCw} onClick={() => !p.busy && p.onAction('generate')}>
          {c.regenerate}
        </DeskButton>
      )}
      {action && (
        <DeskButton
          onClick={() => {
            if (p.busy) return;
            if (action === 'generate') p.onAction(action);
            else onAsk(action);
          }}
        >
          {ACTIONS[action]}
        </DeskButton>
      )}
    </DeskHeader>
  );
}

function Stats({ p }: { p: PayrollViewProps }) {
  const { run, phase } = p;
  if (!run || run.teachers.length === 0) return null;
  const { left, given } = run.balance;
  return (
    <DeskStats>
      <HeroCard
        cells={[
          { key: 'left', value: money(left), label: c.toGive },
          { key: 'n', value: String(run.teachers.length), label: c.teachers },
        ]}
      />
      <StatTile icon={Check} tone="green" value={money(given)} label={d.givenStat} />
      {phase === 'open' && (
        <StatTile
          icon={CalendarClock}
          tone="amber"
          value={dayText(`${shiftPeriod(p.period, 1)}-01`, p.today)}
          label={d.approveFrom}
          text
        />
      )}
    </DeskStats>
  );
}

/** MS-28 kompyuterda: darslari, bonusi, berilgani va qolgani yonma-yon; pastda jami. */
export function PayrollDeskView(p: PayrollViewProps & { onAsk: (a: 'approve' | 'pay') => void }) {
  const list = p.run?.teachers ?? [];
  const table = useClientSort(list, valueOf, { key: 'left', dir: 'desc' });
  return (
    <DeskPage>
      <Header p={p} onAsk={p.onAsk} />
      <Stats p={p} />
      <DeskFilters>
        <DeskAction icon={HandCoins} tone="green" label={c.advancesMenu} onClick={p.onAdvances} />
        {p.run?.status === 'draft' && (
          <DeskAction icon={Star} tone="amber" label={d.bonus} onClick={p.onAdjust} />
        )}
        <DeskAction icon={FileText} tone="blue" label={d.contracts} onClick={p.onContracts} />
      </DeskFilters>
      <DataTable
        label={c.title}
        columns={COLUMNS}
        rows={table.rows}
        rowKey={(s) => s.teacherId}
        sort={table.sort}
        onSort={table.onSort}
        onOpen={(s) => p.onTeacher(s.teacherId)}
        foot={totals(list)}
        empty={<EmptyState title={p.run ? c.empty : c.notYet} />}
      />
    </DeskPage>
  );
}
