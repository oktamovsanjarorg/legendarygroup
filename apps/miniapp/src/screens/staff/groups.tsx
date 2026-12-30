import type { GroupListItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  type IconTone,
  ListItem,
  Pills,
  RowAction,
  SearchField,
  Section,
  ToneMark,
} from '@lg/ui-tg';
import { type GroupRowData, groupRows } from '../../data/group-list.js';
import { Parts } from './calendar-week.js';
import { NewButton, Screen } from './form-kit.js';
import { GroupsTable } from './groups-table.js';

const c = t.staffGroups;
export type GroupsFilter = keyof typeof c.filters;

export interface GroupsViewProps {
  items: readonly GroupListItem[];
  counts: Readonly<Record<string, number>>;
  /** Tugmalar yonidagi son (qidiruv bilan); boʻlmasa — sonsiz. */
  tabCounts?: Record<GroupsFilter, number>;
  /** Guruh ranglari — jadvaldagi bilan bir xil. */
  tones: ReadonlyMap<string, IconTone>;
  filter: GroupsFilter;
  query: string;
  canManage: boolean;
  /** Kompyuterda oʻngda ochiq turgan guruh. */
  openId?: string | undefined;
  onFilter: (f: GroupsFilter) => void;
  onQuery: (q: string) => void;
  /** `setup` — hali tayyor emas: «Sozlash» boʻlimi ochiladi. */
  onOpen: (id: string, setup: boolean) => void;
  onAdd: () => void;
  /** Kompyuterda roʻyxat butun enda — jadval. */
  table?: boolean;
}

function Row({ row, tone, p }: { row: GroupRowData; tone: IconTone; p: GroupsViewProps }) {
  const { group: g, todo } = row;
  const setup = todo && p.canManage;
  return (
    <ListItem
      before={<ToneMark text={row.mark} tone={tone} />}
      title={g.name}
      subtitle={
        todo ? (
          <span className="text-warning">{row.line.join(' · ')}</span>
        ) : (
          <Parts items={row.line} />
        )
      }
      after={setup ? <RowAction tone="soft">{c.setUp}</RowAction> : undefined}
      count={todo ? undefined : row.filled}
      selected={g.id === p.openId}
      onClick={() => p.onOpen(g.id, setup)}
    />
  );
}

function Rows(p: GroupsViewProps) {
  const { open, forming } = groupRows(p.items, p.counts);
  return (
    <>
      {open.length > 0 && (
        <Section>
          {open.map((r) => (
            <Row key={r.group.id} row={r} tone={p.tones.get(r.group.id) ?? 'blue'} p={p} />
          ))}
        </Section>
      )}
      {forming.length > 0 && (
        <Section title={c.forming}>
          {forming.map((r) => (
            <Row key={r.group.id} row={r} tone="slate" p={p} />
          ))}
        </Section>
      )}
    </>
  );
}

/** MS-12 Guruhlar (T-136, T-570): vaqti, ustozi va nechta oʻrin band; yigʻilayotgani — alohida. */
export function GroupsView(p: GroupsViewProps) {
  return p.table ? <GroupsTable {...p} /> : <GroupsList {...p} />;
}

function GroupsList(p: GroupsViewProps) {
  return (
    <Screen
      title={c.title}
      action={p.canManage && <NewButton label={c.add} text={c.addShort} onClick={p.onAdd} />}
    >
      <SearchField
        clearLabel={c.clear}
        value={p.query}
        onChange={p.onQuery}
        placeholder={c.search}
      />
      <Pills<GroupsFilter>
        label={c.filterLabel}
        value={p.filter}
        options={(['current', 'finished'] as const).map((value) => ({
          value,
          label: p.tabCounts ? `${c.filters[value]} ${p.tabCounts[value]}` : c.filters[value],
        }))}
        onChange={p.onFilter}
      />
      {p.items.length === 0 ? (
        <EmptyState
          title={c.empty}
          hint={
            p.query.trim()
              ? t.search.notFoundHint
              : p.canManage && p.filter === 'current'
                ? c.emptyHint
                : undefined
          }
        />
      ) : (
        <Rows {...p} />
      )}
    </Screen>
  );
}
