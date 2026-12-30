import type { DayAbsentee } from '@lg/contracts';
import { formatAbsenceReasons, miniappMessages as t } from '@lg/i18n';
import { Avatar, ListItem, MarkDot, markLabel, Section, ToneIcon } from '@lg/ui-tg';
import { CircleCheck } from 'lucide-react';
import type { DaySummary } from '../../data/attendance-day.js';
import { AbsenceNote } from '../common/absence-note.js';
import { dayLabel } from './calendar-week.js';

const d = t.staffDay;
const s = t.staffAttendance.statuses;

const reasonText = (a: DayAbsentee): string => {
  if (a.status === 'late') return s.late.replace('{n}', String(a.lateMinutes ?? 0));
  return a.status === 'excused' ? s.excused : formatAbsenceReasons(a.absenceReasons);
};

/** «2 kelmadi · 1 kechikdi». */
function countText(list: readonly DayAbsentee[]): string {
  const part = (status: DayAbsentee['status'], text: string) => {
    const n = list.filter((a) => a.status === status).length;
    return n > 0 && text.replace('{n}', String(n));
  };
  return [part('absent', d.absentCount), part('excused', d.excusedCount), part('late', d.lateCount)]
    .filter(Boolean)
    .join(' · ');
}

function Nobody({ summary }: { summary: DaySummary }) {
  if (summary.taken === 0)
    return (
      <ListItem
        before={<ToneIcon icon={CircleCheck} tone="slate" />}
        title={d.unknown}
        subtitle={d.unknownHint}
      />
    );
  return (
    <ListItem
      before={<ToneIcon icon={CircleCheck} tone="green" />}
      title={d.allCame}
      subtitle={summary.taken < summary.total ? d.allCameSoFar : undefined}
    />
  );
}

/** Kun boʻyicha kelmagan, sababli va kechikkanlar: sababi ostida, belgisi dumaloq. */
export function DayAbsentees(p: {
  date: string;
  today: string;
  items: readonly DayAbsentee[];
  /** Yuklanmoqda yoki dars yoʻq kuni blok chiqmaydi. */
  summary: DaySummary | undefined;
  onStudent: (id: string) => void;
}) {
  if (!p.summary || p.summary.total === 0) return null;
  const title = p.date === p.today ? d.absentToday : d.absentOn.replace('{day}', dayLabel(p.date));
  return (
    <Section title={title} note={countText(p.items) || undefined}>
      {p.items.length === 0 && <Nobody summary={p.summary} />}
      {p.items.map((a) => (
        <ListItem
          key={`${a.lessonId}${a.studentId}`}
          before={<Avatar name={a.studentName} size="sm" />}
          title={a.studentName}
          subtitle={a.groupName}
          meta={<AbsenceNote text={reasonText(a)} />}
          after={<MarkDot kind={a.status} label={markLabel(a.status)} />}
          onClick={() => p.onStudent(a.studentId)}
        />
      ))}
    </Section>
  );
}
