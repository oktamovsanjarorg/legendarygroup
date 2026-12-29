import { formatTime, miniappMessages as t } from '@lg/i18n';
import { Lock } from 'lucide-react';
import { dayLabel } from '../staff/calendar-week.js';

export interface LessonInfo {
  id: string;
  groupName: string;
  courseName: string;
  startsAt: Date;
  endsAt: Date;
  room: string;
  /** Asosiy ustoz o'rniga dars (o'rinbosar). */
  substitute?: boolean;
}

/** Dars sarlavhasi (MT-02): guruh, kuni, vaqti va xonasi. */
export function LessonHeader(p: {
  lesson: LessonInfo;
  /** Dars kuni va bugun (`YYYY-MM-DD`). */
  date: string;
  today: string;
  locked?: string;
}) {
  const { lesson } = p;
  const day = p.date === p.today ? t.staffCalendar.today : dayLabel(p.date);
  const line = [
    `${day}, ${formatTime(lesson.startsAt)}–${formatTime(lesson.endsAt)}`,
    lesson.room,
    lesson.substitute && t.teacherHome.substitute,
  ];
  return (
    <header className="flex flex-col gap-0.5 px-1">
      <h1 className="text-2xl leading-tight font-bold tracking-tight break-words text-text">
        {lesson.groupName}
      </h1>
      <p className="text-[15px] text-text-muted tabular-nums">{line.filter(Boolean).join(' · ')}</p>
      {p.locked && (
        <p className="flex items-center gap-1 text-sm text-text-muted">
          <Lock className="size-4 shrink-0" aria-hidden />
          {p.locked}
        </p>
      )}
    </header>
  );
}
