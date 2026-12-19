import {
  GROUP_STATUS_FLOW,
  type GroupDetail,
  type GroupListItem,
  type GroupStatus,
  type GroupTeacher,
  type LessonDto,
  type RosterItem,
} from '@lg/contracts';
import { formatMoney, formatYmd, miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  ListItem,
  SearchField,
  Section,
  Segmented,
  type QuickAction,
  QuickActions,
  useMainButton,
} from '@lg/ui-tg';
import {
  BookOpenCheck,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  Pencil,
  Star,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { scheduleText } from '../../data/staff-groups.js';
import { EmptyRow, InfoSection, Screen } from './form-kit.js';
import { gradingText } from './group-grading.js';
import { ConfirmSheet } from './kit.js';
import type { StudentHit } from './search.js';
import { StudentTags } from './student-tags.js';

const c = t.staffGroups;
export type GroupsFilter = keyof typeof c.filters;

export interface GroupsViewProps {
  items: readonly GroupListItem[];
  counts: Readonly<Record<string, number>>;
  filter: GroupsFilter;
  query: string;
  canManage: boolean;
  onFilter: (f: GroupsFilter) => void;
  onQuery: (q: string) => void;
  onOpen: (id: string) => void;
  onAdd: () => void;
}

/** MS-12 Guruhlar (T-136): holat, ustoz, jadval, to'lganlik; MainButton — yangi guruh. */
export function GroupsView(p: GroupsViewProps) {
  useMainButton({ text: c.add, visible: p.canManage, onClick: p.onAdd });
  return (
    <Screen title={c.title}>
      <Segmented<GroupsFilter>
        label={c.filterLabel}
        value={p.filter}
        options={(['current', 'finished'] as const).map((value) => ({
          value,
          label: c.filters[value],
        }))}
        onChange={p.onFilter}
      />
      <SearchField
        clearLabel={c.clear}
        value={p.query}
        onChange={p.onQuery}
        placeholder={c.search}
      />
      {p.items.length === 0 ? (
        <EmptyState title={c.empty} hint={p.canManage ? c.emptyHint : undefined} />
      ) : (
        <Section>
          {p.items.map((g) => (
            <ListItem
              key={g.id}
              title={g.status === 'active' ? g.name : `${g.name} · ${c.statuses[g.status]}`}
              subtitle={[
                [g.place, g.subject].filter(Boolean).join(', '),
                g.mainTeacher?.fullName ?? c.noTeacher,
                scheduleText(g.slots) || c.noSchedule,
              ]
                .filter(Boolean)
                .join(' · ')}
              after={c.filled
                .replace('{n}', String(p.counts[g.id] ?? 0))
                .replace('{max}', String(g.maxStudents))}
              chevron
              onClick={() => p.onOpen(g.id)}
            />
          ))}
        </Section>
      )}
    </Screen>
  );
}

export interface GroupViewProps {
  group: GroupDetail;
  today: string;
  roster: readonly RosterItem[];
  /** T-230: oʻquvchi teglari (`studentId` → qator); yuklanmagan boʻlsa — teglarsiz. */
  tags?: ReadonlyMap<string, StudentHit>;
  lessons: readonly LessonDto[];
  canManage: boolean;
  canEditPast: boolean;
  busy: boolean;
  onEdit: () => void;
  onSchedule: () => void;
  onTeacher: () => void;
  onEndTeacher: (assignmentId: string) => void;
  onStatus: (s: GroupStatus) => void;
  onStudent: (id: string) => void;
  onLesson: (id: string) => void;
  onAttendance: () => void;
  /** MS-12a Baholash sozlamasi (BR-33). */
  onGrading: () => void;
  /** MS-25 Testlar — `test.manage` bo'lsa. */
  onTests?: () => void;
  /** T-214: jurnal — davomat, uyga vazifa, testlar; PDF/Excel/bot. */
  onJournal?: () => void;
}

const teacherLine = (x: GroupTeacher, today: string) =>
  [
    c[x.role],
    x.from > today && c.from.replace('{d}', formatYmd(x.from)),
    x.to && c.until.replace('{d}', formatYmd(x.to)),
  ]
    .filter(Boolean)
    .join(' · ');

function Teachers({ p }: { p: GroupViewProps }) {
  const current = p.group.teachers.filter((x) => x.to === null || x.to >= p.today);
  const [ending, setEnding] = useState<GroupTeacher | null>(null);
  return (
    <Section title={c.teachers}>
      {current.length === 0 && <EmptyRow text={c.noTeacher} />}
      {current.map((x) => {
        const canEnd = p.canManage && x.role === 'assistant' && x.to === null;
        return (
          <ListItem
            key={x.id}
            title={x.fullName}
            subtitle={teacherLine(x, p.today)}
            after={canEnd ? <span className="text-danger">{c.remove}</span> : undefined}
            onClick={canEnd ? () => setEnding(x) : undefined}
          />
        );
      })}
      <ConfirmSheet
        open={ending !== null}
        title={c.endAssistant}
        action={c.endAssistant}
        danger
        onClose={() => setEnding(null)}
        onConfirm={() => ending && p.onEndTeacher(ending.id)}
      >
        {c.endAssistantAsk.replace('{name}', ending?.fullName ?? '')}
      </ConfirmSheet>
    </Section>
  );
}

const rosterLine = (s: RosterItem, hit?: StudentHit) =>
  [c.states[s.state], hit?.phone].filter(Boolean).join(' · ') || undefined;
const tagsOf = (hit?: StudentHit) => (hit ? <StudentTags s={hit} /> : undefined);

function Roster({ p }: { p: GroupViewProps }) {
  const list = p.roster.filter((s) => s.state !== 'ended');
  const filled = c.filled
    .replace('{n}', String(list.length))
    .replace('{max}', String(p.group.maxStudents));
  return (
    <Section title={`${c.students} · ${filled}`}>
      {list.length === 0 && <EmptyRow text={c.noStudents} />}
      {list.map((s) => (
        <ListItem
          key={s.enrollmentId}
          title={s.fullName}
          subtitle={rosterLine(s, p.tags?.get(s.studentId))}
          meta={tagsOf(p.tags?.get(s.studentId))}
          chevron
          onClick={() => p.onStudent(s.studentId)}
        />
      ))}
    </Section>
  );
}

function Actions({ p }: { p: GroupViewProps }) {
  const [next, setNext] = useState<GroupStatus | null>(null);
  const flow: readonly GroupStatus[] = GROUP_STATUS_FLOW[p.group.status];
  const link = (text: string, onClick: () => void, danger = false) => (
    <ListItem
      key={text}
      title={<span className={danger ? 'text-danger' : 'text-link'}>{text}</span>}
      disabled={p.busy}
      onClick={onClick}
    />
  );
  if (flow.length === 0) return null;
  return (
    <Section title={c.statusActions}>
      {flow.map((s) => link(c.to[s], () => setNext(s), s === 'finished'))}
      <ConfirmSheet
        open={next !== null}
        title={next ? c.to[next] : ''}
        action={next ? c.to[next] : ''}
        danger={next === 'finished'}
        onClose={() => setNext(null)}
        onConfirm={() => next && p.onStatus(next)}
      >
        {next && (next === 'active' && p.group.status === 'forming' ? null : c.ask[next])}
      </ConfirmSheet>
    </Section>
  );
}

/** T-186: asosiy amallar kartochka tepasida — pastga surmasdan ko'rinadi. */
function GroupQuickActions({ p }: { p: GroupViewProps }) {
  const open = p.group.status !== 'finished';
  const manage = p.canManage && open;
  const items: (QuickAction | false)[] = [
    p.canEditPast && {
      key: 'att',
      label: c.monthAttendance,
      icon: CalendarCheck,
      onClick: p.onAttendance,
    },
    !!p.onJournal && {
      key: 'journal',
      label: c.journal,
      icon: BookOpenCheck,
      onClick: p.onJournal,
    },
    !!p.onTests && { key: 'tests', label: c.tests, icon: ClipboardList, onClick: p.onTests },
    p.canManage && { key: 'grading', label: c.grading, icon: Star, onClick: p.onGrading },
    manage && { key: 'sched', label: c.changeSchedule, icon: CalendarClock, onClick: p.onSchedule },
    manage && { key: 'teacher', label: c.addTeacher, icon: UserPlus, onClick: p.onTeacher },
    manage && { key: 'edit', label: c.edit, icon: Pencil, onClick: p.onEdit },
  ];
  return <QuickActions items={items.filter((x): x is QuickAction => x !== false)} />;
}

/** Guruh kartochkasi (MS-12; amallar — MS-20, `group.manage`). */
export function GroupView(p: GroupViewProps) {
  const g = p.group;
  return (
    <Screen title={g.name} subtitle={c.statuses[g.status]}>
      <GroupQuickActions p={p} />
      <InfoSection
        items={[
          { label: c.course, value: g.course.name },
          { label: c.place, value: g.place ?? c.notSet },
          { label: c.subject, value: g.subject ?? c.notSet },
          { label: c.schedule, value: scheduleText(g.slots) || c.noSchedule },
          { label: c.room, value: g.room?.name ?? c.noRoom },
          { label: c.grading, value: gradingText(g.gradingConfig) },
          { label: c.price, value: formatMoney(BigInt(g.monthlyPrice)) },
          {
            label: c.dates,
            value: g.endDate
              ? `${formatYmd(g.startDate)} – ${formatYmd(g.endDate)}`
              : c.from.replace('{d}', formatYmd(g.startDate)),
          },
        ]}
      />
      <Section title={c.upcoming}>
        {p.lessons.length === 0 && <EmptyRow text={c.noLessons} />}
        {p.lessons.slice(0, 6).map((l) => (
          <ListItem
            key={l.id}
            title={`${formatYmd(l.date)} · ${l.startTime}–${l.endTime}`}
            subtitle={[l.teacher?.name, l.room?.name].filter(Boolean).join(' · ') || undefined}
            chevron
            onClick={() => p.onLesson(l.id)}
          />
        ))}
      </Section>
      <Teachers p={p} />
      <Roster p={p} />
      {p.canManage && <Actions p={p} />}
    </Screen>
  );
}
