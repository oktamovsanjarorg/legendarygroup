import type { RosterItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  NowCard,
  type NowCardProps,
  type QuickAction,
  QuickActions,
  Segmented,
  Skeleton,
} from '@lg/ui-tg';
import { CalendarDays, FileText, Megaphone } from 'lucide-react';
import type { ReactNode } from 'react';
import { scheduleShort } from '../../data/group-list.js';
import { GROUP_TABS, type GroupTab } from '../../data/group-tabs.js';
import type { GroupNumbers } from '../../data/group-today.js';
import type { HomeLesson } from '../../data/home-lessons.js';
import { Parts } from './calendar-week.js';
import { Screen } from './form-kit.js';
import { NumberTiles, Roster } from './group-roster.js';
import { GroupSetup, type GroupSetupProps } from './group-setup.js';
import type { StudentHit } from './search.js';

const c = t.staffGroups;

export interface GroupViewProps extends Omit<GroupSetupProps, 'taken'> {
  tab: GroupTab;
  onTab: (tab: GroupTab) => void;
  /** Bugungi dars; `loading` — bugun dars kuni, davomati hali kelmadi; `undefined` — dars yoʻq. */
  now: HomeLesson | 'loading' | undefined;
  /** Davomat belgilash (`marking`) yoki darsning oʻzi. */
  onNow: (lessonId: string, marking: boolean) => void;
  /** Shu oy raqamlari va oyi («Dekabr»). */
  numbers: GroupNumbers | undefined;
  month: string;
  /** `undefined` — yuklanmoqda (yoki `failed`). */
  roster: readonly RosterItem[] | undefined;
  /** Oʻquvchilar yuklanmadi — roʻyxat oʻrnida. */
  failed?: ReactNode;
  /** T-230: oʻquvchi teglari (`studentId` → qator); yuklanmagan boʻlsa — teglarsiz. */
  tags?: ReadonlyMap<string, StudentHit> | undefined;
  onStudent: (id: string) => void;
  /** «Testlar» boʻlimi. */
  tests: ReactNode;
  /** T-558: guruh havolasi va QR (yakunlangan guruhda yoʻq). */
  invite?: QuickAction | undefined;
  /** Shu guruhga eʼlon — ruxsati bor xodimda. */
  onAnnounce?: (() => void) | undefined;
  /** T-214: jurnal — davomat, uyga vazifa, testlar; PDF/Excel/bot. */
  onJournal: () => void;
  onAttendance?: (() => void) | undefined;
}

const n = c.now;
const students = (count: number) => n.students.replace('{n}', String(count));

/** Kartadagi gap; `action` — davomat hozir belgilanadi. */
function nowText(l: HomeLesson): Pick<NowCardProps, 'title' | 'subtitle' | 'action'> {
  switch (l.state) {
    case 'mark':
    case 'now':
      return { title: n.unmarked, subtitle: students(l.expected), action: n.mark };
    case 'marked':
      return {
        title: n.came.replace('{came}', String(l.came)).replace('{all}', String(l.expected)),
        subtitle: n.marked,
      };
    case 'later':
      return { title: n.later, subtitle: students(l.expected) };
    case 'cancelled':
      return { title: n.cancelled, subtitle: l.teacher ?? c.noTeacher };
    case 'noStudents':
      return { title: n.noStudents, subtitle: l.teacher ?? c.noTeacher };
    case 'ended':
      return { title: n.ended, subtitle: students(l.expected) };
  }
}

export function Today({ now, onNow }: Pick<GroupViewProps, 'now' | 'onNow'>) {
  if (!now) return null;
  if (now === 'loading')
    return (
      <div role="status" aria-label={t.states.loading}>
        <Skeleton className="h-[178px] w-full rounded-[20px]" />
      </div>
    );
  const marking = now.state === 'mark' || now.state === 'now' || now.state === 'marked';
  return (
    <NowCard
      label={now.state === 'now' ? n.running : n.today}
      when={`${now.start}–${now.end}`}
      {...nowText(now)}
      onClick={() => onNow(now.id, marking)}
    />
  );
}

/** Ruxsati yoʻq ish (`onClick` berilmagan) koʻrinmaydi. */
const tile = (
  item: Omit<QuickAction, 'onClick'>,
  onClick: (() => void) | undefined,
): QuickAction[] => (onClick ? [{ ...item, onClick }] : []);

/** Toʻrt ish yonma-yon: taklif, eʼlon, natijalar fayli, oylik davomat (T-186, T-570). */
function Tiles({ p }: { p: GroupViewProps }) {
  const open = p.group.status !== 'finished';
  const items = [
    ...(open && p.invite ? [{ ...p.invite, tone: 'violet' as const }] : []),
    ...tile(
      { key: 'ann', label: c.announce, icon: Megaphone, tone: 'amber' },
      open ? p.onAnnounce : undefined,
    ),
    ...tile({ key: 'journal', label: c.journal, icon: FileText, tone: 'blue' }, p.onJournal),
    ...tile(
      { key: 'att', label: c.monthAttendance, icon: CalendarDays, tone: 'teal' },
      p.onAttendance,
    ),
  ];
  return <QuickActions oneRow items={items} fill />;
}

function Students({ p }: { p: GroupViewProps }) {
  return (
    <>
      {p.numbers && <NumberTiles numbers={p.numbers} month={p.month} />}
      {p.roster ? (
        <Roster roster={p.roster} tags={p.tags} onStudent={p.onStudent} />
      ) : p.failed ? (
        p.failed
      ) : (
        <div role="status" aria-label={t.states.loading}>
          <Skeleton className="h-64 w-full rounded-[18px]" />
        </div>
      )}
    </>
  );
}

/** «Karimova Nodira · Se Pa Sh, 09:00 · 1-xona»; faol boʻlmasa — holati oldinda. */
export function headLine({ group: g }: GroupViewProps): string[] {
  return [
    g.status !== 'active' && c.statuses[g.status],
    g.mainTeacher?.fullName ?? c.noTeacher,
    scheduleShort(g.slots, ', ') || c.noSchedule,
    g.room?.name,
  ].filter((x): x is string => Boolean(x));
}

/** Guruh ichi (MS-12, T-570): bugungi dars, toʻrt ish va uch boʻlim. */
export function GroupView(p: GroupViewProps) {
  const taken = p.roster?.filter((s) => s.state !== 'ended').length ?? 0;
  return (
    <Screen title={p.group.name} subtitle={<Parts items={headLine(p)} />}>
      <div className="flex flex-col gap-4 desk:@container">
        <Today now={p.now} onNow={p.onNow} />
        <Tiles p={p} />
        <Segmented<GroupTab>
          label={c.tabsLabel}
          value={p.tab}
          options={GROUP_TABS.map((value) => ({ value, label: c.tabs[value] }))}
          onChange={p.onTab}
        />
        {p.tab === 'students' && <Students p={p} />}
        {p.tab === 'tests' && p.tests}
        {p.tab === 'setup' && <GroupSetup {...p} taken={taken} />}
      </div>
    </Screen>
  );
}
