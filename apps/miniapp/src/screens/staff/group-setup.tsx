import {
  GROUP_STATUS_FLOW,
  type GroupDetail,
  type GroupStatus,
  type GroupTeacher,
  type LessonDto,
} from '@lg/contracts';
import { formatMoney, formatYmd, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { CalendarCheck, CalendarDays, Pencil, Star, UserRound } from 'lucide-react';
import { useState } from 'react';
import { scheduleText } from '../../data/staff-groups.js';
import { dayLabel, dayName } from './calendar-week.js';
import { EmptyRow, InfoSection } from './form-kit.js';
import { gradingText } from './group-grading.js';
import { ConfirmSheet } from './kit.js';
import { MenuRows, menuRows } from './menu-rows.js';

const c = t.staffGroups;

export interface GroupSetupProps {
  group: GroupDetail;
  today: string;
  /** Guruhda hozir nechta oʻquvchi. */
  taken: number;
  lessons: readonly LessonDto[];
  canManage: boolean;
  busy: boolean;
  onEdit: () => void;
  onSchedule: () => void;
  onTeacher: () => void;
  onStatus: (s: GroupStatus) => void;
  onLesson: (id: string) => void;
  /** MS-12a Baholash sozlamasi (BR-33). */
  onGrading: () => void;
}

const teacherLine = (x: GroupTeacher, today: string) =>
  [
    c[x.role],
    x.from > today && c.from.replace('{d}', formatYmd(x.from)),
    x.to && c.until.replace('{d}', formatYmd(x.to)),
  ]
    .filter(Boolean)
    .join(' · ');

function Teachers({ p }: { p: GroupSetupProps }) {
  const current = p.group.teachers.filter((x) => x.to === null || x.to >= p.today);
  return (
    <Section title={c.teachers}>
      {current.length === 0 && <EmptyRow text={c.noTeacher} />}
      {current.map((x) => (
        <ListItem key={x.id} title={x.fullName} subtitle={teacherLine(x, p.today)} />
      ))}
    </Section>
  );
}

function StatusActions({ p }: { p: GroupSetupProps }) {
  const [next, setNext] = useState<GroupStatus | null>(null);
  const flow: readonly GroupStatus[] = GROUP_STATUS_FLOW[p.group.status];
  if (flow.length === 0) return null;
  return (
    <Section title={c.statusActions}>
      {flow.map((s) => (
        <ListItem
          key={s}
          title={<span className={s === 'finished' ? 'text-danger' : 'text-link'}>{c.to[s]}</span>}
          disabled={p.busy}
          onClick={() => setNext(s)}
        />
      ))}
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

function Changes({ p }: { p: GroupSetupProps }) {
  const g = p.group;
  const open = p.canManage && g.status !== 'finished';
  const summary = [
    formatMoney(BigInt(g.monthlyPrice), { withCurrency: false }),
    g.room?.name ?? c.noRoom,
    c.people.replace('{n}', String(g.maxStudents)),
  ].join(' · ');
  const rows = menuRows([
    open && { icon: Pencil, tone: 'amber', text: c.priceRoom, hint: summary, run: p.onEdit },
    open && {
      icon: CalendarDays,
      tone: 'blue',
      text: c.lessonDays,
      hint: scheduleText(g.slots) || c.noSchedule,
      run: p.onSchedule,
    },
    open && {
      icon: UserRound,
      tone: 'teal',
      text: c.teacherRow,
      hint: g.mainTeacher?.fullName ?? c.noTeacher,
      run: p.onTeacher,
    },
    p.canManage && {
      icon: Star,
      tone: 'indigo',
      text: c.grading,
      hint: gradingText(g.gradingConfig),
      run: p.onGrading,
    },
  ]);
  return <MenuRows rows={rows} busy={p.busy} />;
}

/** Guruh maʼlumotlari; oʻzgartirish qatorlarida koʻrinib turgani takrorlanmaydi. */
function Info({ p }: { p: GroupSetupProps }) {
  const g = p.group;
  const listed = p.canManage && g.status !== 'finished';
  const hidden = <T,>(row: T) => (listed ? null : row);
  return (
    <InfoSection
      title={c.info}
      items={[
        { label: c.course, value: g.course.name },
        { label: c.place, value: g.place ?? c.notSet },
        hidden({ label: c.schedule, value: scheduleText(g.slots) || c.noSchedule }),
        hidden({ label: c.room, value: g.room?.name ?? c.noRoom }),
        p.canManage ? null : { label: c.grading, value: gradingText(g.gradingConfig) },
        hidden({ label: c.price, value: formatMoney(BigInt(g.monthlyPrice)) }),
        {
          label: c.seats,
          value: c.seatsOf.replace('{n}', String(p.taken)).replace('{max}', String(g.maxStudents)),
        },
        {
          label: c.dates,
          value: g.endDate
            ? `${formatYmd(g.startDate)} – ${formatYmd(g.endDate)}`
            : c.from.replace('{d}', formatYmd(g.startDate)),
        },
      ]}
    />
  );
}

/** «Bugun, 09:00» yoki «29-dekabr, seshanba». */
const lessonTitle = (l: LessonDto, today: string) =>
  l.date === today
    ? `${t.staffCalendar.today}, ${l.startTime}`
    : `${dayLabel(l.date)}, ${dayName(l.date)?.toLowerCase()}`;

function Upcoming({ p }: { p: GroupSetupProps }) {
  return (
    <Section title={c.upcoming}>
      {p.lessons.length === 0 && <EmptyRow text={c.noLessons} />}
      {p.lessons.slice(0, 6).map((l) => (
        <ListItem
          key={l.id}
          before={
            <ToneIcon
              icon={l.date === p.today ? CalendarCheck : CalendarDays}
              tone={l.date === p.today ? 'green' : 'slate'}
            />
          }
          title={lessonTitle(l, p.today)}
          subtitle={[l.teacher?.name, l.room?.name].filter(Boolean).join(' · ') || undefined}
          chevron
          onClick={() => p.onLesson(l.id)}
        />
      ))}
    </Section>
  );
}

const COLUMN = 'flex min-w-0 flex-col gap-4 desk:gap-5';

/** «Sozlash» boʻlimi: oʻzgartirish, maʼlumotlar, ustozlar, yaqin darslar, guruh holati (MS-20). */
export function GroupSetup(p: GroupSetupProps) {
  return (
    <div className="flex flex-col gap-4 @xl:grid @xl:grid-cols-2 @xl:items-start @xl:gap-5">
      <div className={COLUMN}>
        <Changes p={p} />
        <Upcoming p={p} />
      </div>
      <div className={COLUMN}>
        {(!p.canManage || p.group.status === 'finished') && <Teachers p={p} />}
        <Info p={p} />
        {p.canManage && <StatusActions p={p} />}
      </div>
    </div>
  );
}
