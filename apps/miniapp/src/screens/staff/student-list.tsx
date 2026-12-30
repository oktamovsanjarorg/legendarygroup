import { miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  ListItem,
  RowButton,
  SearchField,
  Section,
  Skeleton,
  type SortState,
  useWide,
} from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import {
  type Debts,
  type FanOption,
  isNumberSearch,
  pickArchive,
  ROSTER_MARKS,
  type RosterFilters,
  type RosterStudent,
  type RosterView,
} from '../../data/student-roster.js';
import { NewButton } from './form-kit.js';
import {
  FilterButton,
  FilterSheet,
  GroupPills,
  GroupSelect,
  MarkPills,
} from './student-filters.js';
import { sortStudents, StudentsTable } from './students-table.js';
import { type RowContext, StudentRow } from './student-row.js';

const c = t.students;

export interface StudentListViewProps {
  filters: RosterFilters;
  /** Filtrlangan roʻyxat va sonlar; `undefined` — birinchi marta yuklanmoqda. */
  view: RosterView | undefined;
  /** Yuklanmadi yoki internet yoʻq — roʻyxat oʻrnida. */
  failed?: ReactNode;
  fans: readonly FanOption[];
  /** `denied` — qarzni koʻrish ruxsati yoʻq. */
  debts: Debts | 'loading' | 'failed' | 'denied';
  onDebts: () => void;
  absent: ReadonlyMap<string, number> | undefined;
  counts: { active: number; archived: number } | undefined;
  /** Qidiruvga mos, lekin narigi roʻyxatda (arxiv yoki oʻqiyotganlar) turganlar soni. */
  elsewhere: number;
  /** Boshqa tartib yoki arxiv kelmoqda — eski roʻyxat xira (T-187). */
  refreshing: boolean;
  currentId?: string | undefined;
  onFilters: (f: RosterFilters) => void;
  onOpen: (s: RosterStudent) => void;
  onNew?: (() => void) | undefined;
  onInvite?: ((s: RosterStudent) => void) | undefined;
  /** Kompyuterda roʻyxat butun enda — jadval. */
  table?: boolean;
}

const Header = (p: { title: string; onNew: (() => void) | undefined }) => (
  <header className="flex min-h-11 items-center justify-between gap-3 pl-1">
    <h1 className="min-w-0 text-2xl font-bold text-text">{p.title}</h1>
    {p.onNew && <NewButton label={c.addLabel} text={c.add} onClick={p.onNew} />}
  </header>
);

export const Loading = () => (
  <Section>
    <li role="status" aria-label={t.states.loading} className="flex flex-col gap-3 p-3.5">
      {[1, 2, 3, 4, 5, 6].map((i) => (
        <Skeleton key={i} className="h-11 w-full bg-surface" />
      ))}
    </li>
  </Section>
);

/** «Fan boʻyicha»: ketma-ket bir xil fan — bitta boʻlim (server shu tartibda beradi). */
function sections(items: readonly RosterStudent[], byCourse: boolean) {
  if (!byCourse) return [{ title: undefined, items }];
  const out: { title: string; items: RosterStudent[] }[] = [];
  for (const s of items) {
    const title = s.course ?? c.noCourse;
    const last = out.at(-1);
    if (last?.title === title) last.items.push(s);
    else out.push({ title, items: [s] });
  }
  return out;
}

function Rows(p: StudentListViewProps & { view: RosterView }) {
  const { filters: f, debts } = p;
  const amounts = typeof debts === 'string' ? undefined : debts;
  const q = f.q.trim();
  const ctx: RowContext = {
    shorts: p.view.shorts,
    number: isNumberSearch(q) ? q.replace(/\D/g, '') : null,
    withCode: f.sort === 'code',
    inviting: f.marks.includes('noParent'),
    settled: debts !== 'loading',
  };
  return sections(p.view.shown, f.sort === 'course').map((sec) => (
    <Section key={sec.title ?? ''} {...(sec.title ? { title: sec.title } : {})}>
      {sec.items.map((s) => (
        <StudentRow
          key={s.id}
          row={{ s, debt: amounts?.get(s.id), absent: p.absent?.get(s.id) ?? 0 }}
          ctx={ctx}
          current={s.id === p.currentId}
          onOpen={() => p.onOpen(s)}
          onInvite={p.onInvite && (() => p.onInvite?.(s))}
        />
      ))}
    </Section>
  ));
}

/** Boʻsh roʻyxat: qidiruvda imlo haqida, filtrda — boshqasini tanlash haqida. */
export function Empty({ searching }: { searching: boolean }) {
  return searching ? (
    <EmptyState title={t.search.notFound} hint={t.search.notFoundHint} />
  ) : (
    <EmptyState title={c.empty} hint={c.emptyHint} />
  );
}

function List(p: StudentListViewProps) {
  if (p.failed) return p.failed;
  if (!p.view) return <Loading />;
  const f = p.filters;
  const elsewhere = f.archived ? c.activeFound : c.archiveFound;
  return (
    <>
      {p.refreshing && (
        <p role="status" className="px-1 text-sm text-text-muted">
          {c.refreshing}
        </p>
      )}
      <div
        aria-busy={p.refreshing || undefined}
        className={`flex flex-col gap-3.5 transition-opacity ${p.refreshing ? 'opacity-50' : ''}`}
      >
        {p.elsewhere > 0 && p.view.shown.length === 0 ? null : p.view.shown.length === 0 ? (
          <Empty searching={f.q.trim() !== ''} />
        ) : (
          <Rows {...p} view={p.view} />
        )}
      </div>
      {p.elsewhere > 0 && (
        <Section>
          <ListItem
            title={elsewhere.replace('{n}', String(p.elsewhere))}
            chevron
            onClick={() => p.onFilters(pickArchive(f, !f.archived))}
          />
        </Section>
      )}
    </>
  );
}

const EMPTY_VIEW: RosterView = {
  shown: [],
  groups: [],
  total: 0,
  marks: { debt: 0, noParent: 0, noGroup: 0 },
  shorts: new Map(),
};

/** Jadvalda tanlangan ustun tartibi; filtr oynasida tartib almashsa — bekor boʻladi. */
function useColumnSort(p: StudentListViewProps) {
  const base = p.filters.sort;
  const [own, setOwn] = useState<{ sort: SortState; base: string } | null>(null);
  const sort = own?.base === base ? own.sort : null;
  const view = p.view && sort ? { ...p.view, shown: sortStudents(p.view, sort, p) } : p.view;
  return { sort, setSort: (s: SortState) => setOwn({ sort: s, base }), view };
}

function DebtsFailed({ onRetry }: { onRetry: StudentListViewProps['onDebts'] }) {
  return (
    <Section>
      <ListItem
        title={c.debtsFailed}
        after={
          <RowButton tone="soft" onClick={onRetry}>
            {t.states.retry}
          </RowButton>
        }
      />
    </Section>
  );
}

/** MS-04 Oʻquvchilar (T-566): qidiruv, bir bosishda guruh va eʼtibor kerak boʻlganlar. */
export function StudentListView(p: StudentListViewProps) {
  const { filters: f } = p;
  const wide = useWide();
  // Ustun tartibi jadvaldan yuqorida turadi: karta yonida ochilganda ham oʻsha tartib qoladi.
  const { sort, setSort, view } = useColumnSort(p);
  const [open, setOpen] = useState(false);
  const canDebt = p.debts !== 'denied';
  const bar = {
    filters: f,
    view: p.view ?? EMPTY_VIEW,
    marks: ROSTER_MARKS.filter((m) => (m === 'debt' ? canDebt : !f.archived)),
    debtsReady: typeof p.debts !== 'string',
    onFilters: p.onFilters,
  };
  const sheet = open && (
    <FilterSheet {...bar} fans={p.fans} counts={p.counts} onClose={() => setOpen(false)} />
  );
  if (p.table)
    return (
      <>
        <StudentsTable
          {...p}
          view={view}
          bar={bar}
          sort={sort}
          onSort={setSort}
          onFilter={() => setOpen(true)}
        />
        {sheet}
      </>
    );
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-3">
      <Header title={f.archived ? c.archiveTitle : c.title} onNew={p.onNew} />
      <SearchField
        value={f.q}
        placeholder={t.search.placeholder}
        clearLabel={c.clear}
        onChange={(q) => p.onFilters({ ...f, q })}
        action={<FilterButton filters={f} onOpen={() => setOpen(true)} />}
      />
      {p.view && (
        <>
          {/* Kompyuterda (tor panelda ham) guruh — bitta tanlov: chiplar kesilib qolmaydi. */}
          {wide ? <GroupSelect {...bar} /> : <GroupPills {...bar} />}
          <MarkPills {...bar} />
        </>
      )}
      {p.debts === 'failed' && <DebtsFailed onRetry={p.onDebts} />}
      <List {...p} view={view} />
      {sheet}
    </main>
  );
}
