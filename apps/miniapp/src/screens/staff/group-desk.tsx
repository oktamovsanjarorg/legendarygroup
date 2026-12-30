import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import {
  DeskAction,
  DeskChip,
  DeskFilters,
  DeskHeader,
  DeskPage,
  DeskStats,
  RingTile,
  Segmented,
  Skeleton,
} from '@lg/ui-tg';
import { CalendarDays, FileText, Megaphone } from 'lucide-react';
import { useState } from 'react';
import type { GroupMonth } from '../../data/group-month.js';
import { GROUP_TABS, type GroupTab } from '../../data/group-tabs.js';
import { pctText } from '../../data/results-format.js';
import { MarkLegend } from '../common/roster-note.js';
import { RosterTable, type RosterTableRow } from '../common/roster-table.js';
import { Parts } from './calendar-week.js';
import { offBot, PICK_ROSTER, type RosterFilter } from './group-roster.js';
import { GroupSetup } from './group-setup.js';
import { type GroupViewProps, headLine, Today } from './group-view.js';

const c = t.staffGroups;

export type GroupDeskProps = GroupViewProps & {
  /** Shu oy davomati; ruxsat yoʻq yoki yuklanmoqda — `undefined`. */
  marks: GroupMonth | undefined;
  today: string;
};

function Header({ p }: { p: GroupDeskProps }) {
  const open = p.group.status !== 'finished';
  return (
    <DeskHeader title={p.group.name} sub={<Parts items={headLine(p)} />}>
      {open && p.invite?.onClick && (
        <DeskAction
          icon={p.invite.icon}
          tone="violet"
          label={p.invite.label}
          onClick={p.invite.onClick}
        />
      )}
      <DeskAction icon={FileText} tone="blue" label={c.journal} onClick={p.onJournal} />
      {p.onAttendance && (
        <DeskAction
          icon={CalendarDays}
          tone="teal"
          label={c.monthAttendance}
          onClick={p.onAttendance}
        />
      )}
      {open && p.onAnnounce && (
        <DeskAction icon={Megaphone} tone="amber" label={c.announce} onClick={p.onAnnounce} />
      )}
    </DeskHeader>
  );
}

const RINGS = { attendance: 'green', homework: 'amber', tests: 'violet' } as const;

function Stats({ p }: { p: GroupDeskProps }) {
  const { numbers, now } = p;
  if (!now && !numbers) return null;
  return (
    <DeskStats>
      {now && (
        <div className="flex flex-col [&>*]:h-full">
          <Today now={now} onNow={p.onNow} />
        </div>
      )}
      {numbers &&
        (['attendance', 'homework', 'tests'] as const).map((k) => (
          <RingTile
            key={k}
            percent={numbers[k]}
            text={pctText(numbers[k])}
            tone={RINGS[k]}
            label={c.numbers[k]}
          />
        ))}
    </DeskStats>
  );
}

const tableRows = (p: GroupDeskProps, filter: RosterFilter): RosterTableRow[] =>
  (p.roster ?? [])
    .filter((s) => s.state !== 'ended' && PICK_ROSTER[filter](p.tags?.get(s.studentId)))
    .map((s) => {
      const hit = p.tags?.get(s.studentId);
      return {
        id: s.studentId,
        name: s.fullName,
        note: c.states[s.state] || undefined,
        month: p.marks?.of(s.studentId),
        bot: hit ? !offBot(hit) : undefined,
        debt: hit?.debt,
      };
    });

const Loading = () => (
  <div role="status" aria-label={t.states.loading}>
    <Skeleton className="h-64 w-full rounded-[18px]" />
  </div>
);

function Students({ p, filter }: { p: GroupDeskProps; filter: RosterFilter }) {
  if (!p.roster) return p.failed ? <>{p.failed}</> : <Loading />;
  return (
    <RosterTable
      days={p.marks?.days ?? []}
      today={p.today}
      debt
      grade={false}
      rows={tableRows(p, filter)}
      onStudent={p.onStudent}
      emptyText={c.rosterEmpty[filter]}
    />
  );
}

function Toolbar(v: {
  p: GroupDeskProps;
  filter: RosterFilter;
  onFilter: (f: RosterFilter) => void;
}) {
  const { p } = v;
  const list = (p.roster ?? []).filter((s) => s.state !== 'ended');
  const count = (f: RosterFilter) =>
    list.filter((s) => PICK_ROSTER[f](p.tags?.get(s.studentId))).length;
  const students = p.tab === 'students';
  return (
    <DeskFilters>
      <div className="w-full max-w-md shrink-0">
        <Segmented<GroupTab>
          label={c.tabsLabel}
          value={p.tab}
          options={GROUP_TABS.map((value) => ({
            value,
            label:
              value === 'students' && p.roster ? `${c.tabs[value]} ${list.length}` : c.tabs[value],
          }))}
          onChange={p.onTab}
        />
      </div>
      {students &&
        p.tags &&
        (['debt', 'absent'] as const).map((f) => (
          <DeskChip
            key={f}
            tone={f === 'debt' ? 'danger' : 'warning'}
            on={v.filter === f}
            onClick={() => v.onFilter(v.filter === f ? 'all' : f)}
          >
            {c.roster[f]} {count(f)}
          </DeskChip>
        ))}
      {students && p.marks && p.marks.days.length > 0 && <MarkLegend />}
    </DeskFilters>
  );
}

/** Shu oy sarlavhasi — ekran oʻquvchisi uchun. */
const monthTitle = (today: string) =>
  t.deskPages.group.days.replace('{month}', capitalize(monthName(today.slice(0, 7))));

/** Guruh ichi kompyuterda: oʻquvchi, oylik davomati va qarzi bitta qatorda. */
export function GroupDeskView(p: GroupDeskProps) {
  const [filter, setFilter] = useState<RosterFilter>('all');
  const taken = p.roster?.filter((s) => s.state !== 'ended').length ?? 0;
  return (
    <DeskPage>
      <Header p={p} />
      <Stats p={p} />
      <Toolbar p={p} filter={filter} onFilter={setFilter} />
      {p.tab === 'students' && (
        <section aria-label={monthTitle(p.today)}>
          <Students p={p} filter={filter} />
        </section>
      )}
      {p.tab === 'tests' && <div className="w-full max-w-3xl">{p.tests}</div>}
      {p.tab === 'setup' && (
        <div className="w-full max-w-3xl">
          <GroupSetup {...p} taken={taken} />
        </div>
      )}
    </DeskPage>
  );
}
