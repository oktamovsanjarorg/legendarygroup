import { compareUz, formatPhone, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  DataTable,
  DeskButton,
  DeskChip,
  type DeskColumn,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskSearch,
  ListItem,
  RowButton,
  SearchField,
  Section,
  type SortState,
  StatusChip,
} from '@lg/ui-tg';
import { Check, Plus, SlidersHorizontal } from 'lucide-react';
import { Fragment } from 'react';
import {
  pickArchive,
  type RosterStudent,
  type RosterView,
  toggleMark,
} from '../../data/student-roster.js';
import { plain } from './debtor-row.js';
import { type FilterProps, GroupSelect, visibleMarks } from './student-filters.js';
import { Empty, Loading, type StudentListViewProps } from './student-list.js';
import { MANY_ABSENT } from './student-tags.js';

const c = t.students;
const d = t.deskTables;
const s = d.students;
const fill = (tpl: string, n: number) => tpl.replace('{n}', String(n));
const TONES = { debt: 'danger', noParent: 'warning', noGroup: 'muted' } as const;

type Props = StudentListViewProps & {
  bar: FilterProps;
  sort: SortState | null;
  onSort: (s: SortState) => void;
  onFilter: () => void;
};

const debtsMap = (p: StudentListViewProps) => (typeof p.debts === 'string' ? undefined : p.debts);

const groupText = (x: RosterStudent) => x.groups.map((g) => g.name).join(', ');

type Value = (x: RosterStudent, p: StudentListViewProps) => string | bigint | number;
const SORT_VALUE: Record<string, Value> = {
  name: (x) => x.name,
  group: groupText,
  absent: (x, p) => p.absent?.get(x.id) ?? 0,
  debt: (x, p) => debtsMap(p)?.get(x.id)?.amount ?? 0n,
};

/** Roʻyxat toʻliq yuklangan — tartib shu yerda; teng boʻlsa oldingi (server) tartibi qoladi. */
export function sortStudents(
  view: RosterView,
  sort: SortState,
  p: StudentListViewProps,
): RosterStudent[] {
  const of = SORT_VALUE[sort.key];
  if (!of) return view.shown;
  const sign = sort.dir === 'asc' ? 1 : -1;
  return [...view.shown].sort((a, b) => {
    const [x, y] = [of(a, p), of(b, p)];
    if (typeof x === 'string') return sign * compareUz(x, String(y));
    return sign * Number(BigInt(x) - BigInt(y as bigint | number));
  });
}

function Who({ x, coded }: { x: RosterStudent; coded: boolean }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <Avatar name={x.name} size="sm" />
      <span className="flex min-w-0 flex-col items-start">
        <span className="text-base leading-snug font-semibold">{x.name}</span>
        {coded && <span className="text-sm text-text-muted">{x.code}</span>}
        {x.frozen && (
          <StatusChip tone="muted" size="sm">
            {c.frozen}
          </StatusChip>
        )}
      </span>
    </span>
  );
}

/** Guruh nomi oʻrtasidan boʻlinmaydi — bir nechta guruh boʻlsa vergulda oʻtadi. */
function Groups({ x }: { x: RosterStudent }) {
  if (x.groups.length === 0) return <span className="text-text-muted">{c.noGroup}</span>;
  return x.groups.map((g, i) => (
    <Fragment key={g.id}>
      {i > 0 && ', '}
      <span className="inline-block @min-[860px]:whitespace-nowrap">{g.name}</span>
    </Fragment>
  ));
}

function Absent({ n }: { n: number }) {
  if (n === 0) return <span className="text-text-muted">—</span>;
  return (
    <StatusChip tone={n >= MANY_ABSENT ? 'warning' : 'muted'}>{fill(s.lessons, n)}</StatusChip>
  );
}

/** Ota-onasi botda bormi; yoʻq boʻlsa — shu yerdan ulanadi. */
function Bot({ x, p }: { x: RosterStudent; p: Props }) {
  if (x.parentOnBot)
    return (
      <span title={s.parentOn} className="inline-flex items-center gap-1.5 text-success">
        <Check className="size-4 shrink-0" aria-hidden />
        <span className="@max-[1100px]:sr-only">{s.parentOn}</span>
      </span>
    );
  if (p.onInvite && !x.archived)
    return (
      <RowButton
        tone="soft"
        label={c.inviteLabel.replace('{name}', x.name)}
        onClick={() => p.onInvite?.(x)}
      >
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Plus className="size-4" aria-hidden />
          <span className="@max-[1100px]:sr-only">{s.link}</span>
        </span>
      </RowButton>
    );
  return <span className="text-text-muted">{x.onBot ? s.selfOn : '—'}</span>;
}

function Debt({ x, p }: { x: RosterStudent; p: Props }) {
  const debt = debtsMap(p)?.get(x.id);
  if (!debt) return <span className="text-text-muted">—</span>;
  return <b className="text-base text-danger tabular-nums">{plain(debt.amount)}</b>;
}

function columns(p: Props): DeskColumn<RosterStudent>[] {
  const phone = (x: RosterStudent) =>
    x.phones[0] ? (
      <span className="whitespace-nowrap tabular-nums">{formatPhone(x.phones[0])}</span>
    ) : null;
  const coded = p.filters.sort === 'code' || /\d/.test(p.filters.q) || p.filters.archived;
  const list: (DeskColumn<RosterStudent> | null)[] = [
    { key: 'name', head: d.student, sort: 'asc', cell: (x) => <Who x={x} coded={coded} /> },
    {
      key: 'group',
      head: d.group,
      sort: 'asc',
      from: 'sm',
      wrap: true,
      cell: (x) => <Groups x={x} />,
      below: (x) => groupText(x) || c.noGroup,
    },
    { key: 'phone', head: s.phone, from: 'md', cell: (x) => phone(x) ?? '—', below: phone },
    p.filters.archived
      ? null
      : {
          key: 'absent',
          head: s.absent,
          sort: 'desc',
          align: 'center',
          from: 'lg',
          cell: (x) => <Absent n={p.absent?.get(x.id) ?? 0} />,
          below: (x) => {
            const n = p.absent?.get(x.id) ?? 0;
            return n > 0 ? `${s.absent}: ${fill(s.lessons, n)}` : null;
          },
        },
    { key: 'bot', head: s.bot, action: true, cell: (x) => <Bot x={x} p={p} /> },
    p.debts === 'denied'
      ? null
      : {
          key: 'debt',
          head: d.debtSum,
          sort: 'desc',
          align: 'right',
          cell: (x) => <Debt x={x} p={p} />,
        },
  ];
  return list.filter((x): x is DeskColumn<RosterStudent> => x !== null);
}

function Filters(p: Props) {
  const { filters: f, view } = p;
  return (
    <DeskFilters>
      <DeskSearch>
        <SearchField
          value={f.q}
          placeholder={t.search.placeholder}
          clearLabel={c.clear}
          onChange={(q) => p.onFilters({ ...f, q })}
        />
      </DeskSearch>
      {view && <GroupSelect {...p.bar} />}
      <DeskButton soft icon={SlidersHorizontal} onClick={p.onFilter}>
        {d.filter}
      </DeskButton>
      {view &&
        visibleMarks(p.bar).map((m) => (
          <DeskChip
            key={m}
            tone={TONES[m]}
            on={f.marks.includes(m)}
            onClick={() => p.onFilters(toggleMark(f, m))}
          >
            {m === 'debt' && !p.bar.debtsReady ? c.marks[m] : `${c.marks[m]} ${view.marks[m]}`}
          </DeskChip>
        ))}
    </DeskFilters>
  );
}

/** Sukut tartibi filtr oynasidan keladi (ism yoki qarz) — ustunda ham shu belgilanadi. */
const fromSheet = (sort: string): SortState | null =>
  sort === 'name'
    ? { key: 'name', dir: 'asc' }
    : sort === 'debt'
      ? { key: 'debt', dir: 'desc' }
      : null;

function Table(p: Props & { view: RosterView }) {
  return (
    <DataTable
      label={c.title}
      columns={columns(p)}
      rows={p.view.shown}
      rowKey={(x) => x.id}
      sort={p.sort ?? fromSheet(p.filters.sort)}
      onSort={p.onSort}
      onOpen={p.onOpen}
      selectedKey={p.currentId}
      empty={p.elsewhere > 0 ? null : <Empty searching={p.filters.q.trim() !== ''} />}
    />
  );
}

/** MS-04 kompyuterda: hamma oʻquvchi butun enli jadvalda. */
export function StudentsTable(p: Props) {
  const { filters: f, view } = p;
  return (
    <DeskPage>
      <DeskHeader
        title={f.archived ? c.archiveTitle : c.title}
        sub={
          view &&
          s.sub.replace('{n}', String(view.total)).replace('{g}', String(view.groups.length))
        }
      >
        {p.onNew && (
          <DeskButton icon={Plus} onClick={p.onNew}>
            {s.add}
          </DeskButton>
        )}
      </DeskHeader>
      <Filters {...p} />
      {p.debts === 'failed' && (
        <Section>
          <ListItem
            title={c.debtsFailed}
            after={
              <RowButton tone="soft" onClick={p.onDebts}>
                {t.states.retry}
              </RowButton>
            }
          />
        </Section>
      )}
      {p.refreshing && (
        <p role="status" className="px-1 text-sm text-text-muted">
          {c.refreshing}
        </p>
      )}
      {p.failed ?? (view ? <Table {...p} view={view} /> : <Loading />)}
      {!p.failed && p.elsewhere > 0 && (
        <Section>
          <ListItem
            title={(f.archived ? c.activeFound : c.archiveFound).replace(
              '{n}',
              String(p.elsewhere),
            )}
            chevron
            onClick={() => p.onFilters(pickArchive(f, !f.archived))}
          />
        </Section>
      )}
    </DeskPage>
  );
}
