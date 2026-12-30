import type { LessonDto } from '@lg/contracts';
import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { BottomSheet, type IconTone, ListItem, Section, ToneIcon } from '@lg/ui-tg';
import {
  CalendarDays,
  CalendarPlus,
  type LucideIcon,
  School,
  Star,
  Undo2,
  UserCheck,
  UserRound,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { lessonActions } from '../../data/staff-calendar.js';
import { dayText, lessonWhere, Parts } from './calendar-week.js';
import { InfoSection, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffCalendar;

export interface LessonActionsProps {
  lesson: LessonDto;
  can: ReturnType<typeof lessonActions>;
  /** Eʼlon yuborish ruxsati bor: bekor qilishda kimga xabar borishi koʻrsatiladi. */
  tells: boolean;
  busy: boolean;
  onAttendance: () => void;
  /** T-185: baho va izohlar (bekor qilinmagan darsda). */
  onGrades: () => void;
  onGroup: () => void;
  onCancel: () => void;
  onMove: () => void;
  onMakeup: () => void;
  onReplace: () => void;
  onRestore: () => void;
}

interface Row {
  icon: LucideIcon;
  tone: IconTone;
  text: string;
  hint?: string | undefined;
  run: () => void;
}

const list = (rows: readonly (Row | false)[]) => rows.filter((r): r is Row => r !== false);

const Rows = ({ rows, busy }: { rows: readonly Row[]; busy: boolean }) =>
  rows.length > 0 && (
    <Section>
      {rows.map((r) => (
        <ListItem
          key={r.text}
          before={<ToneIcon icon={r.icon} tone={r.tone} />}
          title={r.text}
          subtitle={r.hint}
          chevron
          disabled={busy}
          onClick={r.run}
        />
      ))}
    </Section>
  );

/** Dars bilan qilinadigan ishlar: jadvaldagi oynada va dars sahifasida bir xil. */
function LessonActions(p: LessonActionsProps) {
  const { can } = p;
  const [asking, setAsking] = useState(false);
  const main = list([
    can.attendance && { icon: UserCheck, tone: 'blue', text: c.attendance, run: p.onAttendance },
    can.makeup && { icon: CalendarPlus, tone: 'violet', text: c.makeup, run: p.onMakeup },
    can.restore && { icon: Undo2, tone: 'green', text: c.restore, run: () => setAsking(true) },
    can.move && { icon: CalendarDays, tone: 'violet', text: c.move, run: p.onMove },
    can.replace && {
      icon: UserRound,
      tone: 'teal',
      text: c.substituteSet,
      hint: c.substituteHint,
      run: p.onReplace,
    },
    can.cancel && {
      icon: X,
      tone: 'red',
      text: c.cancel,
      hint: p.tells ? c.cancelRowHint : undefined,
      run: p.onCancel,
    },
  ]);
  const more = list([
    p.lesson.status !== 'cancelled' && {
      icon: Star,
      tone: 'amber',
      text: t.grades.open,
      run: p.onGrades,
    },
    { icon: School, tone: 'indigo', text: c.group, hint: p.lesson.group.name, run: p.onGroup },
  ]);
  return (
    <>
      <Rows rows={main} busy={p.busy} />
      <Rows rows={more} busy={p.busy} />
      <ConfirmSheet
        open={asking}
        title={c.restore}
        action={c.restore}
        onClose={() => setAsking(false)}
        onConfirm={p.onRestore}
      >
        {c.restoreAsk}
      </ConfirmSheet>
    </>
  );
}

/** «Bugun, 09:00–10:30 · Karimova Nodira · 1-xona». */
const lessonLine = (l: LessonDto, today: string) => [
  `${dayText(l.date, today)}, ${l.startTime}–${l.endTime}`,
  ...lessonWhere(l),
];

/** Bekor qilingan darsda: sababi va oʻquvchiga nima berilishi. */
const cancelInfo = (l: LessonDto) =>
  l.status === 'cancelled'
    ? [
        [c.statuses.cancelled, l.cancelReason].filter(Boolean).join(': '),
        `${c.compensation}: ${c.compensations[l.compensation ?? 'none']}`,
      ]
    : [];

/** Telefonda dars bosilganda: pastdan chiqadigan oyna. */
export function LessonSheet(p: LessonActionsProps & { today: string; onClose: () => void }) {
  const l = p.lesson;
  return (
    <BottomSheet cards label={l.group.name} onClose={p.onClose}>
      <header className="flex flex-col gap-0.5 px-1">
        <h2 className="text-xl font-bold break-words text-text">{l.group.name}</h2>
        <p className="text-sm text-text-muted">
          <Parts items={lessonLine(l, p.today)} />
        </p>
        {cancelInfo(l).map((x) => (
          <p key={x} className="text-sm text-danger">
            {x}
          </p>
        ))}
      </header>
      <LessonActions {...p} />
    </BottomSheet>
  );
}

const LessonInfo = ({ lesson: l }: { lesson: LessonDto }) => (
  <InfoSection
    items={[
      { label: c.date, value: formatYmd(l.date) },
      { label: c.time, value: `${l.startTime}–${l.endTime}` },
      {
        label: l.isSubstitute ? c.substitute : c.teacher,
        value: l.teacher?.name ?? t.staffGroups.noTeacher,
      },
      { label: c.room, value: l.room?.name ?? c.noRoom },
      { label: c.topic, value: l.topic },
      { label: c.reason, value: l.cancelReason },
      l.status === 'cancelled'
        ? { label: c.compensation, value: c.compensations[l.compensation ?? 'none'] }
        : null,
    ]}
  />
);

/** Dars sahifasi (kompyuterda — jadval yonida): maʼlumoti va amallari. */
export function LessonView(p: LessonActionsProps) {
  const l = p.lesson;
  return (
    <Screen
      title={l.group.name}
      subtitle={[c.statuses[l.status], c.kinds[l.kind]].filter(Boolean).join(' · ')}
    >
      <LessonActions {...p} />
      <LessonInfo lesson={l} />
    </Screen>
  );
}
